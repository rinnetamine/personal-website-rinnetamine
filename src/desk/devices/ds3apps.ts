/** What the 3DS shows in its apps and with its partners. Fetched when the first of them is opened. */
import { eyes, gaze, on } from '../bus';
import { cover, keep, photos } from '../film';
import { keyToSemitones, STEPS } from '../pattern';
import { get, setDs, type DeskState } from '../store';
import { chime, clunk, KIT, splash } from '../sounds';
import { seeing as fisheye } from './camcorder';
import { boat, COLOURS, layers, loop, PAPER, ROLL, SETTINGS, sky, sound, speak, THEMES, type, wave } from './ds3';
import { blow, kite, report } from './liteapps';
import { down } from './psp';
import * as race from './race';
import { down as down_ } from './switch';

type G = CanvasRenderingContext2D;
export { kite };
type Layer = [z: number, paint: () => void];
const canvas = (width: number, height: number) => Object.assign(document.createElement('canvas'), { width, height });

// ---- sketch tune: every line is a melody, read from left to right ----

/** Each ink has a voice of its own. */
const VOICES = [KIT[2], KIT[5], KIT[1], KIT[3]], LEVEL = [0.5, 0.55, 0.5, 0.5], BASE = [0.5, 1, 1, 1];
const WIDE = 320 / STEPS;
/** The height of a line in each of the sixteen columns, as a key on the scale. */
export function keysOf(points: [number, number][]): (number | null)[] {
  return Array.from({ length: STEPS }, (_, i) => {
    const middle = (i + 0.5) * WIDE;
    for (let n = 1; n < points.length; n++) { const [a, b] = points[n - 1], [c, d] = points[n]; if (Math.min(a, c) <= middle && Math.max(a, c) >= middle) return toKey(a === c ? b : b + ((d - b) * (middle - a)) / (c - a)); }
    // A dot or a short dash that stays within one column still sounds.
    return points.every(([x]) => Math.floor(x / WIDE) === i) ? toKey(points[0][1]) : null;
  });
}
const toKey = (y: number) => Math.max(0, Math.min(15, Math.round((1 - y / PAPER) * 15)));
let at = -1, struck = 0, timer: ReturnType<typeof setTimeout> | undefined, deaf: (() => void) | null = null;
function strike(step: number) {
  at = step; struck = performance.now();
  get().ds.strokes.forEach(({ points, colour, thick }) => { const key = keysOf(points)[step], before = step ? keysOf(points)[step - 1] : null; if (key !== null && (key !== before || step % 4 === 0)) speak(VOICES[colour], LEVEL[colour] * (thick ? 1.25 : 1), BASE[colour] * 2 ** (keyToSemitones(key) / 12)); });
}
/** Plays the drawing over and over, together with the sampler if that is running. */
export function tune(run: boolean) {
  clearTimeout(timer); deaf?.(); deaf = null; at = -1;
  if (!run) return;
  deaf = on('beat', ({ step }) => strike(step));
  const next = () => { if (!get().playing) strike((at + 1) % STEPS); timer = setTimeout(next, 15000 / get().bpm); };
  next();
}
const line = (g: G, points: [number, number][], colour: string, thick: number) => { g.strokeStyle = colour; g.lineWidth = thick; g.lineCap = g.lineJoin = 'round'; g.beginPath(); points.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); if (points.length === 1) g.lineTo(points[0][0] + 0.1, points[0][1]); g.stroke(); };
const bar = (g: G, all: [text: string, wide: number, lit?: boolean, colour?: string][]) => {
  let x = 0;
  g.fillStyle = '#2c3340'; g.fillRect(0, PAPER, 320, 40);
  for (const [text, wide, lit, colour] of all) { const w = wide * 40; if (!text && !colour) { x += w; continue; } g.fillStyle = colour ?? (lit ? '#1f97ba' : '#48515f'); g.beginPath(); g.roundRect(x + 2, PAPER + 3, w - 4, 34, 6); g.fill(); if (colour && lit) { g.strokeStyle = '#fff'; g.lineWidth = 2.5; g.stroke(); } if (text) type(g, text, x + w / 2, PAPER + 20.5, 12, 'center'); x += w; }
};
/** Where the pen is while it is moved by key, and a ring where a finger is. */
const nib = (g: G, s: DeskState) => { const { pen, touching } = s.ds; if (!pen) return; g.strokeStyle = '#d9402e'; g.lineWidth = 1.6; g.beginPath(); g.arc(pen[0], pen[1], touching ? 3 : 6, 0, 7); g.moveTo(pen[0] - 10, pen[1]); g.lineTo(pen[0] - 4, pen[1]); g.moveTo(pen[0] + 4, pen[1]); g.lineTo(pen[0] + 10, pen[1]); g.stroke(); };
function sketchTop(g: G, s: DeskState, now: number) {
  const d = s.ds, [, top, low] = THEMES[d.theme], beat = Math.max(0, 1 - (now - struck) / 260), k = 340 / 320;
  const all: Layer[] = [[-1, () => { sky(g, top, low); g.fillStyle = 'rgba(255,255,255,.12)'; for (let i = 0; i <= STEPS; i++) g.fillRect(30 + i * WIDE * k, -30, i % 4 ? 0.7 : 2, 300); }]];
  COLOURS.forEach((colour, c) => all.push([-0.5 + c * 0.45, () => {
    g.save(); g.translate(30, 14); g.scale(k, 1.04);
    for (const stroke of d.strokes) if (stroke.colour === c) {
      line(g, stroke.points.map(([x, y]) => [x + 3, y + 5]), 'rgba(0,0,20,.25)', stroke.thick ? 11 : 6); line(g, stroke.points, colour, stroke.thick ? 11 : 6); line(g, stroke.points, 'rgba(255,255,255,.55)', stroke.thick ? 3 : 1.6);
      const key = at >= 0 ? keysOf(stroke.points)[at] : null;
      if (d.tune && key !== null) { g.fillStyle = '#fff'; g.beginPath(); g.arc((at + 0.5) * WIDE, (1 - key / 15) * PAPER, 6 + beat * 9, 0, 7); g.fill(); }
    }
    g.restore();
  }]));
  if (d.tune && at >= 0) all.push([1, () => { g.fillStyle = 'rgba(255,255,255,.5)'; g.fillRect(30 + (at + 0.5) * WIDE * k - 1.5, -20, 3, 280); }]);
  if (!d.strokes.length) all.push([0.8, () => { type(g, 'draw a line below', 200, 108, 22, 'center'); type(g, d.stylus ? 'and hear it' : 'with a finger, or with the stylus from its slot', 200, 136, 13, 'center'); }]);
  layers(g, s, now, all);
}
function sketchLow(g: G, s: DeskState) {
  const d = s.ds;
  g.fillStyle = '#f7f4ea'; g.fillRect(0, 0, 320, 240);
  g.fillStyle = '#d9d4c4'; for (let i = 1; i < STEPS; i++) g.fillRect(i * WIDE, 0, i % 4 ? 0.6 : 1.4, PAPER); for (let y = 0; y < PAPER; y += PAPER / 3) g.fillRect(0, y, 320, 1);
  if (d.tune && at >= 0) { g.fillStyle = 'rgba(31,151,186,.2)'; g.fillRect(at * WIDE, 0, WIDE, PAPER); }
  for (const { points, colour, thick } of d.strokes) line(g, points, COLOURS[colour], thick ? 7 : 3);
  nib(g, s);
  bar(g, [...COLOURS.map((c, i) => ['', 1, d.colour === i, c] as [string, number, boolean, string]), [d.tune ? 'stop' : 'play', 2, d.tune], ['undo', 1], ['new', 1]]);
}

// ---- 3D photos ----

const W = 480, H = 270, BANDS = [-0.25, 0.25, 0.65, 1];
/** Two photos from slightly different spots become one with depth: what moved further between them lies nearer. */
export function join(left: HTMLCanvasElement, right: HTMLCanvasElement): HTMLCanvasElement[] {
  const grey = (from: HTMLCanvasElement) => { const c = canvas(W, H), g = c.getContext('2d', { willReadFrequently: true })!; cover(g, from, 0, 0, W, H); const { data } = g.getImageData(0, 0, W, H); return Float32Array.from({ length: W * H }, (_, i) => data[i * 4] * 0.3 + data[i * 4 + 1] * 0.59 + data[i * 4 + 2] * 0.11); };
  const a = grey(left), b = grey(right);
  // First how far the desk itself moved, from one side to the other.
  let base = 0, least = 1e18;
  for (let d = -110; d <= 110; d++) { let sum = 0, n = 0; for (let y = 6; y < H; y += 9) for (let x = Math.max(0, d); x < W + Math.min(0, d); x += 5) { sum += Math.min(40, Math.abs(a[y * W + x] - b[y * W + x - d])); n++; } if (sum / n < least) { least = sum / n; base = d; } }
  const sign = base < 0 ? -1 : 1, NEAR = 10, R = 7, cost = Array.from({ length: NEAR + 1 }, () => new Float32Array(W * H));
  // Then, for every spot, how much further than the desk it moved: the best match of a small patch around it.
  const sums = new Float64Array((W + 1) * (H + 1));
  cost.forEach((out, near) => {
    const d = base + sign * near;
    for (let y = 0; y < H; y++) { let row = 0; for (let x = 0; x < W; x++) { const q = x - d; row += q < 0 || q >= W ? 24 : Math.min(48, Math.abs(a[y * W + x] - b[y * W + q])); sums[(y + 1) * (W + 1) + x + 1] = sums[y * (W + 1) + x + 1] + row; } }
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const x0 = Math.max(0, x - R), x1 = Math.min(W, x + R + 1), y0 = Math.max(0, y - R), y1 = Math.min(H, y + R + 1); out[y * W + x] = (sums[y1 * (W + 1) + x1] - sums[y0 * (W + 1) + x1] - sums[y1 * (W + 1) + x0] + sums[y0 * (W + 1) + x0]) / ((x1 - x0) * (y1 - y0)) + near * 0.35; }
  });
  const depth = new Uint8Array(W * H), count = new Uint32Array(NEAR + 1);
  for (let i = 0; i < W * H; i++) { let best = 0; for (let near = 1; near <= NEAR; near++) if (cost[near][i] < cost[best][i]) best = near; depth[i] = best; count[best]++; }
  // Small holes close, and each device that stands out from the desk moves as one piece.
  for (const step of [1, W]) { const was = depth.slice(); for (let i = 6 * W; i < W * (H - 6); i++) for (let n = -6; n <= 6; n++) depth[i] = Math.max(depth[i], was[i + n * step]); }
  const piece = new Uint8Array(W * H), todo = new Int32Array(W * H);
  count.fill(0);
  for (let from = 0; from < W * H; from++) {
    if (piece[from]) continue;
    if (!depth[from]) { count[0]++; continue; }
    const steps = new Uint32Array(NEAR + 1);
    let size = 1, k = 0;
    todo[0] = from; piece[from] = 1;
    while (k < size) { const i = todo[k++], x = i % W; steps[depth[i]]++; for (const o of [x ? i - 1 : -1, x < W - 1 ? i + 1 : -1, i - W, i + W]) if (o >= 0 && o < W * H && !piece[o] && depth[o]) { piece[o] = 1; todo[size++] = o; } }
    let middle = 0;
    for (let sum = 0; middle < NEAR && (sum += steps[middle]) < size / 2;) middle++;
    if (size < 900) middle = 0;
    for (k = 0; k < size; k++) depth[todo[k]] = middle;
    count[middle] += size;
  }
  let far = NEAR, seen = 0;
  while (far > 0 && (seen += count[far]) < W * H * 0.03) far--;
  return BANDS.map((_, band) => {
    const mask = canvas(W, H), m = mask.getContext('2d')!, picture = m.createImageData(W, H);
    // Each layer also holds what lies behind it, so that no gap opens when they shift.
    for (let i = 0; i < W * H; i++) picture.data[i * 4 + 3] = band === 0 || (far > 0 && depth[i] >= Math.max(1, (far * band) / BANDS.length + 0.5)) ? 255 : 0;
    m.putImageData(picture, 0, 0);
    const small = canvas(W / 3, H / 3), out = canvas(W, H), g = out.getContext('2d')!;
    small.getContext('2d')!.drawImage(mask, 0, 0, W / 3, H / 3);
    g.drawImage(small, 0, 0, W, H); g.globalCompositeOperation = 'source-in'; cover(g, left, 0, 0, W, H);
    return out;
  });
}
const joined = new Map<string, HTMLCanvasElement[]>();
/** The layers of two photos, made once. */
function depthOf(one: number, two: number) {
  const name = `${one}.${two}`, a = photos.get(one), b = photos.get(two);
  if (!joined.has(name) && a && b) { if (joined.size > 9) joined.delete(joined.keys().next().value!); joined.set(name, join(a, b)); }
  return joined.get(name);
}
const second = new Map<number, number>();
/** Lets go of a 3D photo that is no longer in the album. */
export const forget = (id: number) => { for (const one of [id, second.get(id)]) if (one) photos.delete(one); joined.delete(`${id}.${second.get(id)}`); second.delete(id); };
export async function stereoShot(apart: number) {
  const one = await eyes.shoot('3ds', false, -apart / 2), two = one && await eyes.shoot('3ds', false, apart / 2);
  if (!one || !two) return null;
  const id = keep(one);
  second.set(id, keep(two));
  return id;
}
const show3d = (g: G, s: DeskState, now: number, all: HTMLCanvasElement[] | undefined, over: Layer[] = []) => layers(g, s, now, [...(all ?? []).map((picture, i): Layer => [BANDS[i], () => cover(g, picture, -24, -14, 448, 268)]), ...over]);
const badge = (g: G, text: string) => { g.fillStyle = 'rgba(8,14,26,.72)'; g.beginPath(); g.roundRect(110, 206, 180, 24, 12); g.fill(); type(g, text, 200, 218.5, 12, 'center'); };
function cameraLow(g: G, s: DeskState, live: HTMLCanvasElement | null) {
  const d = s.ds;
  if (live) cover(g, live, 0, 0, 320, PAPER);
  g.strokeStyle = 'rgba(255,255,255,.75)'; g.lineWidth = 1.5; for (const [x, y, a, b] of [[80, 30, 1, 1], [240, 30, -1, 1], [80, 170, 1, -1], [240, 170, -1, -1]]) { g.beginPath(); g.moveTo(x + a * 18, y); g.lineTo(x, y); g.lineTo(x, y + b * 18); g.stroke(); }
  g.fillStyle = 'rgba(20,26,36,.6)'; g.fillRect(0, 0, 320, 23); g.fillRect(0, 175, 320, 25);
  type(g, d.sd ? `${d.photos.length} of 8` : 'no SD card', 312, 12, 12, 'right'); type(g, d.inner ? 'inner camera: only the room' : `lenses ${8 + d.apart * 8} mm apart`, 8, 12, 12);
  type(g, 'touch the picture to take it', 160, 188, 12, 'center');
  bar(g, [[d.inner ? 'outer' : 'inner', 3, d.inner], ['', 2], ['album', 3]]);
}
function albumLow(g: G, s: DeskState) {
  const d = s.ds;
  g.fillStyle = '#20262f'; g.fillRect(0, 0, 320, 240);
  d.photos.forEach((id, i) => { const picture = photos.get(id), x = 18 + (i % 4) * 73, y = 34 + Math.floor(i / 4) * 66; if (picture) cover(g, picture, x, y, 65, 50); if (i === d.at) { g.strokeStyle = '#fff'; g.lineWidth = 3; g.strokeRect(x - 2, y - 2, 69, 54); } });
  type(g, d.photos.length ? `photo ${d.at + 1} of ${d.photos.length}` : 'no 3D photos yet', 160, d.photos.length ? 16 : 90, 13, 'center');
  bar(g, [['erase', 3], ['', 2], ['camera', 3]]);
}
function stereoTop(g: G, s: DeskState, now: number) {
  const [one, two] = s.ds.pair;
  if (one && two) { show3d(g, s, now, depthOf(one, two)); badge(g, 'one 3D photo from two'); return; }
  const first = one && photos.get(one);
  if (first) { cover(g, first, 0, 0, 400, 240); badge(g, 'step aside, then once more'); } else { layers(g, s, now, [[-1, () => sky(g, '#1f2b3a', '#4f7d8c')], [0.7, () => type(g, 'the first photo is coming', 200, 118, 18, 'center')]]); }
}
function stereoLow(g: G, s: DeskState) {
  const d = s.ds, step = 160 + d.aside * 26;
  g.fillStyle = '#e9ebee'; g.fillRect(0, 0, 320, 240);
  for (const i of [0, 1]) { const x = 14 + i * 150, picture = d.pair[i] && photos.get(d.pair[i]); g.fillStyle = '#c9ced5'; g.fillRect(x, 12, 142, 84); if (picture) cover(g, picture, x, 12, 142, 84); else type(g, i ? 'second' : 'first', x + 71, 54, 13, 'center', '#69727d'); }
  // From above: the Cyber-shot on its rail, and what it looks at.
  g.fillStyle = '#b5bcc6'; g.fillRect(74, 158, 172, 3); for (let i = -3; i <= 3; i++) g.fillRect(159 + i * 26, 153, 2, 13);
  g.fillStyle = 'rgba(31,151,186,.25)'; g.beginPath(); g.moveTo(step, 150); g.lineTo(130, 104); g.lineTo(190, 104); g.fill(); g.fillStyle = '#5c6672'; g.beginPath(); g.roundRect(step - 17, 149, 34, 18, 3); g.fill(); g.fillStyle = '#e9ebee'; g.beginPath(); g.arc(step + 8, 154, 3, 0, 7); g.fill();
  for (const [x, w] of [[22, -1], [298, 1]]) { g.fillStyle = '#2c3340'; g.beginPath(); g.moveTo(x + w * 12, 157); g.lineTo(x - w * 8, 143); g.lineTo(x - w * 8, 171); g.fill(); }
  type(g, d.aside ? `${Math.abs(d.aside) * 7} mm to the ${d.aside < 0 ? 'left' : 'right'}` : 'in the middle', 160, 186, 12, 'center', '#3b4149');
  bar(g, [[d.pair.length === 1 ? 'second photo' : 'photo', 5], ['start over', 3]]);
}

// ---- paper boat: stars and rocks in three lanes, one behind the other ----

const LANES = [-0.55, 0.05, 0.7], ROWS = [138, 160, 188], SIZES = [0.42, 0.56, 0.74];
interface Thing { x: number; lane: number; star: boolean; gone?: number }
let things: Thing[] = [], sailed = 0, due = 0, hopped = -1e9, hops = 0, hurt = -1e9, ship = { x: 1, lane: 1 };
function sail(s: DeskState, now: number) {
  const b = s.ds.boat, dt = Math.min(0.1, (now - sailed) / 1000);
  if (now === sailed) return;
  sailed = now;
  ship.x += (b.x - ship.x) * Math.min(1, dt * 7); ship.lane += (b.lane - ship.lane) * Math.min(1, dt * 7);
  if (b.hops !== hops) { hops = b.hops; hopped = now; }
  if (!b.run) { if (!b.score && b.lives === 3) things = []; return; }
  const fast = 1.5 + Math.min(1.6, b.score * 0.06);
  due -= dt * fast;
  if (due < 0) { due = 1.1; things.push({ x: 8.2, lane: Math.floor(Math.random() * 3), star: Math.random() < 0.62 }); }
  let { score, lives } = b, run: boolean = b.run;
  for (const thing of things) {
    thing.x -= dt * fast;
    if (thing.gone || Math.abs(thing.x - ship.x) > 0.42 || Math.abs(thing.lane - ship.lane) > 0.4) continue;
    if (thing.star) { thing.gone = now; score++; speak(chime, 0.4, 1.2 + (score % 5) * 0.08); }
    else if (now - hopped > 620 && now - hurt > 900) { hurt = now; lives--; sound(clunk, 0.6, 0.8); if (!lives) run = false; }
  }
  things = things.filter((thing) => thing.x > -1.5 && !(thing.gone && now - thing.gone > 300));
  if (score !== b.score || lives !== b.lives) setDs({ boat: { ...get().ds.boat, score, lives, run } });
}
const star = (g: G, x: number, y: number, r: number) => { g.beginPath(); for (let i = 0; i < 10; i++) { const a = (i / 5) * Math.PI - Math.PI / 2, q = i % 2 ? r * 0.45 : r; g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } g.closePath(); g.fill(); };
const rock = (g: G, x: number, y: number, r: number) => { g.fillStyle = '#5c5a66'; g.beginPath(); g.moveTo(x - r, y + r * 0.5); g.lineTo(x - r * 0.6, y - r * 0.6); g.lineTo(x + r * 0.1, y - r); g.lineTo(x + r * 0.8, y - r * 0.3); g.lineTo(x + r, y + r * 0.5); g.fill(); g.fillStyle = '#84818f'; g.beginPath(); g.moveTo(x - r * 0.6, y - r * 0.6); g.lineTo(x + r * 0.1, y - r); g.lineTo(x, y); g.fill(); };
function boatTop(g: G, s: DeskState, now: number) {
  sail(s, now);
  const b = s.ds.boat, t = now / 1000, [, top, low] = THEMES[s.ds.theme], jump = now - hopped < 620 ? Math.sin(((now - hopped) / 620) * Math.PI) : 0, across = (x: number, lane: number) => 200 + (x - 3) * (44 + lane * 12);
  const all: Layer[] = [[-1, () => { sky(g, top, low); g.fillStyle = '#ffe9bd'; g.beginPath(); g.arc(300, 96, 22, 0, 7); g.fill(); }]];
  LANES.forEach((z, lane) => {
    all.push([z - 0.12, () => wave(g, ROWS[lane] - 6, 2 + lane * 1.4, 36 + lane * 9, t * (0.7 + lane * 0.4), ['#6f7fa8', '#46618f', '#27426e'][lane])]);
    all.push([z, () => things.forEach((thing) => {
      if (thing.lane !== lane) return;
      const x = across(thing.x, lane), y = ROWS[lane] - 14 * SIZES[lane] * 2;
      if (thing.star) { g.globalAlpha = thing.gone ? Math.max(0, 1 - (now - thing.gone) / 300) : 1; g.fillStyle = '#ffd35c'; star(g, x, y - (thing.gone ? (now - thing.gone) / 9 : Math.sin(t * 3 + thing.x) * 3), 24 * SIZES[lane]); g.globalAlpha = 1; } else rock(g, x, ROWS[lane], 32 * SIZES[lane]);
    })]);
    if (Math.round(ship.lane) === lane) all.push([LANES[0] + ((LANES[2] - LANES[0]) * ship.lane) / 2 + jump * 0.5, () => { const k = SIZES[0] + ((SIZES[2] - SIZES[0]) * ship.lane) / 2; if (now - hurt > 900 || Math.floor(now / 90) % 2) boat(g, across(ship.x, ship.lane), ROWS[0] + ((ROWS[2] - ROWS[0]) * ship.lane) / 2 - 18 * k - jump * 44 + Math.sin(t * 2) * 2, k, Math.sin(t * 1.6) * 0.07 - jump * 0.2); }]);
  });
  all.push([0.9, () => wave(g, 214, 6, 61, t * 1.9, '#152a4b')], [1, () => {
    g.fillStyle = '#ffd35c'; star(g, 26, 24, 10); type(g, String(b.score), 42, 25, 17); for (let i = 0; i < b.lives; i++) boat(g, 374 - i * 28, 26, 0.2, 0);
    if (!b.run) { type(g, b.lives ? (b.score ? 'paused' : 'paper boat') : `${b.score} stars`, 200, 58, 28, 'center'); type(g, 'A: set sail', 200, 86, 13, 'center'); }
  }]);
  layers(g, s, now, all);
}
function boatLow(g: G, s: DeskState, now: number) {
  if (now - sailed > 60) sail(s, now);
  const b = s.ds.boat;
  g.fillStyle = '#27426e'; g.fillRect(0, 0, 320, 240);
  for (let lane = 0; lane < 3; lane++) { g.fillStyle = ['#6f7fa8', '#46618f', '#35537f'][lane]; g.fillRect(0, lane * 67, 320, 65); if (b.lane === lane) { g.fillStyle = 'rgba(255,255,255,.12)'; g.fillRect(0, lane * 67, 320, 65); } }
  for (const thing of things) if (!thing.gone) { const x = 40 + thing.x * 40, y = thing.lane * 67 + 33; if (thing.star) { g.fillStyle = '#ffd35c'; star(g, x, y, 11); } else rock(g, x, y, 13); }
  g.save(); g.translate(40 + ship.x * 40, ship.lane * 67 + 33); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(20, 0); g.quadraticCurveTo(4, -13, -18, -9); g.lineTo(-18, 9); g.quadraticCurveTo(4, 13, 20, 0); g.fill(); g.fillStyle = '#d9dfe8'; g.beginPath(); g.moveTo(10, 0); g.lineTo(-10, -5); g.lineTo(-10, 5); g.fill(); g.restore();
  bar(g, [[b.run ? 'pause' : b.lives ? 'set sail' : 'once more', 4, b.run], ['hop', 4]]);
}

// ---- the pond, and Flipper's dolphin on its visit ----

const FISH = Array.from({ length: 9 }, (_, i) => ({ x: 40 + i * 34, y: 40 + ((i * 53) % 120), z: ((i * 7) % 9) / 4.5 - 0.9, way: i, color: ['#f0803c', '#f3f1ea', '#ffb03a'][i % 3] }));
const guest = { x: 420, y: 60, tx: 160, ty: 100, leap: -1e9, face: -1 };
let swum = 0, fed = 0, rings: { x: number; y: number; at: number }[] = [], here = false;
on('call', () => { guest.leap = performance.now(); sound(splash, 0.6, 0.9); });
function swim(s: DeskState, now: number) {
  if (now === swum) return;
  const dt = Math.min(0.1, (now - swum) / 1000), p = s.ds.pond, visit = s.pairs.includes('dolphin visit');
  swum = now;
  if (visit && !here) { guest.x = 430; guest.y = 60; guest.leap = now + 500; }
  here = visit;
  if (p.food !== fed) { fed = p.food; rings = [...rings, { x: p.x, y: p.y, at: now }].slice(-6); guest.tx = p.x; guest.ty = p.y; guest.leap = Math.abs(guest.x - p.x) < 60 ? now : guest.leap; }
  const near = rings.at(-1), hungry = near && now - near.at < 5000;
  FISH.forEach((f, i) => {
    const want = hungry ? Math.atan2(near.y + Math.sin(i * 2) * 16 - f.y, near.x + Math.cos(i * 2) * 20 - f.x) : f.way + Math.sin(now / 1700 + i * 2) * 0.9 * dt * 8;
    f.way += Math.atan2(Math.sin(want - f.way), Math.cos(want - f.way)) * Math.min(1, dt * 3);
    const fast = hungry ? 58 : 22;
    f.x = (f.x + Math.cos(f.way) * fast * dt + 340) % 340; f.y = Math.max(14, Math.min(PAPER - 14, f.y + Math.sin(f.way) * fast * 0.6 * dt)); if (f.y <= 14 || f.y >= PAPER - 14) f.way = -f.way;
  });
  if (Math.hypot(guest.tx - guest.x, guest.ty - guest.y) < 14) { guest.tx = 50 + Math.random() * 220; guest.ty = 40 + Math.random() * 120; if (Math.random() < 0.4) guest.leap = now; }
  const by = Math.min(1, dt * 1.1);
  if (Math.abs(guest.tx - guest.x) > 4) guest.face = Math.sign(guest.tx - guest.x);
  guest.x += (guest.tx - guest.x) * by; guest.y += (guest.ty - guest.y) * by;
}
/** My own dolphin from the side, about 130 wide. */
function dolphin(g: G, x: number, y: number, size: number, lean: number, face: number, t: number) {
  const tail = Math.sin(t * 5) * 7;
  g.save(); g.translate(x, y); g.scale(size * face, size); g.rotate(lean);
  g.fillStyle = '#5d86ad'; g.beginPath(); g.moveTo(66, 2); g.quadraticCurveTo(46, -4, 40, -13); g.quadraticCurveTo(14, -30, -20, -14); g.quadraticCurveTo(-42, -4, -58, tail * 0.6); g.lineTo(-76, tail - 13); g.quadraticCurveTo(-72, tail, -78, tail + 13); g.lineTo(-56, tail * 0.6 + 6); g.quadraticCurveTo(-30, 14, 4, 15); g.quadraticCurveTo(38, 15, 48, 7); g.closePath(); g.fill();
  g.beginPath(); g.moveTo(-2, -23); g.quadraticCurveTo(-12, -40, -26, -40); g.quadraticCurveTo(-18, -28, -20, -14); g.fill();
  g.fillStyle = '#dfe9f0'; g.beginPath(); g.moveTo(62, 4); g.quadraticCurveTo(34, 6, 18, 2); g.quadraticCurveTo(-8, 6, -34, 8); g.quadraticCurveTo(-14, 14, 4, 15); g.quadraticCurveTo(38, 15, 48, 7); g.fill();
  g.fillStyle = '#4a7096'; g.beginPath(); g.moveTo(16, 6); g.quadraticCurveTo(6, 26, -10, 28); g.quadraticCurveTo(-4, 16, 0, 7); g.fill();
  g.fillStyle = '#14202c'; g.beginPath(); g.arc(37, -4, 2.4, 0, 7); g.fill(); g.strokeStyle = '#3c5c7b'; g.lineWidth = 1.4; g.beginPath(); g.moveTo(63, 3); g.quadraticCurveTo(50, 5, 44, 1); g.stroke();
  g.restore();
}
const fish = (g: G, x: number, y: number, size: number, way: number, color: string, t: number) => { g.save(); g.translate(x, y); g.rotate(way); g.scale(size, size); g.fillStyle = color; g.beginPath(); g.ellipse(0, 0, 11, 4.6, 0, 0, 7); g.fill(); g.beginPath(); g.moveTo(-9, 0); g.lineTo(-18, -5 + Math.sin(t * 9) * 2); g.lineTo(-18, 5 + Math.sin(t * 9) * 2); g.fill(); g.restore(); };
function pondTop(g: G, s: DeskState, now: number) {
  swim(s, now);
  const t = now / 1000, { night } = s.ds.pond, leap = Math.max(0, Math.min(1, (now - guest.leap) / 1100)), high = Math.sin(leap * Math.PI), X = (x: number) => x * 1.2 + 6, all: Layer[] = [
    [-1, () => { sky(g, night ? '#081426' : '#7fc6cf', night ? '#12365a' : '#1f7f94'); g.fillStyle = night ? 'rgba(190,215,255,.07)' : 'rgba(255,255,255,.13)'; for (let i = 0; i < 5; i++) { g.beginPath(); g.moveTo(40 + i * 80, -40); g.lineTo(80 + i * 80, -40); g.lineTo(20 + i * 86 + Math.sin(t * 0.4 + i) * 16, 290); g.lineTo(-40 + i * 86, 290); g.fill(); } }],
    [-0.7, () => { g.fillStyle = night ? '#0d2a48' : '#2c8a97'; g.beginPath(); g.moveTo(-50, 290); g.lineTo(-50, 176); for (let x = -50; x <= 450; x += 20) g.lineTo(x, 186 + Math.sin(x / 37) * 12); g.lineTo(450, 290); g.fill(); }],
  ];
  const weeds = (z: number, y: number, color: string, n: number): Layer => [z, () => { g.strokeStyle = color; g.lineCap = 'round'; for (let i = 0; i < n; i++) { const x = ((i * 97 + n * 31) % 440) - 20, sway = Math.sin(t + i) * 9; g.lineWidth = 5 + z * 2; g.beginPath(); g.moveTo(x, 270); g.quadraticCurveTo(x + sway * 0.3, y + 40, x + sway, y + (i % 3) * 14); g.stroke(); } }];
  all.push(weeds(-0.4, 150, night ? '#164a4c' : '#2f9a78', 7));
  FISH.forEach((f) => all.push([f.z, () => fish(g, X(f.x), f.y + 20, 1.15 + f.z * 0.45, f.way, night ? '#8fa7c4' : f.color, t + f.z * 7)]));
  if (here) all.push([-0.2 + high * 1.2, () => { dolphin(g, X(guest.x), guest.y + 30 - high * 60, 0.8 + high * 0.5, -0.5 * Math.cos(leap * Math.PI) * Math.sign(high), guest.face, t); }]);
  all.push(weeds(0.75, 196, night ? '#0a2c33' : '#1c6f5b', 5), [1, () => { for (let i = 0; i < 12; i++) { const y = 250 - ((t * (18 + (i % 4) * 7) + i * 41) % 290); g.strokeStyle = 'rgba(255,255,255,.5)'; g.lineWidth = 1.2; g.beginPath(); g.arc((i * 71) % 400, y, 2 + (i % 3) * 1.5, 0, 7); g.stroke(); } }]);
  if (here) all.push([1, () => badge(g, 'fin is visiting')]);
  layers(g, s, now, all.sort((a, b) => a[0] - b[0]));
}
function pondLow(g: G, s: DeskState, now: number) {
  if (now - swum > 60) swim(s, now);
  const t = now / 1000, { night, x, y } = s.ds.pond;
  g.fillStyle = night ? '#12365a' : '#2f9aa8'; g.fillRect(0, 0, 320, PAPER);
  g.strokeStyle = 'rgba(255,255,255,.12)'; g.lineWidth = 2; for (let i = 0; i < 7; i++) { g.beginPath(); for (let k = 0; k <= 320; k += 16) g.lineTo(k, 16 + i * 29 + Math.sin(k / 30 + t + i) * 4); g.stroke(); }
  FISH.forEach((f) => fish(g, f.x, f.y, 0.8 + f.z * 0.2, f.way, night ? '#8fa7c4' : f.color, t + f.z * 7));
  if (here) { g.fillStyle = 'rgba(10,40,60,.35)'; g.beginPath(); g.ellipse(guest.x, guest.y + 9, 34, 9, 0, 0, 7); g.fill(); dolphin(g, guest.x, guest.y, 0.5, 0, guest.face, t); }
  rings = rings.filter((ring) => now - ring.at < 5000);
  for (const ring of rings) { const age = (now - ring.at) / 1000; g.strokeStyle = '#fff'; g.lineWidth = 1.5; for (let i = 0; i < 3; i++) { const r = age * 40 - i * 12; if (r > 0 && r < 70) { g.globalAlpha = 1 - r / 70; g.beginPath(); g.ellipse(ring.x, ring.y, r, r * 0.8, 0, 0, 7); g.stroke(); } } g.globalAlpha = 1; g.fillStyle = '#f3d9a0'; for (let i = 0; i < 5; i++) if (age < 1 + i) g.fillRect(ring.x + Math.cos(i * 2.4) * 9, ring.y + Math.sin(i * 2.4) * 7, 3, 3); }
  g.strokeStyle = 'rgba(255,255,255,.8)'; g.lineWidth = 1.5; g.beginPath(); g.arc(x, y, 9, 0, 7); g.stroke();
  bar(g, [['food', 4], [night ? 'day' : 'night', 4, night]]);
}

// ---- with the sampler: a piano roll, and every sound in depth ----

const kicked = new Map<number, number>();
on('beat', ({ hits }) => { const now = performance.now(); hits.forEach((slot) => kicked.set(slot, now)); });
const HUES = (slot: number) => `hsl(${(slot * 47 + 12) % 360} 68% 62%)`;
function rollTop(g: G, s: DeskState, now: number) {
  const rows = s.patterns[s.pattern], step = s.beat.step, all: Layer[] = [[-1, () => { sky(g, '#191a35', '#3d2f5e'); }]];
  // The sampler's sixteen sounds stand one behind the other, the first one in front.
  for (let slot = 15; slot >= 0; slot--) all.push([1 - (slot / 15) * 1.9, () => {
    const k = 1 - (slot / 15) * 0.42, y = 214 - slot * 11.4, hit = Math.max(0, 1 - (now - (kicked.get(slot) ?? -1e9)) / 280), chosen = slot === s.slot, w = 21 * k;
    g.fillStyle = chosen ? 'rgba(255,255,255,.2)' : 'rgba(255,255,255,.05)'; g.fillRect(200 - 8 * w - 6, y - 3 * k, 16 * w + 12, 9 * k);
    rows[slot].forEach((note, i) => { if (note === null) return; const lit = s.playing && i === step ? hit : 0, tall = (5 + note * 1.7) * k * (1 + lit * 0.9); g.fillStyle = 'rgba(0,0,0,.3)'; g.fillRect(200 + (i - 8) * w + 3, y - tall + 6, w - 3, tall); g.fillStyle = lit > 0.4 ? '#fff' : HUES(slot); g.fillRect(200 + (i - 8) * w + 1, y - tall + 3, w - 3, tall); });
  }]);
  if (s.playing && step >= 0) all.push([0.9, () => { g.fillStyle = 'rgba(255,255,255,.28)'; g.fillRect(200 + (step - 8) * 21, 4, 2, 222); }]);
  all.push([1, () => type(g, `sound ${s.slot + 1}   pattern ${s.pattern + 1}   ${s.bpm} bpm`, 200, 16, 13, 'center')]);
  layers(g, s, now, all);
}
function rollLow(g: G, s: DeskState) {
  const row = s.patterns[s.pattern][s.slot], [step, key] = s.ds.cell, { x, y, w, h } = ROLL;
  g.fillStyle = '#e9ebee'; g.fillRect(0, 0, 320, 240);
  for (let k = 0; k < 16; k++) { const top = y + (15 - k) * h; g.fillStyle = k % 5 === 0 ? '#c9d3de' : k % 2 ? '#f6f7f9' : '#e2e6eb'; g.fillRect(x, top, w * 16, h - 0.6); g.fillStyle = k % 5 === 0 ? '#2c3340' : '#fff'; g.fillRect(3, top, x - 6, h - 1); }
  for (let i = 0; i <= 16; i++) { g.fillStyle = i % 4 ? '#c3cad3' : '#7a8592'; g.fillRect(x + i * w - 0.4, y, i % 4 ? 0.7 : 1.4, h * 16); }
  if (s.playing && s.beat.step >= 0) { g.fillStyle = 'rgba(31,151,186,.25)'; g.fillRect(x + s.beat.step * w, y, w, h * 16); }
  row.forEach((note, i) => { if (note !== null) { g.fillStyle = HUES(s.slot); g.beginPath(); g.roundRect(x + i * w + 1, y + (15 - note) * h + 0.5, w - 2, h - 1.6, 3); g.fill(); g.strokeStyle = 'rgba(0,0,0,.45)'; g.lineWidth = 1; g.stroke(); } });
  g.strokeStyle = '#d9402e'; g.lineWidth = 2; g.strokeRect(x + step * w, y + (15 - key) * h, w, h);
  bar(g, [['-', 1], [s.tabBroken ? `${s.slot + 1}: locked` : `sound ${s.slot + 1}`, 2, false, '#2c3340'], ['+', 1], [s.playing ? 'stop' : 'play', 2, s.playing], ['erase', 2]]);
}

// ---- with the PSP: its race, seen from above ----

const LAP = 2600, ROADS = ['#3a3947', '#5a5560', '#6c7682'], LANDS = ['#2b2943', '#d8b878', '#dfe8f0'];
const lap = (g: G, track: number, k = 1) => { g.beginPath(); for (let i = 0; i <= 90; i++) g.lineTo(...(loop(track, i / 90) as [number, number])); g.closePath(); g.lineJoin = 'round'; g.strokeStyle = 'rgba(0,0,0,.25)'; g.lineWidth = 30 * k; g.stroke(); g.strokeStyle = '#f4efe4'; g.lineWidth = 27 * k; g.stroke(); g.strokeStyle = ROADS[track]; g.lineWidth = 23 * k; g.stroke(); };
const hurdle = (g: G, x: number, y: number, kind: string, size: number) => { if (kind === 'ramp') { g.fillStyle = '#ffb03a'; g.beginPath(); g.moveTo(x - size, y + size * 0.7); g.lineTo(x + size, y + size * 0.7); g.lineTo(x, y - size); g.fill(); } else { g.fillStyle = '#a9713c'; g.fillRect(x - size * 0.8, y - size * 0.8, size * 1.6, size * 1.6); g.strokeStyle = '#5f3c1c'; g.lineWidth = 1.2; g.strokeRect(x - size * 0.8, y - size * 0.8, size * 1.6, size * 1.6); } };
function mapTop(g: G, s: DeskState, now: number) {
  race.tick(s, now, down);
  const { track } = s.psp, cars = race.field(), own = race.standing(), all: Layer[] = [[-1, () => { g.fillStyle = LANDS[track]; g.fillRect(-50, -40, 500, 330); g.fillStyle = 'rgba(255,255,255,.09)'; for (let i = 0; i < 40; i++) g.fillRect(((i * 137) % 480) - 40, ((i * 71) % 300) - 30, 16, 10); }]];
  const at = (paint: () => void) => () => { g.save(); g.translate(14, 6); g.scale(1.16, 1.12); paint(); g.restore(); };
  all.push([-0.45, at(() => lap(g, track))]);
  all.push([0.05, at(() => s.ds.hurdles.forEach((h) => { const [x, y] = loop(track, h.z / LAP, h.x); hurdle(g, x, y, h.kind, 6); }))]);
  all.push([0.35, at(() => cars.slice(1).forEach((c) => { const [x, y] = loop(track, c.at, c.x); g.fillStyle = 'rgba(0,0,0,.3)'; g.beginPath(); g.arc(x + 2, y + 3, 5, 0, 7); g.fill(); g.fillStyle = c.color; g.beginPath(); g.arc(x, y, 5, 0, 7); g.fill(); }))]);
  // The visitor's own car floats highest, and higher still over a ramp.
  all.push([0.7 + own.air * 0.3, at(() => { const [x, y] = loop(track, cars[0].at, cars[0].x), up = Math.sin(Math.PI * own.air) * 9; g.fillStyle = 'rgba(0,0,0,.35)'; g.beginPath(); g.arc(x + 3, y + 4 + up, 7, 0, 7); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(x, y - up, 8, 0, 7); g.fill(); g.fillStyle = '#e8413a'; g.beginPath(); g.arc(x, y - up, 5.5, 0, 7); g.fill(); })]);
  all.push([1, () => { type(g, s.psp.drive ? `lap ${own.lap} of 3` : 'live from the PSP', 200, 112, 17, 'center', track ? '#22303c' : '#fff'); type(g, `${Math.round(own.speed * 180)} km/h`, 200, 134, 13, 'center', track ? '#22303c' : '#fff'); }]);
  layers(g, s, now, all);
}
function mapLow(g: G, s: DeskState, now: number) {
  race.tick(s, now, down);
  const { track } = s.psp, d = s.ds, [x, y] = loop(track, d.spot[0] / LAP, d.spot[1]);
  g.fillStyle = LANDS[track]; g.fillRect(0, 0, 320, 240); lap(g, track);
  d.hurdles.forEach((h) => { const [a, b] = loop(track, h.z / LAP, h.x); hurdle(g, a, b, h.kind, 6.5); });
  race.field().reverse().forEach((c, i, all) => { const [a, b] = loop(track, c.at, c.x), own = i === all.length - 1; g.fillStyle = own ? '#fff' : c.color; g.beginPath(); g.arc(a, b, own ? 7 : 4.5, 0, 7); g.fill(); if (own) { g.fillStyle = '#e8413a'; g.beginPath(); g.arc(a, b, 4.6, 0, 7); g.fill(); } });
  g.strokeStyle = '#1f97ba'; g.lineWidth = 2; g.beginPath(); g.arc(x, y, 11, 0, 7); g.stroke();
  type(g, d.hurdles.length ? `${d.hurdles.length} on the track` : 'draw on the track', 160, 100, 12.5, 'center', track ? '#22303c' : '#fff');
  bar(g, [[d.tool === 'none' ? 'eraser' : d.tool, 3, true], ['clear', 2], [s.psp.drive && !s.psp.paused ? 'pause' : 'race', 3, s.psp.drive]]);
}

// ---- with the camcorder: its fisheye, bent by the 3D slider ----

/** The picture in rings around the bulge. The nearer the middle, the larger and the nearer. */
function bend(g: G, s: DeskState, now: number, w: number, h: number) {
  const picture = fisheye(), k = s.ds.depth, x = s.ds.bulge[0] * w, y = s.ds.bulge[1] * h, reach = Math.hypot(w, h) * 0.56, lean = gaze.x + (gaze.still ? 0 : Math.sin(now / 1300) * 0.3), n = k ? 26 : 1;
  if (!picture) { type(g, 'waiting for the camcorder', w / 2, h / 2, 13, 'center'); return; }
  for (let i = 0; i < n; i++) {
    const far = 1 - i / n, big = 1 + k * 1.7 * (1 - far) ** 2, shift = lean * k * (1 - far) * 16;
    g.save();
    if (i) { g.beginPath(); g.arc(x + shift, y, reach * far, 0, 7); g.clip(); }
    g.translate(x + shift, y); g.scale(big, big); g.translate(-x, -y); cover(g, picture, 0, 0, w, h); g.restore();
  }
  if (k) { const shine = g.createRadialGradient(x, y, reach * 0.1, x, y, reach); shine.addColorStop(0, `rgba(255,255,255,${0.12 * k})`); shine.addColorStop(0.55, 'rgba(0,0,0,0)'); shine.addColorStop(1, `rgba(0,0,0,${0.55 * k})`); g.fillStyle = shine; g.fillRect(0, 0, w, h); }
}
function eyeLow(g: G, s: DeskState, now: number) {
  const { recording, light } = s.camcorder;
  g.save(); g.beginPath(); g.rect(0, 0, 320, PAPER); g.clip(); bend(g, { ...s, ds: { ...s.ds, depth: 0 } }, now, 320, PAPER); g.restore();
  g.strokeStyle = '#fff'; g.lineWidth = 1.5; for (const r of [14, 30, 52]) { g.globalAlpha = 1 - r / 70; g.beginPath(); g.arc(s.ds.bulge[0] * 320, s.ds.bulge[1] * PAPER, r * (0.5 + s.ds.depth * 0.7), 0, 7); g.stroke(); } g.globalAlpha = 1;
  if (recording) { g.fillStyle = '#ff3b2a'; g.beginPath(); g.arc(16, 16, 6, 0, 7); g.fill(); type(g, 'filming', 28, 17, 12); }
  bar(g, [[recording ? 'stop' : 'film', 3, recording], ['light', 2, light], ['middle', 3]]);
}

// ---- with the Switch: the hero of kite hill walks on over here ----

function heroTop(g: G, s: DeskState, now: number) {
  blow(s, now);
  kite.draw(g, 400, true, s.lite.far); report(g, s, 400, 240);
  if (!s.lite.over && !s.lite.end) type(g, 'the hero is still on the Switch', 200, 222, 13, 'center');
}
function heroLow(g: G, s: DeskState) {
  g.fillStyle = '#223042'; g.fillRect(0, 0, 320, 240); kite.map(g, 14, 40, 292, 110);
  type(g, s.lite.over ? 'over here' : 'on the Switch', 160, 20, 13, 'center'); type(g, 'the white line: from one screen to the other', 160, 174, 11.5, 'center', '#c5ccd4');
  bar(g, [['left', 2, down_.has('left')], ['right', 2, down_.has('right')], ['', 1], ['jump', 3, down_.has('a')]]);
}

// ---- which page ----

function settings(g: G, s: DeskState) {
  const d = s.ds, side = [THEMES[d.theme][0], d.keys ? 'on' : 'off', String(d.bright + 1), d.large ? 'large' : 'normal'];
  g.fillStyle = '#e9ebee'; g.fillRect(0, 0, 320, 240);
  SETTINGS.forEach((name, i) => { const y = 14 + i * 46, lit = d.row % 4 === i; g.fillStyle = lit ? '#1f97ba' : '#fff'; g.beginPath(); g.roundRect(10, y, 300, 42, 8); g.fill(); type(g, name, 24, y + 22, 14, 'left', lit ? '#fff' : '#3b4149'); type(g, side[i], 296, y + 22, 13, 'right', lit ? '#fff' : '#69727d'); });
  type(g, 'B: back', 160, 222, 12, 'center', '#3b4149');
}
export function top(g: G, s: DeskState, now: number) {
  switch (s.ds.page) {
    case 'sketch': sketchTop(g, s, now); return;
    case 'camera': case 'album': {
      const { photos: all, at: n } = s.ds, id = all[n], two = id && second.get(id), found = id && two ? depthOf(id, two) : undefined;
      if (found) { show3d(g, s, now, found); if (s.ds.page === 'album') badge(g, s.ds.depth ? 'move the 3D slider' : '2D'); }
      else layers(g, s, now, [[-1, () => sky(g, '#1f2b3a', '#4f7d8c')], [-0.2, () => { g.strokeStyle = 'rgba(255,255,255,.5)'; g.lineWidth = 3; g.strokeRect(110, 60, 180, 112); }], [0.8, () => type(g, s.ds.sd ? 'no 3D photo yet' : 'no SD card', 200, 116, 18, 'center')]]);
      return;
    }
    case 'boat': boatTop(g, s, now); return;
    case 'pond': pondTop(g, s, now); return;
    case 'roll': rollTop(g, s, now); return;
    case 'map': mapTop(g, s, now); return;
    case 'eye': bend(g, s, now, 400, 240); badge(g, s.ds.depth ? 'the 3D slider bends it' : 'flat'); return;
    case 'stereo': stereoTop(g, s, now); return;
    case 'hero': heroTop(g, s, now); return;
    default: { const [, high, low] = THEMES[s.ds.theme]; layers(g, s, now, [[-1, () => sky(g, high, low)], [-0.4, () => wave(g, 150, 10, 50, 0, '#6f7fa8')], [0.2, () => wave(g, 184, 12, 62, 2, '#27426e')], [0.9, () => type(g, 'settings', 200, 92, 26, 'center')]]); }
  }
}
export function low(g: G, s: DeskState, now: number, live: HTMLCanvasElement | null) {
  switch (s.ds.page) {
    case 'sketch': sketchLow(g, s); return;
    case 'camera': cameraLow(g, s, live); return;
    case 'album': albumLow(g, s); return;
    case 'boat': boatLow(g, s, now); return;
    case 'pond': pondLow(g, s, now); return;
    case 'roll': rollLow(g, s); return;
    case 'map': mapLow(g, s, now); return;
    case 'eye': eyeLow(g, s, now); return;
    case 'stereo': stereoLow(g, s); return;
    case 'hero': heroLow(g, s); return;
    default: settings(g, s);
  }
}
