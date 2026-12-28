/** Every pair of devices that does something together. To add one, add an entry here. */
import { play, stop } from './audio';
import { emit, on } from './bus';
import * as camcorder from './devices/camcorder';
import * as cybershot from './devices/cybershot';
import { photos } from './film';
import { APART, fit, gap, NEAR } from './place';
import { photoSound } from './sounds';
import { get, set, setCam, setCyber, show, subscribe, type GadgetId } from './store';

export interface Pair {
  name: string;
  of: [GadgetId, GadgetId];
  /** What it does, for people who cannot see it. */
  does: string;
  /** Wakes both and starts what they share. Returns how to end it, with everything as it was before. */
  start: () => () => void;
}

const all = (...ends: (() => void)[]) => () => ends.forEach((end) => end());

/** Several pairs may need the same device awake. It goes back to how it was when the last of them ends. */
const awake = new Map<string, { count: number; back: () => void }>();
function hold(key: string, begin: () => () => void) {
  const now = awake.get(key) ?? { count: 0, back: begin() };
  now.count++;
  awake.set(key, now);
  return () => { if (--now.count === 0) { awake.delete(key); now.back(); } };
}
const wakeCamcorder = () => hold('camcorder', () => {
  const { lid, camcorder: { on: was, play: played, usb, lead } } = get();
  if (!lid) camcorder.swing(true);
  setCam({ on: true, play: false, menu: false, usb: false, lead: false });
  fit('camcorder');
  return () => { if (!lid) camcorder.swing(false); setCam({ on: was, play: played && !!lid, usb, lead }); };
});
const wakeCyber = () => hold('cybershot', () => {
  const { open, cybershot: { on: was, play: played, home, usb } } = get(), wide = !!open.cybershot;
  if (!wide) cybershot.slide(true);
  setCyber({ on: true, play: false, home: false, usb: false });
  return () => { if (!wide) cybershot.slide(false); setCyber({ on: was, play: played, home, usb, scan: null }); };
});
const wakeSampler = () => hold('po33', () => { const { power } = get(); set({ power: true }); return () => set({ power }); });
/** Turns a device so that its lens looks at another one. */
const face = (id: 'camcorder' | 'cybershot', other: GadgetId, degrees: number) => hold(`turn ${id}`, () => {
  const { at, yaw: { [id]: was = 0 } } = get();
  const turn = (to: number) => { set({ yaw: { ...get().yaw, [id]: to } }); fit(id); };
  turn(at[other][0] < at[id][0] ? degrees : -degrees);
  return () => turn(was);
});
/** The music that a pair started stops with it. Music that was already playing goes on. */
const music = () => hold('music', () => { if (get().playing) return () => {}; play(); return () => { if (get().playing) stop(); }; });

const PHOTO_SLOT = 7, SCAN = 1200;

export const PAIRS: Pair[] = [
  {
    name: 'music video', of: ['po33', 'camcorder'], does: 'The beat cuts the clips on the camcorder.',
    start() {
      const sleep = all(wakeSampler(), face('camcorder', 'po33', 90), wakeCamcorder(), music());
      setCam({ cut: { clip: 0, n: 0 } });
      const deaf = on('beat', ({ hits }) => { if (hits.length) camcorder.cutTo(hits[0]); });
      return all(deaf, () => setCam({ cut: null }), sleep);
    },
  },
  {
    name: 'photo sound', of: ['po33', 'cybershot'], does: 'The sampler reads a photo from left to right and plays it as a sound.',
    start() {
      const sleep = all(wakeSampler(), face('cybershot', 'po33', 60), wakeCyber());
      let frame = 0, over = false;
      const read = (id: number) => {
        const picture = photos.get(id);
        if (!picture || over) return;
        cancelAnimationFrame(frame);
        const slot = get().armed ?? PHOTO_SLOT, from = performance.now();
        emitSound(slot, picture);
        show(`P ${slot + 1}`);
        setCyber({ play: true, at: Math.max(0, get().cybershot.photos.indexOf(id)) });
        const tick = () => {
          const scan = (performance.now() - from) / SCAN;
          if (scan < 1) { setCyber({ scan }); frame = requestAnimationFrame(tick); } else setCyber({ scan: null, play: false });
        };
        tick();
      };
      const deaf = on('photo', ({ from, id }) => { if (from === 'cybershot') read(id); });
      const last = get().cybershot.photos.at(-1);
      if (last) read(last); else void cybershot.shoot();
      return all(deaf, () => { over = true; cancelAnimationFrame(frame); setCyber({ scan: null }); }, sleep);
    },
  },
  {
    name: 'film each other', of: ['camcorder', 'cybershot'], does: 'They film each other. A flash cuts the clip, and the photo stands still in it.',
    start() {
      const sleep = all(face('camcorder', 'cybershot', 90), face('cybershot', 'camcorder', 60), wakeCamcorder(), wakeCyber());
      const { flash } = get().cybershot;
      setCyber({ flash: 'on' });
      camcorder.startRecording();
      const deaf = [
        on('flash', camcorder.whiteOut),
        on('photo', ({ from, id }) => { const picture = photos.get(id); if (from === 'cybershot' && picture) camcorder.running()?.still(picture); }),
      ];
      const first = setTimeout(() => void cybershot.shoot(), 900);
      return all(() => clearTimeout(first), ...deaf, camcorder.stopRecording, () => setCyber({ flash }), sleep);
    },
  },
];

const COLUMNS = 48;
/** How bright each column of a photo is. */
export function columns(picture: HTMLCanvasElement) {
  const small = Object.assign(document.createElement('canvas'), { width: COLUMNS, height: 24 }), g = small.getContext('2d', { willReadFrequently: true })!;
  g.drawImage(picture, 0, 0, COLUMNS, 24);
  const { data } = g.getImageData(0, 0, COLUMNS, 24);
  return Array.from({ length: COLUMNS }, (_, x) => { let sum = 0; for (let y = 0; y < 24; y++) { const i = (y * COLUMNS + x) * 4; sum += data[i] * 0.3 + data[i + 1] * 0.59 + data[i + 2] * 0.11; } return sum / 24 / 255; });
}
const emitSound = (slot: number, picture: HTMLCanvasElement) => emit('sound', { from: 'cybershot', slot, samples: photoSound(columns(picture)) });

/** Starts a pair once both lie side by side, and ends it once they are apart. */
export function watchPairs() {
  const ends = new Map<string, () => void>();
  let seen = get().at, holding = get().dragging, busy = false;
  const check = () => {
    const s = get();
    if (busy || (s.at === seen && s.dragging === holding)) return;
    busy = true;
    for (let again = true; again;) {
      seen = get().at; holding = get().dragging; again = false;
      for (const { name, of: [a, b], start } of PAIRS) {
        const mm = gap(a, b), end = ends.get(name);
        if (end && mm > APART) { ends.delete(name); set({ pairs: get().pairs.filter((n) => n !== name) }); end(); }
        else if (!end && mm <= NEAR && !get().dragging) { set({ pairs: [...get().pairs, name] }); ends.set(name, start()); }
      }
      again = get().at !== seen;
    }
    busy = false;
  };
  const deaf = subscribe(check);
  return () => { deaf(); ends.forEach((end) => end()); ends.clear(); set({ pairs: [] }); };
}
