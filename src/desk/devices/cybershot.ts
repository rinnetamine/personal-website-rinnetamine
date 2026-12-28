/** The Cyber-shot: what its controls do, and what its screen shows. */
import { deviceSound, playTape, record, stopTape } from '../audio';
import { emit, eyes, flash, on } from '../bus';
import { addClip, addPhoto, cover, frameAt, keep, LONGEST, photos, Recording, reels } from '../film';
import { get, set, setCyber, type DeskState } from '../store';
import { chime, clunk, deny, flick, leaf, mirror, pin, plugClick, ratchet, tick, tray, whirr } from '../sounds';
import { type Control, type Port } from './control';

const cyber = () => get().cybershot;
const shutOpen = (s: DeskState) => !!s.open.cybershot;
export const powered = (s = get()) => s.cybershot.on && s.cybershot.battery;
/** The cover is off the lens, and the picture is wanted. */
export const looking = (s = get()) => powered(s) && shutOpen(s) && !s.cybershot.usb && !s.cybershot.home && (!s.cybershot.play || s.cybershot.recording);

const sound = (make: () => Float32Array, level = 1, rate = 1) => deviceSound(make, level, rate);
const live = (act: () => void) => () => { if (powered()) act(); else sound(tick, 0.4, 0.8); };

let reel: Recording | null = null;
let last: HTMLCanvasElement | null = null;
let started = 0, slid = 0, from = 0, taken = 0, timer: ReturnType<typeof setTimeout> | undefined;
const stopWaiting = () => { clearTimeout(timer); if (cyber().count) setCyber({ count: 0 }); };

function stopRecording() {
  if (!reel) return;
  const clip = reel.done();
  reel = null;
  record(null);
  sound(chime, 0.6, 0.75);
  setCyber({ recording: false, clips: addClip(cyber().clips, clip) });
  emit('video', { from: 'cybershot', id: clip.id });
}
/** The scene hands over each picture that the lens saw. */
export function seen(picture: HTMLCanvasElement) {
  last = picture;
  reel?.add(picture);
  if (reel && reel.seconds >= LONGEST) stopRecording();
}

/** Takes one photo, with the flash if the desk is dark or the flash is set to always fire. */
export async function shoot() {
  const c = cyber();
  if (!c.card) { sound(deny, 1, 1.2); return; }
  if (!looking()) return;
  const lit = (c.flash === 'on' || (c.flash === 'auto' && !get().lamp)) && flash('cybershot');
  sound(mirror);
  taken = performance.now();
  const picture = await eyes.shoot('cybershot', lit);
  if (!picture) return;
  const id = keep(picture), all = addPhoto(cyber().photos, id);
  setCyber({ photos: all, at: all.length - 1 });
  emit('photo', { from: 'cybershot', id });
}
/** The shutter button: film, burst, self-timer or one photo. */
export function press() {
  if (!powered()) { sound(tick, 0.4, 0.8); return; }
  const c = cyber();
  if (c.count) { stopWaiting(); sound(tick); return; }
  // Pressing the shutter always goes back to the camera, as it does on the real one.
  if (c.play || c.home) { stopTape(); setCyber({ play: false, slides: false, home: false }); sound(leaf); return; }
  if (!shutOpen(get()) || c.usb) { sound(deny, 1, 1.2); return; }
  if (c.recording) { stopRecording(); return; }
  if (c.movie) {
    if (!c.card) { sound(deny, 1, 1.2); return; }
    reel = new Recording(); if (last) reel.add(last); record(reel.sounds); sound(chime, 0.6); setCyber({ recording: true }); return;
  }
  const go = () => { void shoot(); if (cyber().burst) { let left = 2; const more = () => { if (left-- > 0 && looking()) { void shoot(); timer = setTimeout(more, 500); } }; timer = setTimeout(more, 500); } };
  if (!c.timer) { go(); return; }
  setCyber({ count: c.timer });
  const count = () => { const left = cyber().count - 1; if (left < 0) return; setCyber({ count: left }); if (left) { sound(pin, 0.5, 1.4); timer = setTimeout(count, 1000); } else go(); };
  sound(pin, 0.5, 1.4);
  timer = setTimeout(count, 1000);
}

/** The cover slides down off the lens and switches the camera on. */
export function slide(open = !shutOpen(get())) {
  if (!open) { stopRecording(); stopWaiting(); stopTape(); }
  sound(open ? whirr : clunk, 0.8, open ? 1 : 1.3);
  set({ open: { ...get().open, cybershot: open } });
  setCyber(open ? { on: true, play: false, home: false } : { on: false, play: false, slides: false, home: false, smile: false });
}
const off = { on: false, home: false, play: false, slides: false } as const;
function show(play: boolean) {
  silent = -1;
  stopRecording(); stopWaiting(); stopTape();
  setCyber({ on: true, play, slides: false, home: false, at: Math.max(0, items().length - 1) });
}
/** Photos first, then clips. */
export const items = (s = get()) => !s.cybershot.card ? [] : [...s.cybershot.photos.map((id) => ({ id, clip: null })), ...s.cybershot.clips.map((clip) => ({ id: clip.id, clip }))];
export function leafTo(by: number, rate = 1) {
  const n = items().length;
  sound(leaf, 0.7, rate * (by > 0 ? 1 : 0.9));
  silent = -1;
  stopTape();
  if (n < 2) { slid = performance.now(); from = by; return; }
  slid = performance.now(); from = by; started = slid;
  setCyber({ at: (cyber().at + by + n) % n });
}

const UP: [number, number, number] = [0, 1, 0], DOWN: [number, number, number] = [0, -1, 0], BACK: [number, number, number] = [0, 0, -1];
/** A place on the touchscreen, given in the picture's 320 by 180. */
const touch = (id: string, name: Control['name'], x: number, y: number, w: number, h: number, press: () => void, when: (s: DeskState) => boolean, more: Partial<Control> = {}): Control => ({
  id, name, faces: BACK, box: [39.75 - ((x + w / 2) / 320) * 66.75, 20.5 - ((y + h / 2) / 180) * 38.5, 0, (w / 320) * 66.75, (h / 180) * 38.5, 0.4], press, when: (s) => powered(s) && !s.cybershot.usb && when(s), ...more,
});
const shooting = (s: DeskState) => shutOpen(s) && !s.cybershot.play && !s.cybershot.home, album = (s: DeskState) => s.cybershot.play && !s.cybershot.home, home = (s: DeskState) => s.cybershot.home;
const plug = (key: 'usb' | 'tripod', make: () => Float32Array, pitch: number) => () => { if (key === 'usb') { stopRecording(); stopWaiting(); } setCyber({ [key]: !cyber()[key] }); sound(make, 0.7, cyber()[key] ? pitch : pitch * 0.85); };
const FLASHES = ['auto', 'on', 'off'] as const, TIMERS = [0, 2, 10] as const, after = <T,>(list: readonly T[], now: T) => list[(list.indexOf(now) + 1) % list.length];

export const CONTROLS: Control[] = [
  { id: 'cover', name: (s) => (shutOpen(s) ? 'slide the cover up' : 'slide the cover down'), part: 'slide', faces: [0, 0, 1], box: [2.5, 12, 19, 82, 33, 4], press: () => slide(), on: shutOpen },
  { id: 'power', name: 'power', faces: UP, box: [-7.5, 28.4, 9.6, 5, 1, 5], press: () => { if (!cyber().battery) { sound(tick, 0.4); return; } stopRecording(); stopWaiting(); stopTape(); setCyber(cyber().on ? off : { on: true, play: !shutOpen(get()) }); sound(chime, 0.7, cyber().on ? 1 : 0.6); }, on: (s) => powered(s) },
  { id: 'play', name: 'play', faces: UP, box: [2.25, 28.4, 9.6, 6.4, 1, 4.4], press: () => { if (!cyber().battery) { sound(tick, 0.4); return; } sound(tick, 1, 1.3); if (cyber().on && cyber().play) { if (shutOpen(get())) setCyber({ play: false, slides: false }); else setCyber(off); stopTape(); } else show(true); }, on: (s) => powered(s) && s.cybershot.play },
  { id: 'shutter', name: 'shutter', faces: UP, box: [16.75, 28.6, 9.6, 12.4, 1.6, 5.6], press },
  { id: 'zoom', name: 'W/T zoom lever', faces: UP, box: [30.25, 29, 9.6, 10.4, 2, 6], value: (s) => s.cybershot.zoom, slide: (zoom) => { setCyber({ zoom }); sound(whirr, 0.3, 1.4 + zoom * 0.5); } },
  { id: 'door', name: 'battery and Memory Stick door', part: 'door', faces: DOWN, box: [-19.75, -28.2, 8.2, 33.5, 1, 9.6], press: () => { setCyber({ door: !cyber().door }); sound(cyber().door ? flick : clunk, 0.7, 1.6); }, on: (s) => s.cybershot.door },
  { id: 'battery', name: (s) => (s.cybershot.battery ? 'take the battery out' : 'put the battery in'), faces: DOWN, box: [-23, -26, 6.8, 24, 3, 5], when: (s) => s.cybershot.door, press: () => { stopRecording(); stopWaiting(); stopTape(); const battery = !cyber().battery; setCyber(battery ? { battery, on: true, play: !shutOpen(get()) } : { battery, ...off }); sound(tray, 1, battery ? 1.2 : 1); }, on: (s) => s.cybershot.battery },
  { id: 'card', name: (s) => (s.cybershot.card ? 'take the Memory Stick out' : 'put the Memory Stick in'), faces: DOWN, box: [-24.7, -26, 11.4, 20, 3, 3], when: (s) => s.cybershot.door, press: () => { stopRecording(); setCyber({ card: !cyber().card }); sound(tray, 0.7, 1.9); }, on: (s) => s.cybershot.card },
  { id: 'tripod', name: 'tripod socket', faces: DOWN, box: [2.5, -28.2, 8.2, 7, 1, 7], press: plug('tripod', ratchet, 1.7), on: (s) => s.cybershot.tripod },
  { id: 'usb', name: 'USB and A/V connector', faces: DOWN, box: [20, -28.2, 11, 14, 1, 4.4], press: plug('usb', plugClick, 1.25), on: (s) => s.cybershot.usb },
  // the touchscreen
  touch('home', 'HOME', 4, 4, 52, 28, () => { sound(tick, 0.8); stopRecording(); stopWaiting(); stopTape(); setCyber({ home: !cyber().home, slides: false }); }, () => true, { on: home }),
  touch('ev', (s) => `brightness ${s.cybershot.ev > 0 ? '+' : ''}${s.cybershot.ev}`, 4, 148, 52, 28, () => { sound(tick, 0.8, 1.2); setCyber({ ev: cyber().ev === 1 ? -1 : cyber().ev + 1 }); }, shooting),
  touch('flash', (s) => `flash ${s.cybershot.flash}`, 4, 50, 40, 32, () => { sound(tick, 0.8, 1.1); setCyber({ flash: after(FLASHES, cyber().flash) }); }, (s) => shooting(s) && !s.cybershot.movie),
  touch('timer', (s) => `self-timer ${s.cybershot.timer ? `${s.cybershot.timer} seconds` : 'off'}`, 4, 96, 40, 32, () => { sound(pin, 0.4); stopWaiting(); setCyber({ timer: after(TIMERS, cyber().timer) }); }, (s) => shooting(s) && !s.cybershot.movie),
  touch('burst', 'burst', 276, 50, 40, 32, () => { sound(tick, 0.8, 1.5); setCyber({ burst: !cyber().burst }); }, (s) => shooting(s) && !s.cybershot.movie, { on: (s) => s.cybershot.burst }),
  touch('smile', 'Smile Shutter', 276, 96, 40, 32, () => { sound(chime, 0.4, 1.6); setCyber({ smile: !cyber().smile }); }, (s) => shooting(s) && !s.cybershot.movie, { on: (s) => s.cybershot.smile }),
  touch('mode', (s) => (s.cybershot.movie ? 'movie mode' : 'photo mode'), 264, 148, 52, 28, () => { stopRecording(); stopWaiting(); sound(tick, 0.8, 0.9); setCyber({ movie: !cyber().movie }); }, shooting, { on: (s) => s.cybershot.movie }),
  touch('focus', 'focus here', 100, 50, 120, 80, () => { sound(pin, 0.4, 1.8); setCyber({ focus: cyber().focus ? null : { x: 160, y: 90 } }); }, shooting, { on: (s) => !!s.cybershot.focus }),
  touch('to-photo', 'photo', 14, 64, 90, 74, () => { sound(leaf, 1, 1.3); setCyber({ home: false, play: false, movie: false }); if (!shutOpen(get())) slide(true); }, home),
  touch('to-movie', 'movie', 115, 64, 90, 74, () => { sound(leaf, 1, 1.1); setCyber({ home: false, play: false, movie: true }); if (!shutOpen(get())) slide(true); }, home),
  touch('to-album', 'album', 216, 64, 90, 74, () => { sound(leaf, 1, 0.75); show(true); }, home),
  touch('swipe', (s) => `picture ${items(s).length ? s.cybershot.at + 1 : 0} of ${items(s).length}: swipe for the next`, 60, 40, 200, 96, () => leafTo(1), album, { swipe: (by) => leafTo(by) }),
  touch('before', 'picture before', 4, 68, 40, 44, () => leafTo(-1, 1.2), album),
  touch('after', 'picture after', 276, 68, 40, 44, () => leafTo(1, 1.2), album),
  touch('slides', 'slide show', 264, 148, 52, 28, () => { sound(chime, 0.5, 1.3); started = performance.now(); setCyber({ slides: !cyber().slides }); }, album, { on: (s) => s.cybershot.slides }),
  touch('erase', 'erase this picture', 4, 148, 52, 28, () => {
    const c = cyber(), item = items()[c.at];
    if (!item) { sound(deny, 1, 1.2); return; }
    stopTape(); sound(tray, 0.6, 1.5);
    if (item.clip) reels.delete(item.id); else photos.delete(item.id);
    setCyber({ photos: c.photos.filter((id) => id !== item.id), clips: c.clips.filter(({ id }) => id !== item.id), at: Math.max(0, c.at - 1) });
  }, album),
];
export const PORTS: Port[] = [
  { on: (s) => s.cybershot.usb, shape: 'flat', at: [20, -28.2, 11], out: [0, -1, 0], wide: 13 },
  { on: (s) => s.cybershot.tripod, shape: 'legs', at: [2.5, -28.2, 8.2], out: [0, -1, 0] },
];

/** Smile Shutter watches the one face on the desk that always smiles: the Flipper's dolphin. The scene says where it is. */
export const face: { at: { x: number; y: number; size: number } | null; /** It does not always smile: someone says when. */ shy: boolean } = { at: null, shy: false };
/** It smiles, and Smile Shutter fires. */
export function smiled() { if (cyber().smile && looking() && !cyber().movie) { smiling = 1; void shoot(); } }
let smiling = 0, rest = 0, before = 0;
function watchFace(now: number) {
  const dt = Math.min(200, now - before);
  before = now;
  if (face.shy) { smiling = Math.max(0, smiling - dt / 1500); return; }
  if (rest > now || !face.at) { smiling = 0; return; }
  smiling += dt / 1500;
  if (smiling >= 1) { smiling = 0; rest = now + 3000; void shoot(); }
}

/** The screen, 320 by 180. */
export function draw(g: CanvasRenderingContext2D, s: DeskState, look: HTMLCanvasElement, now: number) {
  const c = s.cybershot;
  g.fillStyle = '#000'; g.fillRect(0, 0, 320, 180);
  if (!powered(s)) return;
  g.textBaseline = 'middle'; g.lineJoin = 'round';
  const text = (t: string, x: number, y: number, align: CanvasTextAlign = 'left', color = '#fff', size = 10) => { g.font = `600 ${size}px Inter, sans-serif`; g.textAlign = align; g.fillStyle = color; g.fillText(t, x, y); };
  const key = (x: number, y: number, w: number, h: number, label: string, lit = false) => { g.fillStyle = lit ? 'rgba(226,120,30,.9)' : 'rgba(20,24,28,.62)'; g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 1; g.beginPath(); g.roundRect(x, y, w, h, 5); g.fill(); g.stroke(); text(label, x + w / 2, y + h / 2 + 0.5, 'center'); };
  if (c.usb) { g.strokeStyle = '#fff'; g.lineWidth = 2; g.strokeRect(96, 66, 40, 28); g.strokeRect(184, 60, 46, 34); g.beginPath(); g.moveTo(136, 80); g.lineTo(184, 80); g.moveTo(197, 100); g.lineTo(217, 100); g.stroke(); text('USB connected', 160, 126, 'center'); return; }
  if (c.home) {
    const sky = g.createLinearGradient(0, 0, 0, 180); sky.addColorStop(0, '#1c2733'); sky.addColorStop(1, '#3d566b'); g.fillStyle = sky; g.fillRect(0, 0, 320, 180);
    key(8, 8, 42, 20, 'HOME', true);
    ['photo', 'movie', 'album'].forEach((label, i) => {
      const x = 14 + i * 101; key(x, 64, 90, 74, ''); text(label, x + 45, 124, 'center', '#fff', 12); g.strokeStyle = '#fff'; g.lineWidth = 2;
      if (i === 0) { g.strokeRect(x + 31, 80, 28, 19); g.beginPath(); g.arc(x + 45, 90, 6, 0, 7); g.stroke(); } else if (i === 1) { g.strokeRect(x + 29, 81, 22, 17); g.beginPath(); g.moveTo(x + 53, 88); g.lineTo(x + 61, 83); g.lineTo(x + 61, 97); g.lineTo(x + 53, 92); g.stroke(); } else { g.strokeRect(x + 36, 78, 24, 17); g.strokeRect(x + 30, 84, 24, 17); }
    });
    return;
  }
  const battery = () => { g.strokeStyle = '#fff'; g.lineWidth = 1; g.strokeRect(60, 9, 16, 9); g.fillStyle = '#fff'; g.fillRect(76, 11, 2, 5); g.fillRect(62, 11, 10, 5); };
  if (c.play) {
    const all = items(s), item = all[c.at];
    if (c.slides && now - started > 2500 && all.length > 1) { started = now; leafTo(1); }
    const paint = (it: (typeof all)[number], x: number) => {
      const picture = it.clip ? frameAt(it.id, ((now - started) / 1000) % it.clip.seconds) : photos.get(it.id);
      if (picture) cover(g, picture, x, 0, 320, 180);
    };
    if (item) {
      const t = Math.min(1, (now - slid) / 220), ease = 1 - (1 - t) ** 3, was = all[(c.at - from + all.length) % all.length];
      if (t < 1 && was) paint(was, -320 * from * ease);
      paint(item, t < 1 && all.length > 1 ? 320 * from * (1 - ease) : t < 1 ? 20 * from * Math.sin(t * Math.PI) : 0);
      if (item.clip && t >= 1) { const round = Math.floor((now - started) / 1000 / item.clip.seconds); if (`${item.id}.${round}` !== heard && silent !== item.id) { heard = `${item.id}.${round}`; playTape(reels.get(item.id)?.sounds ?? [], 1); } text('movie', 160, 14, 'center'); }
      if (c.scan !== null) {
        const x = c.scan * 320, glow = g.createLinearGradient(x - 40, 0, x, 0);
        glow.addColorStop(0, 'rgba(255,150,40,0)'); glow.addColorStop(1, 'rgba(255,150,40,.55)');
        g.fillStyle = glow; g.fillRect(x - 40, 0, 40, 180); g.fillStyle = '#fff'; g.fillRect(x - 1, 0, 2, 180);
      }
      if (!c.slides) text(`${it(item.id)}`, 160, 166, 'center');
    } else text(c.card ? 'no pictures' : 'no Memory Stick', 160, 90, 'center', '#fff', 13);
    if (c.slides) return;
    key(8, 8, 42, 20, 'HOME'); key(8, 152, 42, 20, 'ERASE'); key(270, 152, 42, 20, 'SLIDE');
    text(`8M  ${all.length ? c.at + 1 : 0}/${all.length}`, 312, 14, 'right');
    g.fillStyle = '#fff'; g.beginPath(); g.moveTo(14, 84); g.lineTo(7, 90); g.lineTo(14, 96); g.moveTo(306, 84); g.lineTo(313, 90); g.lineTo(306, 96); g.fill();
    return;
  }
  if (!shutOpen(s)) { text('slide the cover down', 160, 90, 'center', '#fff', 13); key(8, 8, 42, 20, 'HOME'); return; }
  cover(g, look, 0, 0, 320, 180);
  if (now - taken < 130) { g.fillStyle = '#000'; g.fillRect(0, 0, 320, 180); }
  if (c.smile && !c.movie) {
    watchFace(now);
    if (face.at) { const { x, y, size } = face.at; g.strokeStyle = '#ffb03a'; g.lineWidth = 2; g.strokeRect(x * 320 - size * 160, y * 180 - size * 100, size * 320, size * 200); }
    g.fillStyle = 'rgba(255,255,255,.3)'; g.fillRect(262, 60, 5, 60); g.fillStyle = '#ffb03a'; g.fillRect(262, 120 - 60 * smiling, 5, 60 * smiling);
    text(face.at ? 'smile' : 'no face', 160, 166, 'center', '#ffb03a');
  }
  if (c.focus) { g.strokeStyle = '#7be08a'; g.lineWidth = 2; for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { g.beginPath(); g.moveTo(c.focus.x + a * 24, c.focus.y + b * 8); g.lineTo(c.focus.x + a * 24, c.focus.y + b * 16); g.lineTo(c.focus.x + a * 14, c.focus.y + b * 16); g.stroke(); } }
  key(8, 8, 42, 20, 'HOME'); key(8, 152, 42, 20, `EV ${c.ev > 0 ? '+' : ''}${c.ev}`); key(270, 152, 42, 20, c.movie ? 'MOVIE' : 'PHOTO', c.movie);
  battery();
  if (!c.movie) {
    key(8, 54, 32, 24, '', c.flash === 'on'); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(20, 58); g.lineTo(14, 67); g.lineTo(19, 67); g.lineTo(16, 74); g.lineTo(24, 64); g.lineTo(19, 64); g.lineTo(23, 58); g.fill(); text(c.flash === 'auto' ? 'A' : c.flash === 'on' ? '' : 'x', 33, 66, 'center');
    key(8, 100, 32, 24, c.timer ? String(c.timer) : '', !!c.timer); if (!c.timer) { g.strokeStyle = '#fff'; g.lineWidth = 1.5; g.beginPath(); g.arc(24, 113, 7, 0, 7); g.moveTo(24, 113); g.lineTo(24, 108); g.moveTo(21, 103.5); g.lineTo(27, 103.5); g.stroke(); }
    key(280, 54, 32, 24, '', c.burst); g.strokeStyle = '#fff'; g.lineWidth = 1.4; for (const i of [0, 1, 2]) g.strokeRect(288 + i * 3, 59 + i * 3, 11, 8);
    key(280, 100, 32, 24, '', c.smile); g.beginPath(); g.arc(296, 112, 7, 0, 7); g.moveTo(300, 113); g.arc(296, 112.5, 4, 0.2, Math.PI - 0.2); g.stroke(); g.fillStyle = '#fff'; g.fillRect(293, 108.5, 1.6, 2); g.fillRect(297.5, 108.5, 1.6, 2);
  }
  if (c.recording && reel) { g.fillStyle = '#ff3b2a'; g.beginPath(); g.arc(134, 14, 4, 0, 7); g.fill(); text(`REC 0:0${Math.floor(reel.seconds)}`, 143, 14.5); }
  text(c.card ? `8M  ${Math.max(0, 640 - c.photos.length)}` : 'NO CARD', 312, 14, 'right', c.card ? '#fff' : '#ffb03a');
  if (c.zoom > 0) { g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(100, 26, 70, 3); g.fillStyle = '#fff'; g.fillRect(99 + 70 * c.zoom, 23, 3, 9); text(`${(1 + 2 * c.zoom).toFixed(1)}x`, 178, 28); }
  if (c.count) text(String(c.count), 160, 88, 'center', '#fff', 46);
}
const it = (id: number) => `101-${String(id).padStart(4, '0')}`;
let heard = '', silent = -1;
on('hush', () => { const item = items()[cyber().at]; if (!cyber().play) return; stopTape(); silent = item?.id ?? -1; setCyber({ slides: false }); });
on('card', ({ id, to }) => { if (id === 'duo' && to !== 'home') stopRecording(); });
