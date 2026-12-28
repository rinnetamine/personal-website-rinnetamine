/** The 3DS: what its keys, slides and slots do, and its home screen. The apps on it are only fetched when one is opened. */
import { deviceSound, play, stop } from '../audio';
import { emit, gaze, on } from '../bus';
import { keyToSemitones } from '../pattern';
import { fit } from '../place';
import { get, punch, set, setCam, setDs, setLite, type DeskState, type DsPage, type Hurdle } from '../store';
import { chime, chirp, clunk, deny, flick, leaf, mirror, pin, plugClick, ratchet, servo, splash, tick, tray } from '../sounds';
import * as camcorder from './camcorder';
import type { Control, Keys, Port } from './control';
import * as cybershot from './cybershot';
import type * as Apps from './ds3apps';
import * as psp from './psp';
import { down as heroKeys } from './switch';

const me = () => get().ds;
export const lidOpen = (s = get()) => !!s.open['3ds'];
/** Closing the lid puts it to sleep. */
export const powered = (s = get()) => s.ds.on && lidOpen(s);
export const sound = (make: () => Float32Array, level = 1, rate = 1) => deviceSound(make, level, rate);
const loud = (d = me()) => d.volume * (d.phones ? 0.3 : 1);
/** What comes from its speakers follows the volume slider. */
export const speak = (make: () => Float32Array, level: number, rate = 1) => { if (loud()) sound(make, level * loud(), rate); };
const click = (pitch: number) => { sound(tick, 0.6, 0.9 + pitch * 0.055); if (powered() && me().keys) speak(pin, 0.4, 0.42 + pitch * 0.045); };

let apps: typeof Apps | null = null;
export const loadApps = () => import('./ds3apps').then((made) => (apps = made));

// ---- pages ----

export const COLOURS = ['#e8553f', '#f0b24b', '#35a58c', '#4a7fd6'];
export const THEMES: [string, string, string][] = [['dusk', '#1d3b6b', '#e39a78'], ['mint', '#1f5a57', '#bfe0b2'], ['plum', '#3a2352', '#d68fa8']];
/** The pages that a pair opens. */
export const SHARED: Record<string, DsPage> = { 'piano roll': 'roll', 'dolphin visit': 'pond', 'live map': 'map', 'fisheye depth': 'eye', '3d photo': 'stereo', 'hero falls over': 'hero' };
/** What the home screen has to open right now. The game needs its card, the album its SD card, and a pair adds its own. */
export const icons = (s = get()): { page: DsPage; name: string }[] => {
  const own: { page: DsPage; name: string }[] = [{ page: 'sketch', name: 'sketch tune' }, { page: 'camera', name: '3D camera' }, ...(s.ds.sd ? [{ page: 'album' as const, name: 'album' }] : []), ...(s.ds.game ? [{ page: 'boat' as const, name: 'paper boat' }] : []), { page: 'pond', name: 'pond' }, { page: 'settings', name: 'settings' }];
  const shared = s.pairs.filter((name) => SHARED[name] && SHARED[name] !== 'pond').slice(-2).map((name) => ({ page: SHARED[name], name }));
  return [...own, ...shared];
};
const alone = { pen: null, touching: false, info: false } as const;
export function go(page: DsPage) {
  setTune(false);
  if (page !== 'home') void loadApps();
  setDs({ page, ...alone, ...(page === 'boat' && { boat: { x: 1, lane: 1, score: 0, lives: 3, run: false, hops: 0 } }), ...(page === 'album' && { at: Math.max(0, me().photos.length - 1) }) });
}
const enter = (row = me().row) => { const icon = icons()[row]; if (!icon) return; setDs({ row }); speak(chime, 0.5, 1.5); go(icon.page); };
/** The melody of the drawing starts or stops. */
export function setTune(run: boolean) {
  if (run === me().tune) return;
  setDs({ tune: run });
  void loadApps().then((made) => made.tune(get().ds.tune));
}
on('hush', () => { setTune(false); if (me().boat.run) setDs({ boat: { ...me().boat, run: false } }); });
/** The lid. While it is shut everything sleeps, and goes on where it was. */
export function lid(wide = !lidOpen()) {
  if (!wide) { setTune(false); setDs({ touching: false, boat: { ...me().boat, run: false } }); }
  set({ open: { ...get().open, '3ds': wide } });
  sound(wide ? ratchet : clunk, 0.8, wide ? 0.75 : 0.9);
  if (wide && me().on) speak(chime, 0.35, 1.8);
  fit('3ds');
}

// ---- the pen ----

export const LOW = { w: 320, h: 240 }, PAPER = 200;
const within = (v: number, low: number, high: number) => Math.min(high, Math.max(low, v));
/** Where the grid of the piano roll starts, and how large its cells are. */
export const ROLL = { x: 32, y: 8, w: 18, h: 12 };
const cellAt = (x: number, y: number): [number, number] => [within(Math.floor((x - ROLL.x) / ROLL.w), 0, 15), 15 - within(Math.floor((y - ROLL.y) / ROLL.h), 0, 15)];
let erasing = false, lastCell = '';
function cell(x: number, y: number, first: boolean) {
  const at = cellAt(x, y), [step, key] = at, { slot, pattern, patterns } = get(), was = patterns[pattern][slot][step];
  if (first) { erasing = was === key; lastCell = ''; }
  if (lastCell === at.join()) return;
  lastCell = at.join();
  setDs({ cell: at });
  if (get().tabBroken) { if (first) speak(deny, 0.5, 1.6); return; }   // the sampler's lock tab is off, so its patterns stay as they are
  if (erasing) { if (was !== null) { punch(slot, step, null); sound(leaf, 0.4, 1.5); } return; }
  if (was === key) return;
  punch(slot, step, key);
  if (!get().playing) speak(pin, 0.5, 2 ** (keyToSemitones(key) / 12) * 0.5);
}
/** The PSP's lap, drawn as a loop of its own for each track. `at` is how far along it, 0 to 1, and `side` how far from the middle of the road. */
export function loop(track: number, at: number, side = 0): [number, number] {
  const point = (t: number) => { const a = t * Math.PI * 2 - Math.PI / 2, r = 1 + [0.16 * Math.sin(a * 3), 0.2 * Math.cos(a * 2), 0.13 * Math.sin(a * 5) + 0.1 * Math.cos(a * 2)][track]; return [160 + Math.cos(a) * r * 112, 100 + Math.sin(a) * r * 68]; };
  const [x, y] = point(at), [p, q] = point(at + 0.004), long = Math.hypot(p - x, q - y);
  return [x + ((y - q) / long) * side * 9, y + ((p - x) / long) * side * 9];
}
const LAP = 2600, MOST = 12;
/** The place on the track that lies nearest to the pen, if that is near enough. */
function nearest(x: number, y: number): [number, number] | null {
  let best = 1e9, at = 0;
  for (let i = 0; i < 200; i++) { const [p, q] = loop(get().psp.track, i / 200), far = Math.hypot(p - x, q - y); if (far < best) { best = far; at = i / 200; } }
  if (best > 26) return null;
  const [p, q] = loop(get().psp.track, at), [a, b] = loop(get().psp.track, at, 1), side = ((x - p) * (a - p) + (y - q) * (b - q)) / 81;
  return [at * LAP, within(side, -0.8, 0.8)];
}
function place([z, x]: [number, number], kind = me().tool) {
  if (kind === 'none') { const left = me().hurdles.filter((h) => Math.abs(h.z - z) > 60); if (left.length !== me().hurdles.length) { setDs({ hurdles: left }); sound(leaf, 0.6, 0.9); } return; }
  if (me().hurdles.some((h) => Math.abs(h.z - z) < 90)) return;
  setDs({ spot: [z, x], hurdles: [...me().hurdles, { z, x, kind } as Hurdle].slice(-MOST) });
  speak(kind === 'ramp' ? servo : clunk, 0.7, kind === 'ramp' ? 1.7 : 1.5);
}
function feed(x: number, y: number) { const { pond } = me(); setDs({ pond: { ...pond, x: within(x, 10, 310), y: within(y, 12, 188), food: pond.food + 1 } }); sound(splash, 0.5 * Math.max(0.2, loud()), 1.2 + Math.random() * 0.3); }
/** The visitor touches the lower screen, whose corner is 0, 0 and whose other corner is 320, 240. */
export function pen(x: number, y: number, how: 'down' | 'move' | 'up') {
  const d = me();
  if (!powered()) return;
  if (how === 'up') { if (d.touching) setDs({ touching: false }); return; }
  if (how === 'move' && !d.touching) return;
  const first = how === 'down';
  if (first) sound(tick, 0.35, (d.stylus ? 2.3 : 1.1) + Object.keys(HELP).indexOf(d.page) * 0.02);
  setDs({ pen: [x, y], touching: true });
  switch (d.page) {
    case 'sketch': {
      const [p, q] = [within(x, 0, 320), within(y, 0, PAPER)], last = d.strokes.at(-1);
      // The stylus draws a fine line, a finger a thick one.
      if (first || !last) setDs({ strokes: [...d.strokes, { points: [[p, q]] as [number, number][], colour: d.colour, thick: !d.stylus }].slice(-40) });
      else { const [a, b] = last.points.at(-1)!; if (Math.hypot(p - a, q - b) > 2.5) setDs({ strokes: [...d.strokes.slice(0, -1), { ...last, points: [...last.points, [p, q]] }] }); }
      return;
    }
    case 'roll': cell(x, y, first); return;
    case 'map': { const at = nearest(x, y); if (at) place(at); return; }
    case 'pond': if (first) feed(x, y); else setDs({ pond: { ...d.pond, x, y } }); return;
    case 'eye': setDs({ bulge: [within(x / 320, 0.15, 0.85), within(y / PAPER, 0.15, 0.85)] }); return;
    case 'boat': if (first) steer(within(Math.floor((x - 20) / 40), 0, 6), within(Math.floor(y / 67), 0, 2)); return;
  }
}
/** The pen is moved by key. Where nothing was drawn yet it starts in the middle. */
export function movePen(dx: number, dy: number) {
  const { pen: at, touching } = me(), [x, y] = at ?? [160, 100], to: [number, number] = [within(x + dx, 0, 319), within(y + dy, 0, PAPER - 1)];
  if (touching) pen(...to, 'move'); else setDs({ pen: to });
}
export function tapPen() { const { pen: at, touching } = me(), [x, y] = at ?? [160, 100]; pen(x, y, touching ? 'up' : 'down'); }

// ---- the camera, the boat ----

let busy = false;
/** Both outer cameras take a picture at once, a little apart. */
export async function shoot() {
  const d = me();
  if (!d.sd) { speak(deny, 0.7, 1.15); setDs({ info: !d.info }); return; }
  if (busy) return;
  busy = true;
  sound(mirror, 0.7, 1.25);
  setDs({ info: false, touching: false });
  try { const id = await (await loadApps()).stereoShot(d.inner ? 2 : 8 + d.apart * 8); if (id) { const all = [...me().photos, id]; if (all.length > 8) apps?.forget(all[0]); setDs({ photos: all.slice(-8), at: Math.min(8, all.length) - 1 }); } } finally { busy = false; }
}
function steer(x: number, lane: number) {
  const { boat } = me(), to = { x: within(x, 0, 6), lane: within(lane, 0, 2) };
  if (to.x === boat.x && to.lane === boat.lane) { hop(); return; }
  setDs({ boat: { ...boat, ...to } });
  sound(splash, 0.25, 1.9 + to.lane * 0.2);
}
function hop() { const { boat } = me(); setDs({ boat: { ...boat, hops: boat.hops + 1 } }); speak(chirp, 0.35, 0.8); }
function sail() { const { boat } = me(); setDs({ boat: boat.lives ? { ...boat, run: !boat.run } : { x: 1, lane: 1, score: 0, lives: 3, hops: 0, run: true } }); speak(chime, 0.4, me().boat.run ? 1.35 : 0.9); }

/** What the hero from the Switch hears while it is over here. */
const steerHero = (id: string) => (is: boolean) => { if (!['left', 'right', 'a', 'b', 'y'].includes(id)) return; if (is) heroKeys.add(id); else heroKeys.delete(id); };

// ---- keys ----

type Key = 'up' | 'down' | 'left' | 'right' | 'a' | 'b' | 'x' | 'y' | 'l' | 'r' | 'select' | 'home' | 'start';
const PITCH: Record<Key, number> = { up: 10, down: 6, left: 7, right: 9, a: 13, b: 4, x: 12, y: 8, l: 2, r: 3, select: 11, home: 1, start: 14 };
const WAY: Partial<Record<Key, [number, number]>> = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
const info = () => setDs({ info: !me().info });
const slider = (by: number) => { const d = me(), to = within(Math.round((d.depth + by) * 20) / 20, 0, 1); if (to === d.depth) info(); else setDs({ depth: to }); };
export const SETTINGS = ['colour', 'key sounds', 'brightness', 'text size'] as const;
function change(row: number, by = 1) {
  const d = me();
  if (row === 0) setDs({ theme: (d.theme + by + THEMES.length) % THEMES.length }); else if (row === 1) setDs({ keys: !d.keys }); else if (row === 2) setDs({ bright: (d.bright + by + 3) % 3 }); else setDs({ large: !d.large });
}
const slotBy = (by: number) => set({ slot: (get().slot + by + 16) % 16 });
const wipeSlot = () => { const { slot, pattern, patterns } = get(), row = patterns[pattern][slot]; if (get().tabBroken || row.every((n) => n === null)) info(); else { row.forEach((n, i) => { if (n !== null) punch(slot, i, null); }); sound(tray, 0.5, 1.45); } };
const runSampler = () => { if (get().playing) stop(); else play(); };
const eraseLast = () => { const { strokes } = me(); if (!strokes.length) { info(); return; } setDs({ strokes: strokes.slice(0, -1) }); if (strokes.length === 1) setTune(false); sound(leaf, 0.6, 1.2); };
const wipePaper = () => { if (!me().strokes.length) { info(); return; } setTune(false); setDs({ strokes: [] }); sound(leaf, 0.9, 0.8); };
const singDrawing = () => { if (!me().strokes.length) { speak(deny, 0.5, 1.5); info(); } else setTune(!me().tune); };
const film = () => { if (get().camcorder.recording) camcorder.stopRecording(); else camcorder.startRecording(); };
const leafTo = (by: number) => { const d = me(), n = d.photos.length; sound(leaf, 0.6, by > 0 ? 1.35 : 1.25); if (n < 2) info(); else setDs({ at: (d.at + by + n) % n, info: false }); };
const erasePhoto = () => { const d = me(); if (!d.photos.length) { info(); return; } sound(tray, 0.5, 1.5); apps?.forget(d.photos[d.at]); setDs({ photos: d.photos.filter((_, i) => i !== d.at), at: Math.max(0, d.at - 1) }); };
const nextTool = () => { const { tool } = me(); setDs({ tool: tool === 'ramp' ? 'crate' : tool === 'crate' ? 'none' : 'ramp' }); };
const wipeTrack = () => { if (!me().hurdles.length) { info(); return; } setDs({ hurdles: [] }); sound(leaf, 0.8, 0.95); };
const again = () => { if (!me().pair.length) { info(); return; } setDs({ pair: [] }); sound(leaf, 0.7, 1.05); };
const aside = (by: number) => { const to = within(me().aside + by, -3, 3); if (to === me().aside) info(); else { setDs({ aside: to }); sound(servo, 0.3, 1.3 + to * 0.08); } };

export function press(key: Key) {
  click(PITCH[key]);
  if (!powered()) return;
  const d = me(), way = WAY[key], [dx, dy] = way ?? [0, 0], side = key === 'l' ? -1 : key === 'r' ? 1 : 0;
  if (key === 'home') {
    const shared = SHARED[get().pairs.filter((name) => SHARED[name]).at(-1) ?? ''];
    if (d.page !== 'home') go('home'); else if (shared) go(shared); else setDs({ row: d.row ? 0 : 1 });
    return;
  }
  if (key === 'select' && d.page !== 'sketch') { info(); return; }
  switch (d.page) {
    case 'hero':
      if (key === 'start') setLite({ paused: !get().lite.paused }); else if (get().lite.end) { if (key === 'a' || key === 'b') apps?.kite.next(); setLite({ drive: true, info: !get().lite.info }); }
      else if (key === 'x') { if (!apps?.kite.use()) info(); } else if (side || key === 'up') setLite({ far: !get().lite.far }); else if (key === 'down' || get().lite.drive) info(); else setLite({ drive: true });
      return;
    case 'home': {
      const n = icons().length;
      if (way) setDs({ row: (d.row + dx + dy * 4 + n * 4) % n === d.row ? (d.row + 1) % n : (d.row + dx + dy * 4 + n * 4) % n }); else if (key === 'a' || key === 'start') enter(); else if (key === 'x') change(0); else if (key === 'y') change(2); else if (key === 'l') go('camera'); else if (key === 'r') go(d.sd ? 'album' : 'camera'); else info();
      return;
    }
    case 'sketch':
      if (way) movePen(dx * 10, dy * 10); else if (key === 'select') tapPen(); else if (key === 'a' || key === 'start') singDrawing(); else if (key === 'b') { if (d.strokes.length) eraseLast(); else go('home'); } else if (key === 'x') wipePaper(); else setDs({ colour: (d.colour + (side || 1) + 4) % 4 });
      return;
    case 'camera':
      if (key === 'a' || side) void shoot(); else if (key === 'b') go('home'); else if (key === 'x') go(d.sd ? 'album' : 'home'); else if (key === 'y') setDs({ inner: !d.inner }); else if (key === 'start') setDs({ depth: d.depth ? 0 : 0.7 });
      else { const to = within(d.apart + dx - dy, 0, 3); if (to === d.apart) info(); else setDs({ apart: to }); }
      return;
    case 'album':
      if (dx || side) leafTo(dx || side); else if (dy) slider(-dy * 0.2); else if (key === 'b') go('home'); else if (key === 'x') erasePhoto(); else if (key === 'y') go('camera'); else info();
      return;
    case 'boat':
      if (key === 'start') sail(); else if (key === 'b') { if (d.boat.run) sail(); else go('home'); } else if (!d.boat.run && key === 'a') sail(); else if (way || side) steer(d.boat.x + dx + side * 2, d.boat.lane + dy); else hop();
      return;
    case 'pond':
      if (key === 'b') go('home'); else if (key === 'x') setDs({ pond: { ...d.pond, night: !d.pond.night } }); else if (way || side) setDs({ pond: { ...d.pond, x: (d.pond.x + dx * 20 + side * 60 + 320) % 320, y: (d.pond.y + dy * 20 + PAPER) % PAPER } }); else feed(d.pond.x, d.pond.y);
      return;
    case 'settings':
      if (dy || side) setDs({ row: (d.row + dy + side + 4) % 4 }); else if (key === 'b' || key === 'start') go('home'); else if (key === 'x') change(0); else if (key === 'y') change(2); else change(d.row % 4, dx || 1);
      return;
    case 'roll': {
      const [step, at] = d.cell, { slot, pattern, patterns } = get();
      if (way) setDs({ cell: [(step + dx + 16) % 16, (at - dy + 16) % 16] }); else if (key === 'a') cell(ROLL.x + step * ROLL.w + 2, ROLL.y + (15 - at) * ROLL.h + 2, true);
      else if (key === 'b') { if (patterns[pattern][slot][step] === null || get().tabBroken) info(); else punch(slot, step, null); } else if (key === 'x') wipeSlot(); else if (key === 'start') runSampler(); else slotBy(side || 1);
      return;
    }
    case 'map': {
      const [z, x] = d.spot;
      if (way || side) setDs({ spot: [(z + dx * 100 + side * 500 + LAP) % LAP, dy ? (x + dy * 0.4 > 0.9 ? -0.8 : x + dy * 0.4 < -0.9 ? 0.8 : x + dy * 0.4) : x] }); else if (key === 'a') { const was = d.hurdles; place(d.spot); if (me().hurdles === was) info(); }
      else if (key === 'b') { if (d.hurdles.length) setDs({ hurdles: d.hurdles.slice(0, -1) }); else info(); } else if (key === 'x') nextTool(); else if (key === 'y') wipeTrack(); else psp.press('start');
      return;
    }
    case 'eye':
      if (way) { const to = [within(d.bulge[0] + dx * 0.1, 0.15, 0.85), within(d.bulge[1] + dy * 0.1, 0.15, 0.85)] as [number, number]; if (to.join() === d.bulge.join()) info(); else setDs({ bulge: to }); }
      else if (side) slider(side * 0.1); else if (key === 'a' || key === 'start') film(); else if (key === 'b') { if (d.bulge.join() === '0.5,0.5') info(); else setDs({ bulge: [0.5, 0.5] }); } else if (key === 'x') setCam({ light: !get().camcorder.light }); else setCam({ zoom: (Math.round(get().camcorder.zoom * 4 + 1) % 5) / 4 });
      return;
    case 'stereo':
      if (dx || side) aside(dx || side * 2); else if (dy) slider(-dy * 0.2); else if (key === 'a' || key === 'start') { if (d.pair.length === 2) setDs({ pair: [] }); void cybershot.shoot(); setDs({ info: false, touching: !d.touching }); } else if (key === 'b') again(); else if (key === 'x') setDs({ pair: d.pair.length === 2 ? [d.pair[1], d.pair[0]] : d.pair, info: !d.info }); else set({ cybershot: { ...get().cybershot, flash: get().cybershot.flash === 'on' ? 'off' : 'on' } });
  }
}

// ---- the case, in millimetres, lying open and flat ----

type Place = [number, number, number];
const UP: Place = [0, 0, 1], UNDER: Place = [0, 0, -1], REAR: Place = [0, 1, 0], NEARBY: Place = [0, -1, 0], LEFT: Place = [-1, 0, 0], RIGHT: Place = [1, 0, 0], LID = 'lid-pivot';
const X = (x: number) => (x - 268) / 4, Y = (y: number) => (415 - y) / 4, L = (y: number) => 39.4 + (264 - y) / 4;
const key = (id: Key, name: string, x: number, y: number, w: number, h: number): Control => ({ id, name, faces: UP, box: [x, y, 13.4, w, h, 1.5], press: () => press(id), held: (is) => { if (me().page === 'hero' || !is) steerHero(id)(is); }, when: lidOpen });
const plug = (what: 'phones' | 'dc' | 'cord' | 'sd' | 'game' | 'stylus' | 'sdDoor', make: () => Float32Array, pitch: number) => () => { setDs({ [what]: !me()[what] }); sound(make, 0.7, me()[what] ? pitch : pitch * 0.88); };
/** A place on the touchscreen, given in its 320 by 240 dots. */
const touch = (page: DsPage, id: string, name: Control['name'], x: number, y: number, w: number, h: number, act: () => void, more: Partial<Control> = {}): Control => ({
  id: `${page}-${id}`, name, faces: UP, box: [-30.5 + ((x + w / 2) / 320) * 61, 27 - ((y + h / 2) / 240) * 46, 12.3, (w / 320) * 61, (h / 240) * 46, 0.2], press: act, ...more, when: (s) => powered(s) && s.ds.page === page && (more.when?.(s) ?? true),
});
const paper = (page: DsPage, name: string): Control => touch(page, 'paper', name, 0, 0, 320, PAPER, tapPen, { pen: { part: 'screen-3ds-low', at: (x, y, how) => pen(x * LOW.w, y * LOW.h, how), step: movePen, tap: tapPen } });
/** The buttons in the bar under a page. `n` counts from the left, in eighths of the screen. */
const bar = (page: DsPage, id: string, name: Control['name'], n: number, wide: number, act: () => void, more: Partial<Control> = {}) => touch(page, id, name, n * 40, PAPER, wide * 40, 40, () => { sound(tick, 0.7, 1.35 + n * 0.11 + Object.keys(HELP).indexOf(page) * 0.009); act(); }, more);
const arm = 5.9, [PX, PY] = [X(67), Y(472)];

export const CONTROLS: Control[] = [
  { id: 'circle', name: 'Circle Pad: left and right', faces: UP, box: [X(67), Y(364), 13.6, 14.4, 14.4, 1.5], when: lidOpen, value: (s) => s.ds.stick, spring: 0.5, slide(stick) {
    const was = me().stick, far = Math.abs(stick - 0.5) > 0.24;
    if (was === 0.5) sound(tick, 0.35, 0.62);
    setDs({ stick });
    if (me().page === 'hero' && powered()) { steerHero('left')(stick < 0.26); steerHero('right')(stick > 0.74); if (far) setLite({ drive: true }); return; }
    if (powered() && far && Math.abs(was - 0.5) <= 0.24) press(stick > 0.5 ? 'right' : 'left');
  } },
  key('up', 'up', PX, PY + arm, 5.8, 6), key('down', 'down', PX, PY - arm, 5.8, 6), key('left', 'left', PX - arm, PY, 6, 5.8), key('right', 'right', PX + arm, PY, 6, 5.8),
  key('a', 'A', X(498), Y(371), 7.7, 7.7), key('b', 'B', X(470), Y(402), 7.7, 7.7), key('x', 'X', X(466), Y(339), 7.7, 7.7), key('y', 'Y', X(436), Y(371), 7.7, 7.7),
  key('select', 'SELECT', X(179), Y(532), 22, 7.6), key('home', 'HOME', X(271), Y(532), 22, 7.6), key('start', 'START', X(363), Y(532), 22, 7.6),
  { ...key('l', 'L', -58.5, 32, 14, 5), faces: REAR, box: [-58.5, 34, 5.6, 14, 2, 6], when: undefined }, { ...key('r', 'R', 58.5, 32, 14, 5), faces: REAR, box: [58.5, 34, 5.6, 14, 2, 6], when: undefined },
  { id: 'power', name: 'POWER', faces: UP, box: [X(440.5), Y(515.5), 12.8, 5.4, 5.4, 1], when: lidOpen, press: () => { setTune(false); setDs({ on: !me().on, page: 'home', ...alone }); sound(chime, 0.5, me().on ? 0.95 : 0.5); }, on: (s) => powered(s) },
  { id: 'depth', name: '3D depth slider', part: LID, faces: RIGHT, box: [66.5, L(177), 9.3, 1, 13, 3.4], value: (s) => s.ds.depth, slide: (depth) => { setDs({ depth }); sound(tick, 0.4, 0.75 + depth * 0.5); } },
  { id: 'volume', name: 'volume slider', faces: LEFT, box: [-66.5, -12, 5.9, 1, 17, 3.6], value: (s) => s.ds.volume, slide: (volume) => { setDs({ volume }); sound(tick, 0.5, 1.5 + volume * 0.4); speak(pin, 0.5, 1); } },
  { id: 'wifi', name: (s) => `wireless switch, now ${s.ds.wifi ? 'on' : 'off'}`, faces: RIGHT, box: [66.5, -6.8, 5.9, 1, 11.4, 3.6], press: () => { setDs({ wifi: !me().wifi }); sound(flick, 0.7, me().wifi ? 1.75 : 1.4); }, on: (s) => s.ds.wifi },
  { id: 'sd-door', name: (s) => (s.ds.sdDoor ? 'shut the SD card door' : 'open the SD card door'), part: 'sd-door', faces: LEFT, box: [-66.5, 12.5, 5, 1, 23.4, 4.8], press: plug('sdDoor', flick, 1.2), on: (s) => s.ds.sdDoor },
  { id: 'sd', name: (s) => (s.ds.sd ? 'take the SD card out' : 'put the SD card in'), faces: LEFT, box: [-66, 12.5, 5, 1, 21, 3], when: (s) => s.ds.sdDoor, press: () => { plug('sd', tray, 2.1)(); if (!me().sd && me().page === 'album') go('home'); setDs({ row: 0 }); }, on: (s) => s.ds.sd },
  { id: 'game', name: (s) => (s.ds.game ? 'take the game card out' : 'put the game card in'), faces: REAR, box: [1, 35.9, 3.9, 33, 1, 4.6], press: () => { plug('game', tray, 1.6)(); if (!me().game && me().page === 'boat') go('home'); setDs({ row: 0 }); }, on: (s) => s.ds.game },
  { id: 'stylus', name: (s) => (s.ds.stylus ? 'put the stylus back' : 'pull the stylus out'), faces: REAR, box: [-25.5, 35.9, 4.1, 6.4, 1, 6.4], press: plug('stylus', leaf, 1.75), on: (s) => s.ds.stylus },
  { id: 'dc', name: 'charger socket', faces: REAR, box: [-33.2, 35.9, 4.2, 8.8, 1, 4.6], press: plug('dc', plugClick, 0.9), on: (s) => s.ds.dc },
  { id: 'infrared', name: 'infrared window: say hello', faces: REAR, box: [38, 35.9, 4.2, 8.4, 1, 4.6], press: () => { sound(chirp, 0.35, 1.45); setDs({ sent: me().sent + 1 }); if (powered()) emit('infrared', { from: '3ds' }); } },
  { id: 'phones', name: 'headphone jack', faces: NEARBY, box: [0, -36.2, 5, 7, 1, 7], press: plug('phones', plugClick, 1.05), on: (s) => s.ds.phones },
  { id: 'cord', name: 'strap hole', faces: NEARBY, box: [-48.7, -36.2, 5.2, 7, 1, 5], press: plug('cord', leaf, 1.6), on: (s) => s.ds.cord },
  { id: 'inner', name: 'inner camera', part: LID, faces: UP, box: [X(258), L(27), 12.4, 6.4, 6.4, 0.6], when: lidOpen, press: () => { sound(flick, 0.5, 2); if (powered()) { if (me().page !== 'camera') go('camera'); setDs({ inner: true, info: !me().info }); } } },
  { id: 'outer', name: 'the two outer cameras', part: LID, faces: UNDER, box: [1.2, L(26), 4.1, 41, 8.4, 0.6], press: () => { sound(flick, 0.5, 1.85); if (powered()) { if (me().page !== 'camera') go('camera'); setDs({ inner: false, info: !me().info }); } } },
  { id: 'lid', name: 'close the lid', part: LID, faces: UP, box: [0, 43.2, 12.4, 80, 6.4, 0.6], when: lidOpen, press: () => lid(false) },
  { id: 'lid-shut', name: 'open the lid', part: LID, faces: UNDER, box: [0, L(150), 4, 90, 40, 0.6], when: (s) => !lidOpen(s), press: () => lid(true) },
  // the touchscreen
  ...Array.from({ length: 8 }, (_, i) => touch('home', `icon-${i}`, (s) => `open ${icons(s)[i]?.name}`, 10 + (i % 4) * 76, 26 + Math.floor(i / 4) * 92, 72, 86, () => { sound(tick, 0.7, 1.32 + i * 0.05); enter(i); }, { when: (s) => i < icons(s).length })),
  touch('home', 'open', (s) => `open ${icons(s)[s.ds.row]?.name}`, 0, 212, 320, 28, () => { sound(tick, 0.7, 1.28); enter(); }),
  paper('sketch', 'paper: draw a line, and it becomes a melody'),
  ...COLOURS.map((_, i) => bar('sketch', `ink-${i}`, `ink ${['red', 'yellow', 'green', 'blue'][i]}`, i, 1, () => (me().colour === i ? info() : setDs({ colour: i })), { on: (s) => s.ds.colour === i })),
  bar('sketch', 'tune', (s) => (s.ds.tune ? 'stop the melody' : 'play the melody'), 4, 2, singDrawing, { on: (s) => s.ds.tune }), bar('sketch', 'undo', 'take the last line away', 6, 1, eraseLast), bar('sketch', 'wipe', 'new sheet', 7, 1, wipePaper),
  touch('camera', 'photo', 'take a 3D photo', 80, 30, 160, 140, () => void shoot()), bar('camera', 'flip', (s) => (s.ds.inner ? 'use the outer cameras' : 'use the inner camera'), 0, 3, () => setDs({ inner: !me().inner }), { on: (s) => s.ds.inner }), bar('camera', 'album', 'album', 5, 3, () => go(me().sd ? 'album' : 'home')),
  touch('album', 'photo', (s) => `photo ${s.ds.photos.length ? s.ds.at + 1 : 0} of ${s.ds.photos.length}: swipe for the next`, 50, 20, 220, 160, () => leafTo(1), { swipe: leafTo }), bar('album', 'erase', 'erase this photo', 0, 3, erasePhoto), bar('album', 'camera', 'camera', 5, 3, () => go('camera')),
  paper('boat', 'the sea from above: tap where the boat should go'), bar('boat', 'sail', (s) => (s.ds.boat.run ? 'pause' : 'set sail'), 0, 4, sail, { on: (s) => s.ds.boat.run }), bar('boat', 'hop', 'hop', 4, 4, hop),
  paper('pond', 'the water: touch it'), bar('pond', 'feed', 'throw food', 0, 4, () => feed(me().pond.x, me().pond.y)), bar('pond', 'night', (s) => (s.ds.pond.night ? 'make it day' : 'make it night'), 4, 4, () => setDs({ pond: { ...me().pond, night: !me().pond.night } }), { on: (s) => s.ds.pond.night }),
  ...SETTINGS.map((name, i) => touch('settings', `row-${i}`, name, 10, 14 + i * 46, 300, 42, () => { sound(tick, 0.7, 1.31 + i * 0.07); setDs({ row: i }); change(i); })),
  paper('roll', 'piano roll: draw the notes of the chosen sound'), bar('roll', 'before', 'sound before', 0, 1, () => slotBy(-1)), bar('roll', 'after', 'next sound', 3, 1, () => slotBy(1)), bar('roll', 'run', (s) => (s.playing ? 'stop the sampler' : 'start the sampler'), 4, 2, runSampler, { on: (s) => s.playing }), bar('roll', 'wipe', 'erase the notes of this sound', 6, 2, wipeSlot),
  paper('map', 'the race track: draw on it'), bar('map', 'tool', (s) => `draws ${s.ds.tool === 'none' ? 'nothing: it erases' : `${s.ds.tool}s`}`, 0, 3, nextTool), bar('map', 'wipe', 'clear the track', 3, 2, wipeTrack), bar('map', 'race', 'start or pause the race', 5, 3, () => psp.press('start')),
  paper('eye', 'the fisheye picture: touch where it should bulge'), bar('eye', 'film', (s) => (s.camcorder.recording ? 'stop filming' : 'film'), 0, 3, film, { on: (s) => s.camcorder.recording }), bar('eye', 'light', 'light of the camcorder', 3, 2, () => setCam({ light: !get().camcorder.light }), { on: (s) => s.camcorder.light }), bar('eye', 'middle', 'bulge in the middle', 5, 3, () => (me().bulge.join() === '0.5,0.5' ? info() : setDs({ bulge: [0.5, 0.5] }))),
  touch('stereo', 'left', 'a step to the left', 0, 120, 70, 70, () => aside(-1)), touch('stereo', 'right', 'a step to the right', 250, 120, 70, 70, () => aside(1)), bar('stereo', 'take', 'take a photo with the Cyber-shot', 0, 5, () => press('a')), bar('stereo', 'again', 'start over', 5, 3, again),
  ...([['left', 'walk to the left', 0], ['right', 'walk to the right', 2], ['a', 'jump, and hold to glide', 5]] as const).map(([id, name, n]) => bar('hero', id === 'a' ? 'jump' : id, name, n, n > 4 ? 3 : 2, () => { if (get().lite.end) apps?.kite.next(); setLite({ drive: true }); }, { held: (is) => steerHero(id)(is) })),
];
export const PORTS: Port[] = [
  { on: (s) => s.ds.dc, shape: 'flat', at: [-33, 35.9, 4.2], out: [0, 1, 0], wide: 6, aside: true },
  { on: (s) => s.ds.phones, shape: 'round', at: [0, -36.2, 5], out: [0, -1, 0] },
  { on: (s) => s.ds.cord, shape: 'cord', at: [-48.7, -35.6, 5.2], out: [0, -1, 0] },
];
export const KEYS: Keys = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', Enter: 'a', Backspace: 'b' };

/** Its cameras look while someone wants their picture. */
export const looking = (s = get()) => powered(s) && s.ds.page === 'camera' && s.held === '3ds';
let live: HTMLCanvasElement | null = null;
export const seen = (picture: HTMLCanvasElement) => { live = picture; };
/** Something on its screens moves by itself. */
export const lively = (s: DeskState) => powered(s) && s.ds.page !== 'settings' && s.ds.page !== 'album';

// ---- the screens ----

type G = CanvasRenderingContext2D;
export const type = (g: G, t: string, x: number, y: number, size = 13, align: CanvasTextAlign = 'left', color = '#fff') => { g.font = `600 ${size * (me().large ? 1.18 : 1)}px Inter, sans-serif`; g.textAlign = align; g.textBaseline = 'middle'; g.fillStyle = color; g.fillText(t, x, y); };
/** Real depth: each layer lies nearer (1) or further away (-1) than the glass, and shifts against the others when the device turns. The slider sets how much. */
export function layers(g: G, s: DeskState, now: number, all: [z: number, paint: () => void][]) {
  const x = Math.max(-1.2, Math.min(1.2, gaze.x + (gaze.still ? 0 : Math.sin(now / 1300) * 0.3))), y = Math.max(-1, Math.min(1, gaze.y));
  for (const [z, paint] of all) { const k = z * s.ds.depth, big = 1 + k * 0.07; g.save(); g.translate(200 + x * k * 24, 120 + y * k * 12); g.scale(big, big); g.translate(-200, -120); paint(); g.restore(); }
}
const LIGHTS = [0.45, 0.72, 1];
const dim = (g: G, s: DeskState, w: number) => { if (s.ds.bright < 2) { g.fillStyle = `rgba(0,0,0,${1 - LIGHTS[s.ds.bright]})`; g.fillRect(0, 0, w, 240); } };
const black = (g: G, w: number) => { g.globalAlpha = 1; g.fillStyle = '#000'; g.fillRect(0, 0, w, 240); };
/** One wave of the sea, wide enough to be shifted. */
export const wave = (g: G, y: number, high: number, long: number, at: number, color: string) => { g.fillStyle = color; g.beginPath(); g.moveTo(-50, 290); for (let x = -50; x <= 450; x += 8) g.lineTo(x, y + Math.sin(x / long + at) * high); g.lineTo(450, 290); g.fill(); };
export function boat(g: G, x: number, y: number, size: number, lean: number) {
  g.save(); g.translate(x, y); g.rotate(lean); g.scale(size, size);
  g.fillStyle = '#fff'; g.beginPath(); g.moveTo(-46, 0); g.lineTo(46, 0); g.lineTo(28, 24); g.lineTo(-28, 24); g.fill();
  g.fillStyle = '#d9dfe8'; g.beginPath(); g.moveTo(0, -46); g.lineTo(24, 0); g.lineTo(-24, 0); g.fill(); g.fillStyle = '#f4f6f9'; g.beginPath(); g.moveTo(0, -46); g.lineTo(0, 0); g.lineTo(-24, 0); g.fill();
  g.restore();
}
export const sky = (g: G, top: string, low: string) => { const fade = g.createLinearGradient(0, 0, 0, 240); fade.addColorStop(0, top); fade.addColorStop(0.75, low); g.fillStyle = fade; g.fillRect(-50, -40, 500, 330); };
/** The line along the top: signal, what is plugged in, and the battery. */
function status(g: G, s: DeskState) {
  const d = s.ds, now = new Date();
  g.fillStyle = 'rgba(0,0,0,.4)'; g.fillRect(0, 0, 400, 20);
  type(g, `${now.getDate()}/${now.getMonth() + 1}  ${now.getHours()}:${String(now.getMinutes()).padStart(2, '0')}`, 360, 10.5, 12, 'right');
  g.strokeStyle = '#fff'; g.lineWidth = 1; g.strokeRect(370.5, 5.5, 20, 10); g.fillRect(373, 8, d.dc ? 16 : 11, 5);
  if (d.wifi) for (let i = 0; i < 3; i++) g.fillRect(8 + i * 5, 14 - i * 4, 3, 2 + i * 4);
  type(g, [d.phones && 'phones', !d.sd && 'no SD card', d.stylus && 'stylus out'].filter(Boolean).join('   '), 32, 10.5, 11);
}
/** The upper screen, 400 by 240. */
export function drawTop(g: G, s: DeskState, now: number) {
  black(g, 400);
  if (!powered(s)) return;
  const d = s.ds, t = now / 1000, [, top, low] = THEMES[d.theme];
  if (d.page !== 'home') { if (apps) apps.top(g, s, now); else type(g, 'loading', 200, 120, 14, 'center'); }
  else {
    layers(g, s, now, [
      [-1, () => sky(g, top, low)], [-0.85, () => { g.fillStyle = '#ffe9bd'; g.beginPath(); g.arc(292, 128, 24, 0, 7); g.fill(); }],
      [-0.6, () => wave(g, 146, 3, 34, t * 0.5, '#6f7fa8')], [-0.3, () => wave(g, 164, 4.5, 43, t * 0.8, '#46618f')], [0.1, () => boat(g, 150, 148 + Math.sin(t) * 3, 1, Math.sin(t * 1.1) * 0.06)],
      [0.35, () => wave(g, 184, 6, 52, t * 1.1, '#27426e')], [0.9, () => wave(g, 206, 7.5, 61, t * 1.4, '#152a4b')],
      [1, () => { type(g, icons(s)[d.row]?.name ?? '', 200, 222, 15, 'center'); }],
    ]);
    status(g, s);
  }
  if (d.info) {
    const [first, second] = HELP[d.page];
    g.fillStyle = 'rgba(8,14,26,.8)'; g.fillRect(0, 194, 400, 46); type(g, first, 200, 208, 11.5, 'center'); type(g, second, 200, 226, 11.5, 'center', '#cfd8e6');
  }
  dim(g, s, 400);
}
/** Shown by SELECT: what the keys do on each page. */
const HELP: Record<DsPage, [string, string]> = {
  home: ['A: open     X: colour     Y: brightness', 'L: camera     R: album     3D slider: depth'],
  sketch: ['draw below: high lines sound high     A: play     Y: ink', 'B: undo     X: new sheet     SELECT: pen down or up'],
  camera: ['A, L or R: photo     Y: other camera     X: album', 'D-pad: how far the two lenses are apart     needs its SD card'],
  album: ['left and right: next photo     up and down: depth', 'Y: camera     X: erase'],
  boat: ['A: set sail, then hop     D-pad: steer', 'catch the stars, mind the rocks'],
  pond: ['touch the water, or A: throw food', 'X: day or night'],
  settings: ['up and down: choose     A: change', 'B: back'],
  roll: ['draw notes with the pen, touch one again to erase it', 'L, R: other sound     START: play     X: erase all'],
  map: ['draw on the track     X: ramp, crate or eraser', 'START: race on the PSP     Y: clear'],
  eye: ['3D slider or L and R: bend the picture', 'touch it to move the bulge     A: film     X: light'],
  stereo: ['take one photo, step aside, take another', '3D slider: depth     B: start over'],
  hero: ['D-pad or Circle Pad: walk     A or B: jump, hold to glide     Y: run', 'X: use an item     L, R: see it all     START: pause'],
};
const ICON: Partial<Record<DsPage, (g: G) => void>> = {
  sketch: (g) => { g.beginPath(); g.moveTo(-13, 9); g.bezierCurveTo(-6, -14, 2, 14, 13, -9); g.stroke(); g.beginPath(); g.arc(13, -9, 3.4, 0, 7); g.fill(); },
  camera: (g) => { g.strokeRect(-14, -8, 28, 18); for (const x of [-6, 6]) { g.beginPath(); g.arc(x, 1, 4, 0, 7); g.stroke(); } g.fillRect(-4, -12, 8, 3); },
  album: (g) => { g.strokeRect(-9, -12, 22, 17); g.strokeRect(-14, -6, 22, 17); g.beginPath(); g.moveTo(-11, 8); g.lineTo(-5, 0); g.lineTo(0, 5); g.lineTo(3, 2); g.lineTo(6, 8); g.fill(); },
  boat: (g) => { g.beginPath(); g.moveTo(-14, 2); g.lineTo(14, 2); g.lineTo(8, 10); g.lineTo(-8, 10); g.closePath(); g.moveTo(0, -13); g.lineTo(8, 2); g.lineTo(-8, 2); g.closePath(); g.fill(); },
  pond: (g) => { for (const r of [4, 9, 14]) { g.beginPath(); g.ellipse(0, 2, r, r * 0.6, 0, 0, 7); g.stroke(); } },
  settings: (g) => { for (const [y, x] of [[-8, 5], [0, -6], [8, 2]]) { g.fillRect(-13, y - 1, 26, 2); g.beginPath(); g.arc(x, y, 3.6, 0, 7); g.fill(); } },
  roll: (g) => { for (const [x, y] of [[-12, 6], [-4, 0], [4, -8], [4, 8]]) g.fillRect(x, y - 2, 8, 5); },
  map: (g) => { g.beginPath(); g.ellipse(0, 0, 13, 8, 0.4, 0, 7); g.stroke(); g.fillRect(-3, -11, 6, 5); },
  eye: (g) => { g.beginPath(); g.arc(0, 0, 13, 0, 7); g.moveTo(-13, 0); g.quadraticCurveTo(0, 9, 13, 0); g.moveTo(0, -13); g.quadraticCurveTo(9, 0, 0, 13); g.stroke(); },
  stereo: (g) => { g.strokeRect(-14, -9, 18, 14); g.strokeRect(-6, -4, 20, 14); },
  hero: (g) => { g.beginPath(); g.moveTo(3, -14); g.lineTo(12, -5); g.lineTo(3, 4); g.lineTo(-6, -5); g.closePath(); g.fill(); g.beginPath(); g.moveTo(3, 4); g.quadraticCurveTo(-2, 8, -10, 13); g.stroke(); },
};
const TINT: Record<DsPage, string> = { home: '#777', sketch: '#e86b5a', camera: '#5a86cf', album: '#a274c4', boat: '#f0a53b', pond: '#3f9f92', settings: '#7a8791', roll: '#d67aa2', map: '#4b5a86', eye: '#c9783f', stereo: '#3f8fa8', hero: '#4f9d69' };
/** The lower screen, 320 by 240. */
export function drawLow(g: G, s: DeskState, now: number) {
  black(g, 320);
  if (!powered(s)) return;
  const d = s.ds;
  if (d.page !== 'home') { if (apps) apps.low(g, s, now, live); else type(g, 'loading', 160, 120, 14, 'center'); }
  else {
    g.fillStyle = '#e9ebee'; g.fillRect(0, 0, 320, 240); g.fillStyle = '#d7dbe0'; for (let y = 0; y < 240; y += 6) g.fillRect(0, y, 320, 1);
    icons(s).forEach(({ page, name }, i) => {
      const x = 17 + (i % 4) * 76, y = 28 + Math.floor(i / 4) * 92, chosen = i === d.row;
      g.fillStyle = '#fff'; g.beginPath(); g.roundRect(x, y, 58, 56, 9); g.fill(); g.strokeStyle = '#b9bfc7'; g.lineWidth = 1; g.stroke(); g.fillStyle = TINT[page]; g.beginPath(); g.roundRect(x + 6, y + 5, 46, 46, 7); g.fill();
      g.save(); g.translate(x + 29, y + 28); g.fillStyle = g.strokeStyle = '#fff'; g.lineWidth = 2.4; g.lineJoin = g.lineCap = 'round'; ICON[page]!(g); g.restore();
      if (chosen) { g.strokeStyle = '#1f97ba'; g.lineWidth = 3 + (gaze.still ? 0 : Math.sin(now / 200)); g.beginPath(); g.roundRect(x - 3, y - 3, 64, 62, 11); g.stroke(); }
      type(g, name, x + 29, y + 68, 10.5, 'center', '#3b4149');
    });
    g.fillStyle = '#3b4149'; g.fillRect(0, 212, 320, 28); type(g, 'open', 160, 227, 14, 'center'); type(g, 'SELECT: help', 310, 227, 10, 'right', '#c5ccd4'); g.fillRect(0, 0, 0, 0);
    g.fillStyle = '#3b4149'; g.fillRect(0, 0, 320, 18); type(g, s.pairs.some((name) => SHARED[name]) ? 'HOME: back to your partner' : 'home', 160, 9.5, 11, 'center');
  }
  dim(g, s, 320);
}
