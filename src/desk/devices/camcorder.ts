/** The camcorder: what its controls do, and what its screen shows. */
import { deviceSound, playTape, record, stopTape } from '../audio';
import { emit, eyes, on } from '../bus';
import { addClip, addPhoto, cover, frameAt, keep, LONGEST, photos, Recording, reels } from '../film';
import { CAMCORDER, get, set, setCam, type DeskState } from '../store';
import { beep, clunk, deny, flick, pin, plugClick, ratchet, servo, shutterFold, tick, tray } from '../sounds';
import { type Control, type Port } from './control';

const cam = () => get().camcorder;
export const powered = (s = get()) => s.camcorder.on && s.camcorder.battery && s.lid > 0;
/** The lens only looks while its picture is wanted. */
export const looking = (s = get()) => powered(s) && (s.camcorder.recording || (!s.camcorder.usb && !s.camcorder.lead && !s.camcorder.play));

const sound = (make: () => Float32Array, level = 1, rate = 1) => deviceSound(make, level * (cam().phones ? 0.3 : 1), rate);
/** Touch keys need power. Without it a press only clicks. */
const live = (act: () => void) => () => { if (powered()) act(); else { sound(tick, 0.4); setCam({ focus: null }); } };

let reel: Recording | null = null;
let started = 0;
let last: HTMLCanvasElement | null = null;

export function startRecording() {
  const c = cam();
  if (reel || !powered() || c.usb || c.lead) return;
  if (!c.card) { sound(deny); return; }
  reel = new Recording();
  read = '';
  if (last) reel.add(last);
  record(reel.sounds);
  sound(beep, 0.7);
  setCam({ recording: true, movie: true, play: false, menu: false });
}
export function stopRecording() {
  if (!reel) return;
  const clip = reel.done();
  reel = null;
  record(null);
  if (hidden.on && read.length === MESSAGES[line].length && !read.includes('.')) { hidden.found.add(line); line = (line + 1) % MESSAGES.length; }
  sound(beep, 0.7, 0.8);
  const clips = addClip(cam().clips, clip);
  setCam({ recording: false, clips, at: clips.length - 1 });
  emit('video', { from: 'camcorder', id: clip.id });
}
/** The scene hands over each picture that the lens saw. */
export function seen(picture: HTMLCanvasElement) {
  last = picture;
  shine(picture);
  reel?.add(picture);
  if (reel && reel.seconds >= LONGEST) stopRecording();
}

// ---- infrared: the lens sees it, and the eye does not ----

const MESSAGES = ['fish at six', 'lamp off, sleep', 'pond is warm', 'gate 24 lies', 'who drew that'];
/** A letter is one blink, as long as it stands in the alphabet, so that a whole message fits into one clip. */
const BLINK = 370;
let line = 0, read = '';
/** Whether something sends, where the last picture shows it, and which messages were read so far. The scene says where it is. */
export const hidden: { on: boolean; at: { x: number; y: number; size: number } | null; found: Set<number> } = { on: false, at: null, found: new Set() };
/** Adds the light to a picture. In a clip each blink is written down as its letter. */
function shine(picture: HTMLCanvasElement) {
  if (!hidden.on) return;
  const g = picture.getContext('2d')!, { width: w, height: h } = picture, text = MESSAGES[line];
  const t = reel ? reel.seconds * 1000 : performance.now() % ((text.length + 2) * BLINK), n = Math.floor(t / BLINK), letter = text.charCodeAt(n) - 96;
  const { at } = hidden;
  if (at && letter > -64 && (t % BLINK) / BLINK < 0.3 + Math.max(0, letter) * 0.015) {
    const x = at.x * w, y = at.y * h, r = Math.max(9, at.size * h), glow = g.createRadialGradient(x, y, 0, x, y, r);
    glow.addColorStop(0, '#fff'); glow.addColorStop(0.18, 'rgba(236,214,255,.95)'); glow.addColorStop(0.45, 'rgba(180,110,255,.4)'); glow.addColorStop(1, 'rgba(150,80,255,0)');
    g.fillStyle = glow; g.fillRect(x - r, y - r, r * 2, r * 2);
  }
  if (!reel) return;
  while (read.length <= n && read.length < text.length) read += at ? text[read.length] : '.';
  g.font = `600 ${Math.round(h * 0.07)}px "DM Mono", monospace`; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillStyle = 'rgba(10,8,18,.6)'; const wide = g.measureText(text).width + h * 0.08; g.fillRect((w - wide) / 2, h * 0.76, wide, h * 0.1);
  g.fillStyle = '#e6d2ff'; g.fillText(read, w / 2, h * 0.812);
}

export const running = () => reel;
/** What its lens saw last. */
export const seeing = () => last;

export async function still() {
  if (!cam().card) { sound(deny); return; }
  sound(shutterFold, 0.8);
  const picture = await eyes.shoot('camcorder', cam().light);
  if (!picture) return;
  const id = keep(picture);
  setCam({ stills: addPhoto(cam().stills, id) });
  emit('photo', { from: 'camcorder', id });
  taken = { id, until: performance.now() + 900 };
}
let taken: { id: number; until: number } | null = null;

let replay = 0;
function playFrom(at: number) {
  stopTape();
  started = performance.now();
  replay = 0;
  setCam({ play: true, paused: false, menu: false, at });
}
export const showClips = (play: boolean) => {
  if (play && cam().recording) stopRecording();
  if (play) playFrom(Math.max(0, cam().clips.length - 1)); else { stopTape(); setCam({ play: false }); }
};

/** Opening the screen turns the camera on, closing it turns it off. */
export function swing(open = !get().lid) {
  if (!open) { stopRecording(); stopTape(); }
  sound(open ? ratchet : clunk, 0.8);
  set({ lid: open ? 1 : 0, ...(open && { lidTurn: 0, ...(get().held === 'camcorder' && { view: 'front', look: null }) }) });
  setCam(open ? { on: true } : { play: false, menu: false, cut: null });
}
const flip = (key: 'door' | 'hatch' | 'shoe', wide = 1) => () => { setCam({ [key]: !cam()[key] }); sound(cam()[key] ? flick : clunk, 0.7, wide); };
const plug = (key: 'mic' | 'phones' | 'hdmi' | 'usb' | 'dc' | 'av' | 'lead', pitch: number) => () => {
  if ((key === 'usb' || key === 'lead') && !cam()[key]) stopRecording();
  setCam({ [key]: !cam()[key] });
  sound(plugClick, 0.7, cam()[key] ? pitch : pitch * 0.85);
};
export function reset() {
  stopRecording(); stopTape();
  const { clips, stills, battery, card, door, hatch, shoe, mic, phones, hdmi, usb, dc, av, lead, tripod } = cam();
  set({ camcorder: { ...CAMCORDER, clips, stills, battery, card, door, hatch, shoe, mic, phones, hdmi, usb, dc, av, lead, tripod } });
  sound(pin, 0.8);
}

const LEFT: [number, number, number] = [-1, 0, 0], RIGHT: [number, number, number] = [1, 0, 0], UP: [number, number, number] = [0, 0, 1], DOWN: [number, number, number] = [0, 0, -1], BACK: [number, number, number] = [0, -1, 0];
const open = (s: DeskState) => s.lid > 0;
/** A place on the touchscreen, given in the picture's 480 by 270. */
const touch = (id: string, name: Control['name'], x: number, y: number, w: number, h: number, press: () => void, when: (s: DeskState) => boolean = () => true, more: Partial<Control> = {}): Control => ({
  id, name, part: 'turn', faces: RIGHT, box: [-22.1, 12.4 + ((x + w / 2) / 480) * 66.4, 51 - ((y + h / 2) / 270) * 37.4, 0.4, (w / 480) * 66.4, (h / 270) * 37.4], press, when: (s) => powered(s) && !s.camcorder.usb && !s.camcorder.lead && when(s), ...more,
});
/** The clips are on the card, so without it there are none. */
const inPlay = (s: DeskState) => s.camcorder.play && s.camcorder.card && s.camcorder.clips.length > 0, inMenu = (s: DeskState) => s.camcorder.menu && !s.camcorder.play;
const step = (by: number) => { const n = cam().clips.length; sound(tick, 0.8, by > 0 ? 1.25 : 0.85); if (n) playFrom((cam().at + by + n) % n); };

export const CONTROLS: Control[] = [
  { id: 'lid', name: (s) => (s.lid ? 'close the screen' : 'swing the screen out'), part: 'turn', box: [-27, 43.5, 30.7, 9, 87, 53], press: () => swing(), on: open },
  { id: 'zoom', name: 'zoom lever', faces: UP, box: [-2.5, 25.7, 66, 13, 9.6, 3], value: (s) => s.camcorder.zoom, slide: (zoom) => { setCam({ zoom }); sound(servo, 0.35, 0.8 + zoom * 0.6); } },
  { id: 'photo', name: 'PHOTO: take a still', faces: UP, box: [-2.5, 13.8, 66, 10, 4.2, 2], press: live(() => void still()) },
  { id: 'mode', name: (s) => `MODE: ${s.camcorder.movie ? 'film' : 'photo'}`, faces: UP, box: [-2.5, 6.1, 66, 10, 3.4, 2], press: live(() => { stopRecording(); setCam({ movie: !cam().movie, play: false }); sound(beep, 0.5, cam().movie ? 1 : 1.5); }), on: (s) => s.camcorder.movie },
  { id: 'start', name: (s) => (s.camcorder.recording ? 'STOP recording' : 'START recording'), faces: RIGHT, box: [21, 5.5, 35.7, 2, 10, 12.4], press: live(() => (cam().recording ? stopRecording() : cam().movie ? startRecording() : void still())), on: (s) => s.camcorder.recording },
  { id: 'power', name: 'POWER', faces: LEFT, box: [-21.5, 57.2, 46, 1, 5.6, 5.6], when: open, press: () => { if (!cam().battery) { sound(tick, 0.4); setCam({ on: false }); return; } if (cam().on) { stopRecording(); stopTape(); } setCam({ on: !cam().on, play: false, menu: false }); sound(beep, 0.8, cam().on ? 1.2 : 0.6); }, on: (s) => powered(s) },
  { id: 'light', name: 'LIGHT', faces: LEFT, box: [-21.5, 49.2, 37.2, 1, 5.6, 5.6], when: open, press: live(() => { setCam({ light: !cam().light }); sound(tick, 1, cam().light ? 1.35 : 1.05); }), on: (s) => s.camcorder.light },
  { id: 'play', name: 'play clips', faces: LEFT, box: [-21.5, 47.9, 45.7, 1, 5.8, 3.4], when: open, press: live(() => { sound(beep, 0.5, 1.8); showClips(!cam().play); }), on: (s) => s.camcorder.play },
  { id: 'mic', name: 'microphone jack', faces: LEFT, box: [-21.5, 30.6, 34, 6, 7, 7], when: open, press: plug('mic', 1.1), on: (s) => s.camcorder.mic },
  { id: 'phones', name: 'headphone jack', faces: LEFT, box: [-21.5, 30.6, 44, 6, 7, 7], when: open, press: plug('phones', 1), on: (s) => s.camcorder.phones },
  { id: 'hdmi', name: 'HDMI port', faces: LEFT, box: [-21.5, 30.4, 23.4, 6, 5, 9], when: open, press: plug('hdmi', 0.8), on: (s) => s.camcorder.hdmi },
  { id: 'usb', name: 'USB port', faces: LEFT, box: [-21.5, 30.4, 13.8, 6, 5, 7], when: open, press: plug('usb', 0.7), on: (s) => s.camcorder.usb },
  { id: 'reset', name: 'RESET, pressed with a pin', faces: LEFT, box: [-21.5, 11, 43.6, 1, 5.4, 5.4], when: open, press: reset },
  { id: 'door', name: 'DC IN and A/V cover', part: 'door', faces: RIGHT, box: [20.5, 25.4, 42.6, 2, 14.4, 20], press: flip('door', 1.3), on: (s) => s.camcorder.door },
  { id: 'dc', name: 'DC IN: charge it', faces: RIGHT, box: [20, 25.4, 46.4, 4, 6, 6], when: (s) => s.camcorder.door, press: plug('dc', 0.95), on: (s) => s.camcorder.dc },
  { id: 'av', name: 'A/V OUT', faces: RIGHT, box: [20, 25.4, 38.4, 4, 9, 5], when: (s) => s.camcorder.door, press: plug('av', 0.75), on: (s) => s.camcorder.av },
  { id: 'lead', name: 'the USB lead in the strap', part: 'usb', box: [35.6, 42, 29.2, 7, 15, 10], press: plug('lead', 0.65), on: (s) => s.camcorder.lead },
  { id: 'shoe', name: 'accessory shoe cover', part: 'shoe', faces: UP, box: [-2.5, 88.4, 64.5, 21.4, 26, 4], press: flip('shoe', 0.9), on: (s) => s.camcorder.shoe },
  { id: 'battery', name: (s) => (s.camcorder.battery ? 'take the battery out' : 'put the battery in'), part: 'cell', faces: BACK, box: [-3.6, -6, 26, 34, 11, 50], press: () => { stopRecording(); stopTape(); setCam({ battery: !cam().battery, ...(!cam().battery && { on: true }) }); sound(tray, 1, cam().battery ? 1 : 0.85); }, on: (s) => s.camcorder.battery },
  { id: 'latch', name: 'BATT release', faces: DOWN, box: [-16.8, 8.9, 0, 5, 6, 1.5], press: () => { stopRecording(); stopTape(); setCam({ battery: !cam().battery, ...(!cam().battery && { on: true }) }); sound(flick, 0.8, 1.5); } },
  { id: 'hatch', name: 'memory card door', part: 'hatch', faces: DOWN, box: [-2.2, 14.9, 0, 20.5, 16.4, 1.5], press: flip('hatch', 1.1), on: (s) => s.camcorder.hatch },
  { id: 'card', name: (s) => (s.camcorder.card ? 'take the memory card out' : 'put the memory card in'), faces: DOWN, box: [-2.2, 14.8, 2, 15, 7, 3], when: (s) => s.camcorder.hatch, press: () => { stopRecording(); showClips(false); setCam({ card: !cam().card }); sound(tray, 0.7, 1.7); }, on: (s) => s.camcorder.card },
  { id: 'tripod', name: 'tripod socket', faces: DOWN, box: [-5.5, 37, 0, 9.4, 9.4, 1.5], press: () => { setCam({ tripod: !cam().tripod }); sound(ratchet, 0.8, 1.4); }, on: (s) => s.camcorder.tripod },
  // the touchscreen
  touch('menu', 'MENU', 6, 6, 66, 40, () => { setCam({ menu: !cam().menu }); sound(tick); }, (s) => !s.camcorder.play, { on: (s) => s.camcorder.menu }),
  touch('see', 'see the clips', 6, 222, 60, 44, () => { sound(tick, 1, 1.5); showClips(true); }, (s) => !s.camcorder.play && !s.camcorder.menu),
  touch('focus', 'focus here', 150, 80, 180, 110, () => { setCam({ focus: cam().focus ? null : { x: 240, y: 135 } }); sound(tick, 0.8, 1.2); }, (s) => !s.camcorder.play && !s.camcorder.menu),
  touch('grid', 'grid lines', 90, 60, 300, 44, () => { setCam({ grid: !cam().grid }); sound(tick, 1, 1.1); }, inMenu, { on: (s) => s.camcorder.grid }),
  touch('steady', 'steady picture', 90, 112, 300, 44, () => { setCam({ steady: !cam().steady }); sound(tick, 1, 0.9); }, inMenu, { on: (s) => s.camcorder.steady }),
  touch('erase', 'erase all clips', 90, 164, 300, 44, () => { if (!cam().card) { sound(deny); return; } cam().clips.forEach(({ id }) => reels.delete(id)); setCam({ clips: [], at: 0, menu: false }); sound(tray, 0.6, 1.3); }, inMenu),
  touch('back', 'back to the camera', 6, 6, 66, 40, () => { sound(tick, 1, 1.6); showClips(false); }, (s) => s.camcorder.play),
  touch('previous', 'clip before', 6, 100, 60, 70, () => step(-1), inPlay),
  touch('pause', (s) => (s.camcorder.paused ? 'go on' : 'pause'), 170, 90, 140, 90, () => { const paused = !cam().paused; if (!paused) started = performance.now() - held * 1000; stopTape(); setCam({ paused }); sound(tick, 1, paused ? 0.7 : 0.75); }, inPlay, { on: (s) => s.camcorder.paused }),
  touch('next', 'clip after', 414, 100, 60, 70, () => step(1), inPlay),
];
let held = 0;

const onSide = (y: number, z: number): [number, number, number] => [-21.5, y, z];
export const PORTS: Port[] = [
  { on: (s) => s.camcorder.mic, shape: 'round', at: onSide(30.6, 34), out: LEFT }, { on: (s) => s.camcorder.phones, shape: 'round', at: onSide(30.6, 44), out: LEFT },
  { on: (s) => s.camcorder.hdmi, shape: 'flat', at: onSide(30.4, 23.4), out: LEFT, wide: 10 }, { on: (s) => s.camcorder.usb, shape: 'flat', at: onSide(30.4, 13.8), out: LEFT, wide: 7 },
  { on: (s) => s.camcorder.dc && s.camcorder.door, shape: 'round', at: [19, 25.4, 46.4], out: RIGHT }, { on: (s) => s.camcorder.av && s.camcorder.door, shape: 'flat', at: [19, 25.4, 38.4], out: RIGHT, wide: 8 },
  { on: (s) => s.camcorder.tripod, shape: 'legs', at: [-5.5, 37, 0], out: DOWN },
];

/** How loud the desk is right now, for the meter that a plugged microphone shows. */
let loud = 0;
on('beat', ({ hits }) => { if (hits.length) loud = Math.min(1, 0.4 + hits.length * 0.15); });

on('hush', () => { if (cam().play && !cam().paused) { stopTape(); setCam({ paused: true }); } });
on('card', ({ id, to }) => { if (id === 'video' && to !== 'home') { stopRecording(); showClips(false); } });

/** The screen, 480 by 270. */
export function draw(g: CanvasRenderingContext2D, s: DeskState, look: HTMLCanvasElement, now: number) {
  const c = s.camcorder;
  g.fillStyle = '#000'; g.fillRect(0, 0, 480, 270);
  if (!powered(s)) return;
  g.font = '600 15px Inter, sans-serif'; g.textBaseline = 'middle'; g.textAlign = 'left'; g.lineJoin = 'round';
  const ink = '#fff', text = (t: string, x: number, y: number, align: CanvasTextAlign = 'left', color = ink) => { g.textAlign = align; g.fillStyle = color; g.fillText(t, x, y); };
  /** Dark ground for words that lie on the picture itself. */
  const plate = (x: number, y: number, w: number, h: number) => { g.fillStyle = 'rgba(20,24,34,.6)'; g.fillRect(x, y, w, h); };
  const tag = (x: number, y: number, w: number, h: number, lit = false) => { g.fillStyle = lit ? 'rgba(240,130,30,.85)' : 'rgba(20,24,34,.75)'; g.strokeStyle = 'rgba(255,255,255,.7)'; g.lineWidth = 1; g.beginPath(); g.roundRect(x, y, w, h, 4); g.fill(); g.stroke(); };
  if (c.usb || c.lead) {
    g.strokeStyle = ink; g.lineWidth = 3; g.strokeRect(150, 100, 60, 44); g.strokeRect(270, 92, 70, 52); g.beginPath(); g.moveTo(210, 122); g.lineTo(270, 122); g.moveTo(290, 156); g.lineTo(320, 156); g.stroke();
    text('USB connected', 240, 200, 'center'); return;
  }
  const seconds = (n: number) => `${Math.floor(n / 60)}:${String(Math.floor(n % 60)).padStart(2, '0')}`;
  const cutting = c.cut && c.clips[c.cut.clip] && !c.play;
  if (c.play) {
    const clip = c.clips[c.at];
    if (!clip || !c.card) { text(c.card ? 'no clips yet' : 'no memory card', 240, 135, 'center'); }
    else {
      const t = c.paused ? held : (held = ((now - started) / 1000) % clip.seconds), round = c.paused ? replay : Math.floor((now - started) / 1000 / clip.seconds) + 1;
      if (round !== replay) { replay = round; playTape(reels.get(clip.id)?.sounds ?? [], c.mic ? 1.4 : 1); }
      const frame = frameAt(clip.id, t);
      if (frame) cover(g, frame, 0, 0, 480, 270);
      g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(80, 248, 320, 4); g.fillStyle = ink; g.fillRect(80, 248, (320 * t) / clip.seconds, 4);
      g.fillStyle = '#ff9a2e'; clip.cuts.forEach((cut) => g.fillRect(79 + (320 * cut) / clip.seconds, 243, 3, 14));
      text(`${c.at + 1}/${c.clips.length}`, 470, 20, 'right'); text(seconds(clip.seconds), 470, 250, 'right');
      for (const [x, d] of [[32, 1], [448, -1]]) { tag(x - 20, 115, 40, 40); g.fillStyle = ink; g.beginPath(); g.moveTo(x + 7 * d, 125); g.lineTo(x - 7 * d, 135); g.lineTo(x + 7 * d, 145); g.fill(); }
      if (c.paused) { g.fillStyle = 'rgba(255,255,255,.85)'; g.fillRect(224, 112, 11, 46); g.fillRect(245, 112, 11, 46); }
    }
    tag(8, 8, 58, 28); text('BACK', 37, 23, 'center');
    return;
  }
  const picture = cutting ? frameAt(c.clips[c.cut!.clip].id, (now - cutFrom) / 1000 % c.clips[c.cut!.clip].seconds) ?? look : look;
  const sway = c.steady || c.tripod || cutting ? 0 : 1;
  // Without a clip to show, the beat jumps between tight and wide views of the live picture.
  const jump = c.cut && !cutting ? [1, 1.7, 1.25, 2.3][c.cut.n % 4] : 1;
  g.save(); g.translate(240 + Math.sin(now / 700) * 6 * sway, 135 + Math.sin(now / 430) * 4 * sway); g.scale(jump * (sway ? 1.05 : 1), jump * (sway ? 1.05 : 1)); cover(g, picture, -240, -135, 480, 270); g.restore();
  if (whiteUntil > now) { g.fillStyle = `rgba(255,255,255,${Math.min(0.9, (whiteUntil - now) / 260)})`; g.fillRect(0, 0, 480, 270); }
  if (taken && now < taken.until && photos.has(taken.id)) { g.fillStyle = '#000'; g.fillRect(40, 22, 400, 226); cover(g, photos.get(taken.id)!, 46, 28, 388, 214); }
  if (c.grid) { g.strokeStyle = 'rgba(255,255,255,.7)'; g.lineWidth = 1; g.beginPath(); for (const v of [160, 320]) { g.moveTo(v, 0); g.lineTo(v, 270); } for (const v of [90, 180]) { g.moveTo(0, v); g.lineTo(480, v); } g.stroke(); }
  if (c.focus) { g.strokeStyle = '#ffcf4a'; g.lineWidth = 2; g.strokeRect(c.focus.x - 34, c.focus.y - 26, 68, 52); }
  tag(8, 8, 58, 28, c.menu); text('MENU', 14, 23);
  tag(8, 234, 34, 28); g.fillStyle = ink; g.beginPath(); g.moveTo(20, 241); g.lineTo(32, 248); g.lineTo(20, 255); g.fill();
  tag(394, 36, 78, 26); g.strokeStyle = ink; g.lineWidth = 2;
  if (c.movie) { g.strokeRect(404, 42, 18, 14); g.fillStyle = ink; for (let i = 0; i < 3; i++) { g.fillRect(400, 42 + i * 5.5, 2.5, 3); g.fillRect(424, 42 + i * 5.5, 2.5, 3); } text('film', 466, 50, 'right'); } else { g.strokeRect(402, 43, 22, 14); g.beginPath(); g.arc(413, 50, 4, 0, 7); g.stroke(); text('still', 466, 50, 'right'); }
  plate(194, 9, c.recording ? 98 : 70, 22);
  if (c.recording && reel) { g.fillStyle = '#ff3b2a'; g.beginPath(); g.arc(206, 20, 6, 0, 7); g.fill(); text(`REC ${seconds(reel.seconds)}`, 218, 20); } else text(c.cut ? 'CUT' : 'STBY', 218, 20);
  text(c.card ? `${Math.max(0, 119 - c.clips.length)} min` : 'NO CARD', 440, 20, 'right', c.card ? ink : '#ffb03a');
  g.lineWidth = 1.5; g.strokeStyle = ink; g.strokeRect(448, 13, 21, 11); g.fillStyle = c.dc ? '#7be08a' : ink; g.fillRect(450, 15, c.dc ? 17 : 14, 7);
  if (c.zoom > 0) { g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(90, 36, 90, 4); g.fillStyle = ink; g.fillRect(88 + 90 * c.zoom, 32, 4, 12); text(`${Math.round(1 + c.zoom * 16)}x`, 90, 54); }
  if (hidden.on && !c.menu) {
    if (hidden.at && !c.recording) { const x = Math.min(400, Math.max(80, hidden.at.x * 480)), y = hidden.at.y * 270; g.strokeStyle = '#c9a0ff'; g.lineWidth = 1.5; g.strokeRect(hidden.at.x * 480 - 20, y - 18, 40, 36); const under = y > 200 ? y - 30 : y + 30; plate(x - 56, under - 10, 112, 20); text('film this light', x, under, 'center', '#e6d2ff'); }
    text(hidden.at ? `infrared ${hidden.found.size}/${MESSAGES.length}` : 'infrared: out of view', 470, 76, 'right', '#e6d2ff');
  }
  if (c.light) text('LIGHT', 470, 200, 'right', '#ffcf4a');
  if (c.hdmi || c.av) text(c.hdmi ? 'HDMI out' : 'A/V out', 56, 250);
  text(c.mic ? 'EXT MIC' : '5.1ch', 470, 224, 'right'); text(c.phones ? 'phones' : 'HD FX', 470, 248, 'right');
  if (c.mic) { loud *= 0.9; for (let i = 0; i < 10; i++) { g.fillStyle = i / 10 < loud ? (i > 7 ? '#ff6a3a' : '#7be08a') : 'rgba(255,255,255,.25)'; g.fillRect(330 + i * 7, 220, 5, 9); } }
  if (c.menu) for (const [i, label, lit] of [[0, 'grid lines', c.grid], [1, 'steady picture', c.steady], [2, 'erase all clips', false]] as const) { tag(90, 60 + i * 52, 300, 44); text(label, 106, 83 + i * 52); if (i < 2) text(lit ? 'on' : 'off', 376, 83 + i * 52, 'right', lit ? '#ffb03a' : ink); else text(String(c.clips.length), 376, 83 + i * 52, 'right'); }
}
let cutFrom = 0, whiteUntil = 0;
/** The sampler hit something: the picture jumps to the clip that belongs to that sound. */
export function cutTo(slot: number) {
  const { clips, cut } = cam();
  cutFrom = performance.now();
  setCam({ cut: { clip: clips.length ? slot % clips.length : 0, n: (cut?.n ?? 0) + 1 } });
}
export const whiteOut = () => { whiteUntil = performance.now() + 300; reel?.cut(); };
