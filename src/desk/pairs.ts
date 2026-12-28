/** Every pair of devices that does something together. To add one, add an entry here. */
import { play, stop } from './audio';
import { emit, eyes, on } from './bus';
import { lend } from './cards';
import * as camcorder from './devices/camcorder';
import * as cybershot from './devices/cybershot';
import * as ds3 from './devices/ds3';
import * as flipper from './devices/flipper';
import * as psp from './devices/psp';
import * as switchLite from './devices/switch';
import { addClip, panned, photos } from './film';
import { melody, type Pattern } from './pattern';
import { APART, fit, gap, NEAR } from './place';
import { photoSound } from './sounds';
import { get, set, setCam, setCyber, setDs, setFlipper, setLite, setPsp, show, subscribe, type CardId, type DsPage, type FlipperPage, type GadgetId, type ItemKind, type LitePage, type PspApp, type Signal } from './store';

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
const wakeFlipper = () => hold('flipper', () => {
  const { on: was, page, row } = get().flipper;
  flipper.hush();
  return () => { flipper.hush(); setFlipper({ on: was, page, row }); };
});
const wakePsp = () => hold('psp', () => {
  const { psp: { on: was, app, section, row, disc, battery, playing, info }, open } = get();
  if (playing) psp.press('start');
  if (open.psp && get().held !== 'psp') psp.door(false);
  return () => {
    if (get().psp.playing) psp.press('home');
    setPsp({ on: was, app: app === 'race' || app === 'video' || app === 'ball' || app === 'clips' ? null : app, section, row, disc, battery, info, drive: false, paused: false, radio: false, writing: null });
    if (open.psp && !get().open.psp) psp.door(true);
  };
});
const wake3ds = () => hold('3ds', () => {
  const { ds: { on: was, page, row } } = get(), shut = !ds3.lidOpen();
  if (shut) ds3.lid(true);
  setDs({ on: true });
  return () => { ds3.go(page); setDs({ on: was, row }); if (shut) ds3.lid(false); };
});
const wakeLite = () => hold('switch', () => {
  const { on: was, page, row, game, info, level, points, pace, run } = get().lite;
  setLite({ on: true, game: true });
  void switchLite.loadApps();
  return () => {
    const { film } = get().lite;
    // A hero who was just on the other screen goes on here, so that nobody loses the level.
    switchLite.go(staying ? 'kite' : page);
    staying = false;
    if (film !== null) { setLite({ film: null }); switchLite.games()?.kite.enter(level); }
    setLite({ on: was, row, game, info, points, pace, ...(page === 'beat' && { run }) });
  };
});
let staying = false;
/** The device that this one works with, and the last one to come if there are several. */
export const partner = (id: GadgetId) => { const of = PAIRS.find(({ name }) => name === newest((n) => PAIRS.some((p) => p.name === n && p.of.includes(id))))?.of; return of ? of[of[0] === id ? 1 : 0] : null; };
/** Which pairs a device is in, and the one of them that its screen shows. */
export const running = (id: GadgetId) => PAIRS.filter(({ name, of }) => get().pairs.includes(name) && of.includes(id));
export const shown = (id: GadgetId) => newest((name) => running(id).some((pair) => pair.name === name));
const newest = (fits: (name: string) => boolean) => [...get().pairs].reverse().find(fits);
/** A device in several pairs shows the one that started last. When that ends, it goes back to the one before. */
const shows = <T,>(screens: Record<string, T>): T | null => { const name = newest((n) => n in screens); return name ? screens[name] : null; };
const flipperShows = () => { const page = shows<FlipperPage>({ 'buzzer beat': 'beat', 'tune garage': 'tunes', 'dolphin visit': 'home', 'item tap': 'saved', 'hidden light': 'ir', 'pixel photo': 'photo' }); if (page) setFlipper({ on: true, page, row: 0 }); };
const pspShows = () => {
  const { psp: { app } } = get(), next = shows<PspApp>({ 'tune garage': 'race', 'song to disc': 'music', 'live map': 'race', 'gap ball': 'ball', 'slow motion': 'clips', 'photo paint': 'race' });
  if (!next) return;
  setPsp({ on: true, battery: true, ...(app !== next && { app: next, row: 0, drive: false }) });
  if (next === 'race') void psp.loadRace(); else if (next === 'ball') void psp.loadBall();
};
const liteShows = () => { const page = shows<LitePage>(switchLite.SHARED); if (page && (page !== get().lite.page || page === 'beat')) switchLite.go(page); };
const dsShows = () => { const page = shows<DsPage>(ds3.SHARED); if (page && page !== get().ds.page) ds3.go(page); };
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

/** What a pair does by itself a moment later. "Stop all" calls it off. */
const waits = new Set<ReturnType<typeof setTimeout>>();
const soon = (act: () => void, ms: number) => { const wait = setTimeout(() => { waits.delete(wait); act(); }, ms); waits.add(wait); return wait; };
on('hush', () => { waits.forEach(clearTimeout); waits.clear(); });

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
      const first = soon(() => void cybershot.shoot(), 900);
      return all(() => clearTimeout(first), ...deaf, camcorder.stopRecording, () => setCyber({ flash }), sleep);
    },
  },
  {
    name: 'buzzer beat', of: ['po33', 'flipper'], does: 'Flipper catches the pattern as a signal, saves it, and sings it back on its buzzer.',
    start() {
      const sleep = all(wakeSampler(), wakeFlipper(), music());
      flipperShows();
      let before = 99, notes: (number | null)[] = [], known: { name: string; notes: (number | null)[] } | null = null;
      const listen = () => { notes = melody(get().patterns[get().pattern]); flipper.hear(notes); setFlipper({ playing: null }); known = null; };
      const deaf = on('beat', ({ step }) => {
        if (step < before) {
          const now = melody(get().patterns[get().pattern]), same = now.join() === notes.join();
          if (before === 99) listen();
          else if (known && same) emit('tune', { from: 'flipper', ...known });
          else {
            // A whole bar was heard. Without its card Flipper still remembers it for as long as they are together.
            const { saved } = get().flipper, old = saved.find((s) => s.kind === 'beat' && s.notes.join() === notes.join());
            known = old ?? flipper.keepSignal({ kind: 'beat', name: `beat ${saved.filter((s) => s.kind === 'beat').length + 1}`, bpm: get().bpm, notes }) ?? { name: 'beat', notes };
            if (!same) listen();
          }
        }
        before = step;
        if (known) { setFlipper({ playing: { ...known, step } }); if (known.notes[step] !== null) flipper.beep(known.notes[step]!); }
      });
      return all(deaf, () => setFlipper({ playing: null }), flipperShows, sleep);
    },
  },
  {
    name: 'song to disc', of: ['po33', 'psp'], does: 'The sampler writes its chain of patterns to the disc of the PSP as a song.',
    start() {
      const sleep = all(wakeSampler(), wakePsp(), music());
      setPsp({ disc: true, writing: 0 });
      pspShows();
      let before = 99, bars = 0, chain = get().chain, song: { patterns: Pattern[]; bpm: number } | null = null;
      const deaf = on('beat', ({ step }) => {
        const s = get();
        // Another chain, pattern or tempo is another song, so the disc is written again.
        if (song && (s.chain !== chain || s.patterns !== song.patterns || s.bpm !== song.bpm)) { song = null; bars = 0; }
        chain = s.chain;
        if (step < before && before !== 99 && !song) bars++;
        before = step;
        if (song) return;
        const whole = s.chain.length, done = Math.min(1, (bars + step / 16) / whole);
        if (done < 1) { setPsp({ writing: done }); return; }
        song = { patterns: s.patterns, bpm: s.bpm };
        setPsp({ writing: null, written: { bars: s.chain.map((i) => s.patterns[i]), bpm: s.bpm } });
      });
      return all(deaf, () => setPsp({ writing: null }), pspShows, sleep);
    },
  },
  {
    name: 'tune garage', of: ['flipper', 'psp'], does: 'The PSP hears the buzzer, and each tune opens a track, a weather or a car in its racing game.',
    start() {
      const sleep = all(wakeFlipper(), wakePsp());
      flipperShows(); pspShows();
      // Flipper starts with its own four tunes, until someone else chooses.
      let next = 0, waiting = soon(sing, 900);
      function sing() {
        const { flipper: { page, playing, row } } = get();
        if (page !== 'tunes' || playing || row !== Math.max(0, next - 1) || next >= flipper.TUNES.length) return;
        setFlipper({ row: next });
        flipper.playTune(flipper.TUNES[next++]);
      }
      const deaf = on('tune', ({ name, notes }) => { if (!get().flipper.quiet) psp.hearTune(name, notes); waiting = soon(sing, 1600); });
      return all(deaf, () => clearTimeout(waiting), () => { if (!get().pairs.includes('buzzer beat')) flipper.hush(); }, flipperShows, pspShows, sleep);
    },
  },
  {
    name: 'piano roll', of: ['po33', '3ds'], does: 'The lower screen of the 3DS is a piano roll for the pattern, and the upper one shows the sounds in depth.',
    start() {
      const sleep = all(wakeSampler(), wake3ds(), music());
      dsShows();
      return all(dsShows, sleep);
    },
  },
  {
    name: 'dolphin visit', of: ['flipper', '3ds'], does: 'The dolphin leaves Flipper over infrared, visits the pond on the 3DS, and comes home changed.',
    start() {
      const sleep = all(wakeFlipper(), wake3ds());
      flipper.leave();
      flipperShows(); dsShows();
      return all(flipper.comeHome, flipperShows, dsShows, sleep);
    },
  },
  {
    name: 'live map', of: ['3ds', 'psp'], does: 'The 3DS shows a live map of the race on the PSP, and what is drawn on it stands on the track.',
    start() {
      const sleep = all(wake3ds(), wakePsp());
      dsShows(); pspShows();
      // One ramp to begin with shows what the pen does.
      setDs({ hurdles: [{ z: 700, x: 0, kind: 'ramp' }] });
      return all(() => setDs({ hurdles: [], tool: 'ramp' }), dsShows, pspShows, sleep);
    },
  },
  {
    name: 'fisheye depth', of: ['3ds', 'camcorder'], does: 'The picture of the camcorder appears on the 3DS in depth, and the 3D slider bends it.',
    start() {
      const sleep = all(face('camcorder', '3ds', 90), wakeCamcorder(), wake3ds()), { light, zoom } = get().camcorder;
      dsShows();
      return all(camcorder.stopRecording, () => setCam({ light, zoom }), () => setDs({ bulge: [0.5, 0.5] }), dsShows, sleep);
    },
  },
  {
    name: '3d photo', of: ['3ds', 'cybershot'], does: 'The Cyber-shot takes two photos from slightly different spots, and the 3DS joins them into one with depth.',
    start() {
      const sleep = all(face('cybershot', '3ds', 60), wakeCyber(), wake3ds()), { flash } = get().cybershot;
      setDs({ pair: [], aside: -2 });
      dsShows();
      // It shows how once: a photo, a step aside, another photo. A visitor who takes one goes on alone.
      let next: ReturnType<typeof setTimeout>, own = false;
      const take = () => { own = true; void cybershot.shoot(); };
      const deaf = on('photo', ({ from, id }) => {
        if (from !== 'cybershot') return;
        const { pair } = get().ds, two = pair.length === 1;
        setDs({ pair: two ? [...pair, id] : [id] });
        if (own && !two) next = soon(() => { if (get().ds.pair.length === 1) { setDs({ aside: 2 }); next = soon(take, 500); } }, 1200);
        own = false;
      });
      next = soon(take, 900);
      return all(deaf, () => clearTimeout(next), () => { setDs({ pair: [], aside: 0 }); setCyber({ flash }); }, dsShows, sleep);
    },
  },
  {
    name: 'rhythm game', of: ['po33', 'switch'], does: 'The pattern becomes a rhythm game on the Switch. A note that is missed stays silent for one bar.',
    start() {
      const sleep = all(wakeSampler(), wakeLite(), music());
      liteShows();
      return all(liteShows, sleep);
    },
  },
  {
    name: 'item tap', of: ['flipper', 'switch'], does: 'Flipper is held to the right stick of the Switch, and what it has saved falls into the platform game.',
    start() {
      const sleep = all(wakeFlipper(), wakeLite());
      if (!get().flipper.saved.length) flipper.keepSignal({ kind: 'nfc', name: 'lucky card', bpm: 140, notes: [5, null, 9, null, 12, null, 9, 12, null, null, null, null, null, null, null, null] });
      flipperShows(); liteShows();
      const deaf = on('tap', ({ signal }) => { const kind = ITEM[signal?.kind ?? 'nfc']; void switchLite.loadApps().then(({ kite }) => { if (get().pairs.includes('item tap')) kite.give(kind); }); });
      switchLite.onTap(flipper.hand);
      const first = soon(flipper.hand, 1400);
      return all(deaf, () => clearTimeout(first), () => switchLite.onTap(null), flipperShows, liteShows, sleep);
    },
  },
  {
    name: 'hero falls over', of: ['3ds', 'switch'], does: 'The hero of the platform game walks off the edge of the Switch, falls onto the 3DS, and the level goes on there.',
    start() {
      const sleep = all(wakeLite(), wake3ds());
      liteShows(); dsShows();
      let over = false;
      void switchLite.loadApps().then(({ kite }) => { if (!over) kite.part(true); });
      return all(() => { over = true; staying = get().lite.over && !get().lite.end; switchLite.games()?.kite.part(false); }, dsShows, liteShows, sleep);
    },
  },
  {
    name: 'gap ball', of: ['psp', 'switch'], does: 'One ball game runs over both screens and the gap between them.',
    start() {
      const sleep = all(wakeLite(), wakePsp());
      setLite({ points: [0, 0] });
      liteShows(); pspShows();
      let over = false, deaf = () => {};
      void switchLite.loadApps().then(({ gapball }) => { if (!over) { deaf = gapball.listen(); gapball.serve(1); } });
      return all(() => { over = true; deaf(); }, liteShows, pspShows, sleep);
    },
  },
  {
    name: 'film level', of: ['camcorder', 'switch'], does: 'A still from the camcorder becomes a level, and the outlines of the things on the desk are its ground.',
    start() {
      const sleep = all(face('camcorder', 'switch', 90), wakeCamcorder(), wakeLite());
      liteShows();
      const deaf = on('photo', ({ from, id }) => { const picture = photos.get(id); if (from === 'camcorder' && picture) void switchLite.loadApps().then(({ kite }) => { if (get().pairs.includes('film level')) kite.film(picture, id); }); });
      const first = soon(() => void camcorder.still(), 1200);
      return all(deaf, () => clearTimeout(first), liteShows, sleep);
    },
  },
  {
    name: 'photo hero', of: ['cybershot', 'switch'], does: 'What the Cyber-shot photographs is cut out, and walks through the platform game or falls into it as an item.',
    start() {
      const sleep = all(face('cybershot', 'switch', 60), wakeCyber(), wakeLite());
      liteShows();
      let n = 0;
      // The first photo is a hero, the next one an item, and so on.
      const deaf = on('photo', ({ from, id }) => {
        const picture = photos.get(id);
        if (from !== 'cybershot' || !picture) return;
        void switchLite.loadApps().then(({ kite }) => { if (!get().pairs.includes('photo hero')) return; const cut = kite.cutOut(picture); if (n++ % 2) kite.give('shield', cut); else switchLite.join(cut); });
      });
      const first = soon(() => void cybershot.shoot(), 1200);
      return all(deaf, () => clearTimeout(first), liteShows, sleep);
    },
  },
  {
    name: 'hidden light', of: ['flipper', 'camcorder'], does: 'Flipper sends infrared light that only the camcorder sees. A clip of it spells out a hidden message.',
    start() {
      const sleep = all(face('camcorder', 'flipper', 90), wakeCamcorder(), wakeFlipper());
      flipperShows();
      camcorder.hidden.on = true;
      return all(camcorder.stopRecording, () => { camcorder.hidden.on = false; camcorder.hidden.at = null; }, flipperShows, sleep);
    },
  },
  {
    name: 'pixel photo', of: ['flipper', 'cybershot'], does: 'Photos arrive on Flipper as one-bit pixel art, and the dolphin moves in. When it smiles, Smile Shutter fires.',
    start() {
      const sleep = all(face('cybershot', 'flipper', 60), wakeCyber(), wakeFlipper()), { smile, movie } = get().cybershot;
      setCyber({ smile: true, movie: false });
      cybershot.face.shy = true;
      flipperShows();
      let next = soon(() => void cybershot.shoot(), 900), first = true;
      // Left alone it smiles soon after the first photo, and then now and again.
      const later = (ms: number) => { clearTimeout(next); next = soon(() => { flipper.smile(); later(25000); }, ms); };
      const deaf = [
        on('photo', ({ from, id }) => { const photo = photos.get(id); if (from !== 'cybershot' || !photo) return; flipper.picture(photo); later(first ? 5000 : 25000); first = false; }),
        on('smile', cybershot.smiled),
      ];
      return all(...deaf, () => { clearTimeout(next); flipper.forget(); cybershot.face.shy = false; setCyber({ smile, movie }); }, flipperShows, sleep);
    },
  },
  {
    name: 'slow motion', of: ['psp', 'camcorder'], does: 'The memory card of the camcorder goes into the PSP, which plays its clips, scrubs through them and slows them down.',
    start() {
      const sleep = all(face('camcorder', 'psp', 90), wakeCamcorder(), wakePsp()), home = lend('video');
      pspShows();
      // Without a clip there would be nothing to watch, so one of the desk is ready.
      let over = false;
      if (!get().camcorder.clips.length) void eyes.shoot('camcorder', false).then((picture) => { if (picture && !over && !get().camcorder.clips.length) setCam({ clips: addClip([], panned(picture)), at: 0 }); });
      const deaf = pushedIn('video', 'slow motion', psp.showClips);
      return all(() => { over = true; }, deaf, home, () => setPsp({ slow: 0 }), pspShows, sleep);
    },
  },
  {
    name: 'photo paint', of: ['psp', 'cybershot'], does: 'The Memory Stick Duo of the Cyber-shot goes into the PSP, and its photos become the paint of the car and the billboards along the race track.',
    start() {
      const sleep = all(face('cybershot', 'psp', 60), wakeCyber(), wakePsp()), home = lend('duo');
      pspShows();
      const first = soon(() => { if (!get().cybershot.photos.length) void cybershot.shoot(); }, 900);
      const deaf = pushedIn('duo', 'photo paint', () => setPsp({ skin: 0 }));
      return all(() => clearTimeout(first), deaf, home, () => setPsp({ skin: 0 }), pspShows, sleep);
    },
  },
];
/** The pair whose card was pushed into the PSP last is the one that the PSP shows. */
function pushedIn(card: CardId, name: string, then: () => void) {
  return on('card', ({ id, to }) => {
    if (id !== card || to !== 'psp') return;
    set({ pairs: [...get().pairs.filter((n) => n !== name), name] });
    pspShows(); then();
  });
}
/** What each kind of signal turns into. */
const ITEM: Record<Signal['kind'], ItemKind> = { sub: 'wind', nfc: 'shield', ir: 'magnet', key: 'bridge', beat: 'spring' };

const COLUMNS = 48;
/** How bright each column of a photo is. */
export function columns(picture: HTMLCanvasElement) {
  const small = Object.assign(document.createElement('canvas'), { width: COLUMNS, height: 24 }), g = small.getContext('2d', { willReadFrequently: true })!;
  g.drawImage(picture, 0, 0, COLUMNS, 24);
  const { data } = g.getImageData(0, 0, COLUMNS, 24);
  return Array.from({ length: COLUMNS }, (_, x) => { let sum = 0; for (let y = 0; y < 24; y++) { const i = (y * COLUMNS + x) * 4; sum += data[i] * 0.3 + data[i + 1] * 0.59 + data[i + 2] * 0.11; } return sum / 24 / 255; });
}
const emitSound = (slot: number, picture: HTMLCanvasElement) => emit('sound', { from: 'cybershot', slot, samples: photoSound(columns(picture)) });

/** Starts a pair once a device is put down beside its partner, and ends it once they are apart. */
export function watchPairs() {
  const ends = new Map<string, { stop: () => void; /** How far apart ends it. */ apart: number }>();
  let seen = get().at, busy = false;
  const check = () => {
    const s = get();
    if (busy || (s.at === seen && !s.moved)) return;
    busy = true;
    const tried = new Set<string>();   // a pair that ends because its devices opened and slid apart is not started again
    for (let again = true; again;) {
      seen = get().at;
      for (const { name, of: [a, b], start } of PAIRS) {
        const mm = gap(a, b), end = ends.get(name), { dragging, moved } = get();
        if (end && mm > end.apart) { ends.delete(name); set({ pairs: get().pairs.filter((n) => n !== name) }); end.stop(); }
        else if (!end && mm <= NEAR && !dragging && (moved === a || moved === b) && !tried.has(name)) {
          tried.add(name); set({ pairs: [...get().pairs, name] });
          // A game that "stop all" has paused goes on with a new pair.
          if (a === 'switch' || b === 'switch') setLite({ paused: false });
          if (a === 'psp' || b === 'psp') setPsp({ paused: false });
          const stop = start(), far = gap(a, b);
          // A camera that turns to its partner gets narrower, but it was not moved away.
          ends.set(name, { stop, apart: far < 2 * APART ? Math.max(APART, far + APART - NEAR) : APART });
        }
      }
      again = get().at !== seen;
    }
    if (get().moved) set({ moved: null });
    busy = false;
  };
  const deaf = subscribe(check);
  return () => { deaf(); ends.forEach((end) => end.stop()); ends.clear(); set({ pairs: [] }); };
}
