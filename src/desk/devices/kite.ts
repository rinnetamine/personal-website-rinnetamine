/** Kite hill, the platform game of the Switch Lite. Levels, heroes and items can come from outside, and the 3DS can show a part of it. */
import { deviceSound } from '../audio';
import { photos } from '../film';
import { get, setLite, type ItemKind } from '../store';
import { beep, chime, clunk, deny, leaf, pin, plugClick, splash, springSnap, whirr } from '../sounds';
import { CAST, down } from './switch';

type G = CanvasRenderingContext2D;
/** Dots in a tile, and how high the picture is. */
export const TILE = 16, HIGH = 240;
type Foe = { kind: 'beetle' | 'moth'; x: number; y: number; from: number; to: number; way: number; gone: number };
/** A level. Heights and places are in tiles: heights from the bottom up, where 0 is a gap. */
export interface Level {
  name: string; ground: number[];
  /** Boards to stand on, that can be jumped through from below, and clouds, which also drift with the wind. */
  boards: [x: number, y: number, wide: number][]; clouds: [x: number, y: number, wide: number][];
  feathers: [x: number, y: number][]; beetles: [x: number, from: number, to: number][]; moths: [x: number, y: number][];
  thorns: [x: number, wide: number][]; springs: number[];
  sky: number;
  /** A picture that the ground was traced from. It is as wide as the level. */
  picture?: HTMLCanvasElement;
}

/** The ground as runs of "length x height". */
const land = (runs: string) => runs.split(' ').flatMap((run) => { const [wide, high] = run.split('x').map(Number); return Array<number>(wide).fill(high); });
const row = (x: number, y: number, n: number, step = 2): [number, number][] => Array.from({ length: n }, (_, i) => [x + i * step, y]);
const arch = (x: number, y: number): [number, number][] => [[x, y], [x + 1.5, y + 1], [x + 3, y + 1.4], [x + 4.5, y + 1], [x + 6, y]];
export const LEVELS: Level[] = [
  {
    name: 'first breeze', sky: 0, ground: land('18x3 3x0 13x3 8x4 7x5 3x0 14x4 6x6 8x3 4x0 12x3 5x5 14x3'),
    boards: [[25, 6, 4], [62, 8, 4]], clouds: [[45, 8, 3]], feathers: [...row(6, 4.6, 4), ...arch(16.5, 5.6), [26, 7.4], [28, 7.4], ...row(36, 5.6, 4), ...arch(47, 7.4), [46, 9.6], ...row(62, 9.4, 2), ...arch(81.5, 5.6), ...row(100, 6.6, 2)],
    beetles: [[31, 27, 33], [58, 53, 64], [94, 91, 97]], moths: [], thorns: [], springs: [75],
  },
  {
    name: 'moth lane', sky: 1, ground: land('16x3 6x5 3x0 9x5 4x0 10x3 7x4 7x7 3x0 12x6 9x3 4x0 11x4 6x6 14x3'),
    boards: [[41, 6, 4], [86, 6, 3]], clouds: [[21, 9, 3], [66, 11, 4]], feathers: [...row(8, 4.6, 3), ...arch(20.5, 7.6), [22, 10.6], [35, 8], [36.5, 8.4], [38, 8], ...row(42, 7.4, 2), ...row(58, 8.6, 3), [67, 12.6], [69, 12.6], ...arch(85, 6.4), ...row(103, 7.6, 3)],
    beetles: [[46, 39, 47], [77, 70, 78]], moths: [[29, 7.4], [52, 7.2], [82, 6.8], [96, 7.4]], thorns: [[12, 1]], springs: [54],
  },
  {
    name: 'thorn steps', sky: 2, ground: land('14x3 5x5 5x7 5x9 10x5 3x0 8x5 4x3 9x6 4x0 10x6 4x9 12x4 3x0 6x4 5x6 13x3'),
    boards: [[31, 8, 5], [70, 9, 3]], clouds: [[38, 9, 3], [92, 8, 3]], feathers: [[16, 6.6], [21, 8.6], [26, 10.6], ...row(32, 9.4, 3), ...arch(37, 7.6), ...row(55, 7.6, 3), ...arch(61, 8.4), [79, 10.6], [81, 10.6], ...arch(93, 6.6), ...row(106, 7.6, 2)],
    beetles: [[45, 42, 48], [90, 84, 93]], moths: [[60, 9.4], [86, 7.6]], thorns: [[9, 1], [34, 1], [56, 2], [74, 1], [101, 1], [115, 1]], springs: [51],
  },
  {
    name: 'cloud harbour', sky: 3, ground: land('13x3 4x0 5x4 4x0 5x5 4x0 8x5 12x3 4x0 4x5 3x0 4x7 4x0 14x6 5x8 4x0 9x5 14x3'),
    boards: [[41, 6, 4], [47, 9, 4]], clouds: [[12, 7, 3], [28, 9, 3], [59, 8, 3], [70, 11, 4], [92, 11, 4]], feathers: [...arch(12, 5.4), [13, 8.6], ...arch(20.5, 7), [29, 10.6], ...arch(30, 8.2), ...row(42, 7.4, 2), ...row(48, 10.4, 2), [60, 9.6], [66, 9], [71, 12.6], [73, 12.6], ...row(80, 7.6, 4), [93, 12.6], [95, 12.6], ...row(103, 6.6, 2)],
    beetles: [[50, 46, 52], [82, 76, 86]], moths: [[33, 8], [64, 8.4], [98, 8.4]], thorns: [[45, 1], [88, 1]], springs: [39],
  },
  {
    name: 'the mill', sky: 4, ground: land('12x3 5x6 3x0 5x7 3x4 10x4 4x0 6x6 6x8 4x0 6x8 10x5 3x0 5x7 5x10 4x0 6x9 12x4 4x0 7x6 15x3'),
    boards: [[30, 7, 4], [62, 8, 4], [103, 7, 3]], clouds: [[17, 10, 3], [37, 9, 3], [75, 12, 4], [98, 9, 4]], feathers: [[14, 7.6], ...arch(15.5, 8.6), [18, 11.6], ...row(31, 8.4, 2), ...arch(36, 7.4), ...arch(52, 10.4), ...row(63, 9.4, 2), [79, 11.6], [81, 11.6], ...arch(82, 12), ...arch(100, 8), ...row(112, 7.6, 3)],
    beetles: [[34, 28, 36], [66, 60, 69], [100, 93, 102]], moths: [[24, 9.8], [46, 9], [72, 11.6], [89, 11.4], [110, 8.8]], thorns: [[8, 1], [33, 1], [66, 1], [95, 2], [118, 1]], springs: [27, 92],
  },
];

/** What a jump can do at the least, in tiles. A level from outside is changed until nothing asks for more. */
const STEP = 3, LEAP = 3;
/** Makes a way through any row of heights: steps where it is too steep, and solid ground where a gap is too wide. */
export function tame(heights: number[]): number[] {
  const out = heights.map((h) => Math.max(0, Math.min(24, Math.round(h)))), n = out.length, near = Math.max(2, out[4]), far = Math.max(2, out[n - 8]);
  out.fill(near, 0, 5); out.fill(far, n - 8);
  // A gap stays only between two level stretches, where there is room to run up and to land.
  for (let i = 5; i < n - 8; i++) if (!out[i]) { const from = i; while (!out[i]) i++; if (i - from > LEAP || out.slice(from - 4, from).concat(out.slice(i, i + 4)).some((h) => h !== out[i])) out.fill(Math.max(2, Math.min(out[from - 1], out[i])), from, i); }
  // From right to left: whatever lies before a ledge is raised until the ledge can be reached, two tiles deep, so that there is room to stand.
  for (let i = n - 2; i >= 0; i--) {
    if (!out[i]) continue;
    let after = i + 1; while (!out[after]) after++;
    out[i] = Math.max(out[i], after > i + 1 ? out[after] : Math.max(out[i + 1], out[i + 2] ?? 0) - STEP);
  }
  return out;
}

// ---- what comes from the two cameras ----

const canvas = (width: number, height: number) => Object.assign(document.createElement('canvas'), { width, height });
/** Which dots of a small copy of a picture differ from the bare desk. */
function things(picture: HTMLCanvasElement, w: number, h: number) {
  const small = canvas(w, h), g = small.getContext('2d', { willReadFrequently: true })!;
  g.drawImage(picture, 0, 0, w, h);
  const { data } = g.getImageData(0, 0, w, h), mean = (i: number) => data[i * 4] + data[i * 4 + 1] + data[i * 4 + 2];
  // The desk is the colour that most of the brighter dots share.
  const count = new Map<number, number>(), key = (i: number) => { const sum = Math.max(1, mean(i)); return Math.round((data[i * 4] / sum) * 40) * 100 + Math.round((data[i * 4 + 2] / sum) * 40); };
  for (let i = 0; i < w * h; i++) if (mean(i) > 240) count.set(key(i), (count.get(key(i)) ?? 0) + 1);
  const desk = [...count].sort((a, b) => b[1] - a[1])[0]?.[0] ?? 1313, red = Math.floor(desk / 100) / 40, blue = (desk % 100) / 40;
  const lights = Array.from({ length: w * h }, (_, i) => mean(i)).sort((a, b) => a - b), usual = lights[Math.floor(lights.length * 0.6)];
  return Uint8Array.from({ length: w * h }, (_, i) => { const sum = Math.max(1, mean(i)); return Math.abs(data[i * 4] / sum - red) + Math.abs(data[i * 4 + 2] / sum - blue) > 0.07 || sum < usual * 0.42 ? 1 : 0; });
}
/** The black rim of the fisheye is no part of the desk, so it gets the colour of the desk beside it. */
function rimless(picture: HTMLCanvasElement) {
  const { width: w, height: h } = picture, out = canvas(w, h), g = out.getContext('2d')!;
  g.drawImage(picture, 0, 0);
  const [red, green, blue] = g.getImageData(Math.round(w * 0.24), Math.round(h / 2), 1, 1).data;
  g.fillStyle = `rgb(${red},${green},${blue})`; g.fillRect(0, 0, w, h);
  g.beginPath(); g.arc(w / 2, h / 2, w * 0.28, 0, 7); g.clip(); g.drawImage(picture, 0, 0);
  return out;
}
/** A still becomes a level: the upper edge of whatever stands out from the desk is the ground. */
export function trace(picture: HTMLCanvasElement): Level {
  const w = 60, h = 34, seen = things(picture, w * 2, h * 2), top = Array.from({ length: w }, (_, x) => {
    for (let y = 2; y < h * 2 - 4; y++) { let n = 0; for (let k = 0; k < 6; k++) n += seen[(y + (k >> 1)) * w * 2 + x * 2 + (k & 1)]; if (n >= 5) return Math.max(2, h - Math.round(y / 2)); }
    return 0;
  });
  const calm = top.map((_, i) => [...top.slice(Math.max(0, i - 2), i + 3)].sort((a, b) => a - b)[2] ?? top[i]), ground = tame(calm.map((y) => Math.min(24, y || 2)));
  // Where the desk is bare for long enough, there is a gap to jump over.
  for (let i = 12; i < w - 12; i++) if (ground.slice(i - 3, i + 6).every((y) => y === ground[i])) { ground.fill(0, i, i + 2); i += 14; }
  const spots = ground.flatMap((y, x) => (y && x > 5 && x < w - 8 && x % 3 === 0 ? [[x, y + 1.6] as [number, number]] : []));
  const flat = ground.findIndex((y, x) => x > 18 && y > 0 && ground.slice(x, x + 7).every((other) => other === y));
  return { name: 'your film', sky: 0, ground, boards: [], clouds: [], feathers: spots, beetles: flat > 0 ? [[flat + 4, flat + 1, flat + 6]] : [], moths: [], thorns: [], springs: [], picture };
}
/** Cuts the thing out of a photo that lies nearest to its middle. */
export function cutOut(picture: HTMLCanvasElement): HTMLCanvasElement {
  const w = 160, h = 90, seen = things(picture, w, h), piece = new Int16Array(w * h), sizes: { n: number; far: number; l: number; t: number; r: number; b: number }[] = [];
  for (let from = 0; from < w * h; from++) {
    if (!seen[from] || piece[from]) continue;
    const todo = [from], id = sizes.length + 1, box = { n: 0, far: 1e9, l: w, t: h, r: 0, b: 0 };
    piece[from] = id;
    while (todo.length) {
      const i = todo.pop()!, x = i % w, y = (i / w) | 0;
      box.n++; box.far = Math.min(box.far, Math.hypot(x - w / 2, y - h / 2)); box.l = Math.min(box.l, x); box.r = Math.max(box.r, x); box.t = Math.min(box.t, y); box.b = Math.max(box.b, y);
      for (const o of [x ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w]) if (o >= 0 && o < w * h && seen[o] && !piece[o]) { piece[o] = id; todo.push(o); }
    }
    sizes.push(box);
  }
  const big = sizes.filter((s) => s.n > 50), best = big.reduce((a, b) => (b.far < a.far - 2 || (Math.abs(b.far - a.far) <= 2 && b.n > a.n) ? b : a), big[0]);
  const box = best ?? { l: w * 0.3, t: h * 0.25, r: w * 0.7, b: h * 0.75 }, id = best ? sizes.indexOf(best) + 1 : 0;
  const mask = canvas(w, h), m = mask.getContext('2d')!, shape = m.createImageData(w, h);
  // Light keys and screens inside it belong to it, so each row is filled from its first dot to its last, unless that would add much more than there is.
  for (let y = 0; y < h; y++) {
    let first = w, last = -1;
    for (let x = 0; x < w; x++) if (id ? piece[y * w + x] === id : Math.hypot((x - w / 2) / (w * 0.2), (y - h / 2) / (h * 0.25)) < 1) { first = Math.min(first, x); last = x; }
    for (let x = first; x <= last; x++) shape.data[(y * w + x) * 4 + 3] = 255;
  }
  m.putImageData(shape, 0, 0);
  const k = 160 / Math.max(box.r - box.l + 3, box.b - box.t + 3), out = canvas(Math.max(8, Math.round((box.r - box.l + 3) * k)), Math.max(8, Math.round((box.b - box.t + 3) * k))), g = out.getContext('2d')!;
  g.imageSmoothingQuality = 'high'; g.save(); g.scale(k, k); g.translate(1 - box.l, 1 - box.t); g.drawImage(mask, 0, 0); g.globalCompositeOperation = 'source-in'; g.drawImage(picture, 0, 0, w, h); g.restore();
  return out;
}

// ---- the game ----

const GRAVITY = 900, JUMP = 338, WALK = 92, RUN = 142, FALL = 380, DRIFT = 46;
interface Drop { kind: ItemKind; picture?: HTMLCanvasElement; x: number; y: number }
let level = LEVELS[0], x = 0, y = 0, vx = 0, vy = 0, ground = true, coyote = 0, held = false, open = false, facing = 1, clock = 0, hurt = 0, safe = 0, ending = 0, hop = 0;
let foes: Foe[] = [], taken = new Set<number>(), drops: Drop[] = [], shield = 0, gust = 0, pull = 0, bridge: { from: number; to: number; y: number; until: number } | null = null, badge: HTMLCanvasElement | undefined, wind = 0, stuck = 0, best = 0, back = 0;
/** Where the Switch's screen ends and that of the 3DS begins, in tiles, while the two lie side by side. */
let edge = 0;
let fell = 0;
const sound = (make: () => Float32Array, loudness: number, rate = 1) => { const { volume, phones } = get().lite; if (volume) deviceSound(make, loudness * (volume / 5) * (phones ? 0.4 : 1), rate); };
export const wide = () => level.ground.length;
const highest = () => Math.max(HIGH / TILE, Math.max(...level.ground) + 8);
/** From the bottom up to from the top down, in dots. */
const flip = (tiles: number) => HIGH - tiles * TILE;
const heightAt = (dots: number) => level.ground[Math.floor(dots / TILE)] ?? (dots < 0 ? 40 : 40);
const floorAt = (dots: number) => { const h = heightAt(dots); return h ? flip(h) : 1e4; };
/** Starts a level over, or another one. */
export function begin(next: Level = level) {
  level = next; x = 2.5 * TILE; y = floorAt(x); vx = vy = 0; ground = true; open = false; facing = 1; hurt = 0; safe = x; ending = 0; stuck = 0; best = x; back = 0; hop = 0; clock = 0; fell = 0;
  taken = new Set(); drops = []; shield = gust = pull = 0; bridge = null;
  foes = [...level.beetles.map(([at, from, to]): Foe => ({ kind: 'beetle', x: at * TILE, y: 0, from: from * TILE, to: to * TILE, way: -1, gone: 0 })), ...level.moths.map(([at, high]): Foe => ({ kind: 'moth', x: at * TILE, y: flip(high), from: (at - 2.5) * TILE, to: (at + 2.5) * TILE, way: 1, gone: 0 }))];
  if (edge) edge = seam();
  setLite({ feathers: 0, hearts: 3, end: null, over: false, paused: false });
}
export const enter = (n: number) => { setLite({ level: n, film: null }); begin(LEVELS[n]); };
export const film = (picture: HTMLCanvasElement, id: number) => { setLite({ film: id }); begin(trace(rimless(picture))); };
export const standing = () => ({ x, y, vx, vy, ground, level, edge, taken: taken.size, foes: foes.filter((f) => !f.gone).length, drops: drops.length, shield, gust, pull, bridge: !!bridge, wide: wide() });

/** A solid stretch near the middle where the level can be parted between two screens. */
function seam() {
  const n = wide(), solid = (i: number) => level.ground.slice(i - 3, i + 5).every((h) => h > 0) && !level.thorns.some(([at]) => at > i - 3 && at < i + 6);
  for (let by = 0; by < n / 3; by++) for (const i of [Math.floor(n * 0.4) + by, Math.floor(n * 0.4) - by]) if (solid(i)) return i;
  return Math.floor(n / 2);
}
/** The 3DS lies beside the Switch, or it is gone again. A hero who is over there comes back to the same place on the Switch. */
export function part(on: boolean) {
  edge = on ? seam() : 0;
  if (get().lite.over || (on && x > edge * TILE)) { if (on) begin(); else { x = Math.max(x, 0); y = Math.min(y, floorAt(x)); vy = 0; gust = 0; sound(whirr, 0.6, 1.3); setLite({ over: false }); } }
}
/** Something falls into the game from outside, just ahead of the hero. */
export function give(kind: ItemKind, picture?: HTMLCanvasElement) {
  drops = [...drops, { kind, picture, x: Math.min(x + 60, (wide() - 4) * TILE), y: Math.min(y - 150, 20) }].slice(-3);
  sound(chime, 0.5, 1.7);
}
/** Uses what the hero has in the pocket. */
export function use() {
  const { pocket } = get().lite;
  if (!pocket || get().lite.end) return false;
  setLite({ pocket: null });
  if (pocket === 'spring') { vy = -520; ground = false; sound(springSnap, 0.7, 1.2); }
  if (pocket === 'shield') { shield = 1; sound(chime, 0.6, 1.2); }
  if (pocket === 'wind') { gust = 6; vy = Math.min(vy, -220); ground = false; sound(whirr, 0.8, 0.8); }
  if (pocket === 'magnet') { pull = 8; sound(plugClick, 0.8, 1.5); }
  if (pocket === 'bridge') {
    let from = Math.floor(x / TILE); while (from < wide() && level.ground[from]) from++;
    let to = from; while (to < wide() && !level.ground[to]) to++;
    bridge = { from, to, y: flip(Math.max(1, level.ground[from - 1] ?? 3)), until: clock + 12 };
    sound(clunk, 0.8, 1.4);
  }
  return true;
}

const cloudAt = ([at, high, long]: Level['clouds'][number]) => ({ x: at * TILE + wind * 40, y: flip(high), w: long * TILE });
/** The height of the first board, cloud or bridge that the feet pass on their way down. */
function plank(from: number, to: number) {
  const hit = (left: number, w: number, top: number) => x > left - 5 && x < left + w + 5 && from <= top + 0.5 && to >= top;
  for (const [at, high, long] of level.boards) if (hit(at * TILE, long * TILE, flip(high))) return flip(high);
  for (const c of level.clouds.map(cloudAt)) if (hit(c.x, c.w, c.y)) return c.y;
  if (bridge && hit(bridge.from * TILE, (bridge.to - bridge.from) * TILE, bridge.y)) return bridge.y;
  return null;
}
const say = (patch: Parameters<typeof setLite>[0]) => setLite(patch);
function ouch(fall = false) {
  if (!fall && (hurt > 0 || ending)) return;
  if (!fall && shield) { shield = 0; hurt = 1.2; badge = undefined; sound(pin, 0.8, 0.8); return; }
  const hearts = get().lite.hearts - 1;
  hurt = 1.6; vy = fall ? 0 : -200; vx = -facing * 90; ground = false;
  sound(fall ? splash : deny, 0.6, fall ? 0.8 : 1.3);
  if (fall) { x = safe; y = floorAt(x) - 40; vx = 0; }
  say(hearts > 0 ? { hearts } : { hearts: 0, end: 'lost' });
}
/** What the hero would do alone: it walks to the right, and jumps over whatever is in its way. */
function wits(dt: number): Set<string> {
  const keys = new Set<string>(['right']), here = ground ? y : floorAt(x);
  if (x > best + 4) { best = x; stuck = 0; } else stuck += dt;
  if (stuck > 1.6) { stuck = 0; back = 0.45; }
  if (back > 0) { back -= dt; keys.delete('right'); keys.add('left'); if (back < 0.12) keys.add('a'); return keys; }
  const ahead = (d: number) => floorAt(x + d), sharp = (from: number, to: number) => level.thorns.some(([at, w]) => at * TILE < x + to && (at + w) * TILE > x + from);
  const foe = foes.some((f) => !f.gone && f.x - x > -8 && f.x - x < 50 && Math.abs((f.kind === 'beetle' ? floorAt(f.x) - 6 : f.y) - (y - 8)) < 26);
  if (ground) { if (!held && (ahead(20) < here - 5 || ahead(8) < here - 5 || ahead(12) > 9e3 || sharp(0, 24) || foe)) keys.add('a'); }
  // In the air it keeps the kite open until there is ground to land on.
  else if (vy < 0 || ahead(4) > 9e3 || ahead(-8) > 9e3 || ahead(14) < y - 2 || sharp(-14, 16) || foe) keys.add('a');
  if (get().lite.pocket && ground) use();
  return keys;
}

function step(dt: number, keys: Set<string>) {
  clock += dt; hurt = Math.max(0, hurt - dt); gust = Math.max(0, gust - dt); pull = Math.max(0, pull - dt); hop = Math.max(0, hop - dt * 4); fell = Math.max(0, fell - dt);
  if (bridge && clock > bridge.until) bridge = null;
  const { end } = get().lite;
  if (end) { ending += dt; if (end === 'lost') { vy += GRAVITY * dt; y += vy * dt; } return; }
  const go = (keys.has('right') ? 1 : 0) - (keys.has('left') ? 1 : 0), jump = keys.has('a') || keys.has('b'), fast = keys.has('y') || keys.has('zr');
  if (go) facing = go;
  const push = !ground && (open || gust > 0) ? wind * 70 : 0, want = go * (fast ? RUN : WALK) + push;
  vx += (want - vx) * Math.min(1, dt * (ground ? 14 : 7));
  coyote = ground ? 0.09 : coyote - dt;
  if (jump && !held && coyote > 0) { vy = -JUMP; ground = false; coyote = 0; hop = 1; sound(pin, 0.35, 0.55); }
  if (!jump && vy < -130) vy = -130;
  held = jump;
  const was = open;
  open = jump && !ground && vy > 0;
  if (open && !was) sound(leaf, 0.35, 1.5);
  vy = Math.min(gust > 0 ? 24 : open ? DRIFT + Math.max(0, vy - DRIFT) * 0.8 : FALL, vy + GRAVITY * dt * (gust > 0 ? 0.45 : 1));
  // Sideways, a column that stands higher than the knees is a wall.
  let nx = Math.max(6, x + vx * dt);
  if (floorAt(nx + Math.sign(vx) * 6) < y - 4) { nx = x; vx = 0; }
  x = nx;
  const before = y; let next = y + vy * dt;
  const under = Math.min(floorAt(x - 4), floorAt(x + 4)), board = vy >= 0 ? plank(before, next) : null;
  if (vy >= 0 && (next >= under || board !== null)) { const top = board === null ? under : Math.min(board, next >= under ? under : 1e9); if (!ground && vy > 200) sound(clunk, 0.16, 1.8); next = top; vy = 0; ground = true; } else ground = false;
  y = next;
  if (ground && under < 9e3 && Math.abs(y - under) < 1 && !level.thorns.some(([at, w]) => Math.abs(at * TILE + (w * TILE) / 2 - x) < 40) && heightAt(x - 20) && heightAt(x + 20)) safe = x;
  if (y > HIGH + 60) ouch(true);
  if (level.springs.some((at) => Math.abs((at + 0.5) * TILE - x) < 9) && ground && vy === 0) { vy = -470; ground = false; sound(springSnap, 0.5, 1); }
  if (level.thorns.some(([at, w]) => x > at * TILE - 3 && x < (at + w) * TILE + 3 && y > floorAt((at + 0.5) * TILE) - 9)) ouch();
  for (const f of foes) {
    if (f.gone) { f.gone += dt; continue; }
    f.x += f.way * (f.kind === 'beetle' ? 24 : 30 + wind * f.way * 18) * dt;
    if (f.x < f.from) f.way = 1; else if (f.x > f.to) f.way = -1;
    const fy = f.kind === 'beetle' ? floorAt(f.x) - 7 : f.y + Math.sin(clock * 3 + f.from) * 12;
    if (Math.abs(f.x - x) > 13 || Math.abs(fy - (y - 9)) > 15) continue;
    if (vy > 20 && y < fy + 6) { f.gone = 0.01; vy = -230; sound(plugClick, 0.5, f.kind === 'beetle' ? 1.6 : 2.1); } else ouch();
  }
  level.feathers.forEach(([at, high], i) => {
    if (taken.has(i)) return;
    const d = Math.hypot(at * TILE + 8 - x, flip(high) - (y - 10));
    if (d < 15 || (pull > 0 && d < 90)) { taken.add(i); sound(beep, 0.3, 1 + (taken.size % 5) * 0.12); say({ feathers: taken.size }); }
  });
  for (const d of drops) { d.y = Math.min(d.y + 34 * dt, Math.min(floorAt(d.x), floorAt(d.x + 1)) > 9e3 ? y - 20 : floorAt(d.x) - 12); if (Math.abs(d.x - x) < 14 && Math.abs(d.y - (y - 10)) < 18) { if (d.picture) { badge = d.picture; shield = 1; } else say({ pocket: d.kind }); sound(chime, 0.5, 1.4); d.x = -1e4; } }
  drops = drops.filter((d) => d.x > -1e3 && d.x > x - 300);
  // Past the end of the screen the hero drops onto the other one.
  if (edge && !get().lite.over && x > edge * TILE) { say({ over: true }); y = Math.min(y, 0) - 30; vy = 40; vx = 40; ground = false; fell = 1; safe = x + 12; sound(whirr, 0.7, 1.6); }
  if (edge && get().lite.over && x < edge * TILE + 8) x = edge * TILE + 8;
  if (x > (wide() - 4) * TILE) { const { level: n, film: made, won, feathers } = get().lite; say({ end: 'won', feathers, won: made === null ? [...new Set([...won, n])] : won }); sound(chime, 0.7, 1); }
}
let ticked = 0;
/** The game goes on by the time that has passed, whichever screen asks. Without a player it plays itself. */
export function tick(now: number, blow: number) {
  let left = Math.min(0.12, Math.max(0, (now - ticked) / 1000));
  ticked = now;
  const s = get().lite;
  if (s.paused) return;
  wind = blow;
  for (; left > 1e-4; left -= 1 / 60) {
    const { drive, end } = get().lite;
    step(Math.min(left, 1 / 60), drive ? down : wits(1 / 60));
    if (!drive && end && ending > 2.5) next();
  }
}
/** After a level comes the next one, and after a lost one the same again. */
export function next() { const { end, level: n, film: made } = get().lite; if (end === 'won' && made === null) enter((n + 1) % LEVELS.length); else begin(); }

// ---- the picture ----

const SKY = [['#7cc6d6', '#f3f0c8', '#8fbf8a', '#4f9d69', '#357a52'], ['#39406f', '#e59a7c', '#6d6795', '#5a4f86', '#3c3563'], ['#e8b35f', '#fbe7b8', '#cf9152', '#a9653d', '#7b4430'], ['#5fa6e0', '#e3f3fb', '#a9cfe8', '#5d93bd', '#386b93'], ['#e58a74', '#f9dba7', '#b0657a', '#7d466c', '#4e2c52']];
/** Draws what one of the two screens sees, 240 dots high and `w` wide. */
export function draw(g: G, w: number, there: boolean, all = false) {
  const { hero, end, over } = get().lite, long = wide() * TILE, cut = edge * TILE, [top, low, hill, grass, earth] = SKY[level.sky], here = over === there || !edge;
  const from = there ? cut : 0, to = edge && !there ? cut : long, scale = all ? Math.min(1, w / (to - from), 1) : 1, high = highest();
  const want = here ? x : there ? from : to, left = all ? from : Math.max(from, Math.min(Math.max(from, to - w), want - w * 0.42));
  const up = all ? 0 : Math.min(0, Math.max(HIGH - high * TILE, Math.min(0, (here ? y : floorAt(want)) - 110)));
  const sky = g.createLinearGradient(0, 0, 0, HIGH); sky.addColorStop(0, top); sky.addColorStop(1, low);
  g.fillStyle = sky; g.fillRect(0, 0, w, HIGH);
  g.save();
  if (all) { g.translate(0, HIGH * (1 - scale) * 0.75); g.scale(scale, scale); g.fillStyle = low; g.fillRect(0, HIGH, w / scale, HIGH / scale); }
  if (level.picture) { g.save(); g.translate(-left, -up); const tall = (long * level.picture.height) / level.picture.width; g.drawImage(level.picture, 0, HIGH - 34 * TILE, long, Math.max(tall, 34 * TILE)); g.restore(); }
  else {
    // Two rows of hills move more slowly than what is near.
    for (const [k, base, size, colour] of [[0.25, 168, 46, hill], [0.5, 200, 30, grass]] as const) { g.globalAlpha = k + 0.3; g.fillStyle = colour; g.beginPath(); g.moveTo(-10, HIGH + 400); for (let i = -10; i <= w / scale + 20; i += 14) g.lineTo(i, base - up * k + Math.sin((i + left * k) / 61) * size * 0.6 + Math.sin((i + left * k) / 27) * size * 0.25); g.lineTo(w / scale + 20, HIGH + 400); g.fill(); }
    g.globalAlpha = 1;
  }
  g.translate(-left, -up);
  const seen = (a: number, b: number) => b > left - 30 && a < left + w / scale + 30;
  // the mill at the end turns with the wind, and fast once someone is there
  mill(g, (wide() - 3) * TILE, floorAt((wide() - 3) * TILE), end === 'won' ? ending * 5 : clock * (0.4 + wind));
  for (const [at, wd] of level.thorns) if (seen(at * TILE, (at + wd) * TILE)) { const base = floorAt((at + 0.5) * TILE); g.fillStyle = '#6b2f45'; for (let i = 0; i < wd * 3; i++) { const p = at * TILE + 2.5 + i * 5.3; g.beginPath(); g.moveTo(p - 3, base + 1); g.lineTo(p + (i % 2 ? 1.5 : -1.5), base - 10 - (i % 3) * 2); g.lineTo(p + 3, base + 1); g.fill(); } }
  for (let c = Math.max(0, Math.floor(left / TILE) - 1); c < Math.min(level.ground.length, (left + w / scale) / TILE + 1); c++) {
    const h = level.ground[c]; if (!h) continue;
    const ty = flip(h), px = c * TILE;
    if (level.picture) { g.fillStyle = 'rgba(28,20,44,.42)'; g.fillRect(px, ty, TILE + 0.4, HIGH + 60 - ty); g.fillStyle = '#ffd35c'; g.fillRect(px, ty, TILE + 0.4, 2.5); if (level.ground[c - 1] !== h) { const other = level.ground[c - 1] ?? h; g.fillRect(px - 1, Math.min(ty, flip(other)), 2.5, Math.abs(ty - flip(other)) + (other ? 2.5 : 0)); } continue; }
    g.fillStyle = earth; g.fillRect(px, ty, TILE + 0.4, HIGH + 60 - ty);
    g.fillStyle = 'rgba(255,255,255,.07)'; g.fillRect(px + ((c * 7) % 9), ty + 14 + ((c * 13) % 20), 6, 3); g.fillRect(px + ((c * 5) % 8), ty + 42 + ((c * 11) % 26), 4, 3);
    g.fillStyle = grass; g.fillRect(px, ty, TILE + 0.4, 7); g.fillStyle = hill; g.fillRect(px, ty, TILE + 0.4, 2.5);
    g.fillStyle = grass; for (let i = 0; i < 3; i++) { g.beginPath(); g.arc(px + 3 + i * 5.3, ty + 7, 2.7, 0, 7); g.fill(); }
    if (c % 5 === 2) { g.strokeStyle = hill; g.lineWidth = 1.3; g.beginPath(); for (const d of [-3, 0, 3]) { g.moveTo(px + 8, ty); g.quadraticCurveTo(px + 8 + d * 0.4, ty - 4, px + 8 + d + wind * 4, ty - 7); } g.stroke(); }
  }
  for (const [at, h, wd] of level.boards) if (seen(at * TILE, (at + wd) * TILE)) { g.fillStyle = '#b98352'; g.fillRect(at * TILE, flip(h), wd * TILE, 6); g.fillStyle = '#8d5f38'; for (let i = 0; i < wd; i++) g.fillRect((at + i) * TILE + TILE - 1, flip(h), 1, 6); g.fillRect(at * TILE, flip(h) + 5, wd * TILE, 1.6); g.fillRect(at * TILE + 3, flip(h) + 6, 3, 9); g.fillRect((at + wd) * TILE - 6, flip(h) + 6, 3, 9); }
  for (const c of level.clouds.map(cloudAt)) if (seen(c.x, c.x + c.w)) { g.fillStyle = '#ffffffe8'; g.beginPath(); g.roundRect(c.x - 4, c.y, c.w + 8, 9, 4.5); g.fill(); for (let i = 0; i * 14 < c.w; i++) { g.beginPath(); g.arc(c.x + 8 + i * 14, c.y + 9, 7 + (i % 2) * 2, 0, 7); g.fill(); } }
  if (bridge) { g.fillStyle = '#d9a441'; for (let i = bridge.from; i < bridge.to; i++) g.fillRect(i * TILE + 1, bridge.y, TILE - 2, 5); }
  for (const at of level.springs) if (seen(at * TILE, (at + 1) * TILE)) { const base = floorAt((at + 0.5) * TILE), px = (at + 0.5) * TILE; g.strokeStyle = '#4b4f58'; g.lineWidth = 1.6; g.beginPath(); for (let i = 0; i < 5; i++) g.lineTo(px + (i % 2 ? 5 : -5), base - i * 2); g.stroke(); g.fillStyle = '#ef5d60'; g.beginPath(); g.roundRect(px - 8, base - 11, 16, 4, 2); g.fill(); }
  level.feathers.forEach(([at, h], i) => { if (!taken.has(i) && seen(at * TILE, at * TILE + 16)) feather(g, at * TILE + 8, flip(h) + Math.sin(clock * 3 + i) * 2); });
  for (const f of foes) if (seen(f.x - 10, f.x + 10) && f.gone < 0.5) foe(g, f);
  for (const d of drops) { if (d.picture) thing(g, d.picture, d.x, d.y + 10, 22); else item(g, d.kind, d.x, d.y, 9); g.strokeStyle = '#fff'; g.lineWidth = 1; g.beginPath(); g.moveTo(d.x, d.y - 9); g.lineTo(d.x, d.y - 20); g.stroke(); g.fillStyle = '#ef5d60'; g.beginPath(); g.moveTo(d.x, d.y - 34); g.lineTo(d.x + 8, d.y - 27); g.lineTo(d.x, d.y - 18); g.lineTo(d.x - 8, d.y - 27); g.fill(); }
  if (here && !(hurt > 0 && Math.floor(hurt * 12) % 2)) figure(g, x, y, hero);
  if (here && shield) { if (badge) thing(g, badge, x + Math.cos(clock * 3) * 18, y - 4 + Math.sin(clock * 3) * 8, 14); g.strokeStyle = 'rgba(255,255,255,.85)'; g.lineWidth = 1.6; g.beginPath(); g.arc(x, y - 10, 16, 0, 7); g.stroke(); }
  if (edge && !there && !all) { g.fillStyle = 'rgba(255,255,255,.85)'; const px = cut - 14 + Math.sin(clock * 5) * 2, py = floorAt(cut - 10) - 34; g.beginPath(); g.moveTo(px, py - 7); g.lineTo(px + 9, py); g.lineTo(px, py + 7); g.fill(); }
  g.restore();
}
function mill(g: G, px: number, base: number, turn: number) {
  g.fillStyle = '#f3efe4'; g.beginPath(); g.moveTo(px - 15, base); g.lineTo(px - 9, base - 58); g.lineTo(px + 9, base - 58); g.lineTo(px + 15, base); g.fill();
  g.fillStyle = '#ef5d60'; g.beginPath(); g.moveTo(px - 12, base - 57); g.lineTo(px, base - 74); g.lineTo(px + 12, base - 57); g.fill(); g.fillStyle = '#6d5348'; g.beginPath(); g.roundRect(px - 5, base - 15, 10, 15, 4); g.fill();
  g.save(); g.translate(px, base - 58); g.rotate(turn); for (let i = 0; i < 4; i++) { g.rotate(Math.PI / 2); g.fillStyle = '#6d5348'; g.fillRect(-1, 0, 2, 40); g.fillStyle = i % 2 ? '#fff' : '#ffd35c'; g.fillRect(1, 9, 9, 29); } g.restore();
}
function feather(g: G, px: number, py: number) { g.save(); g.translate(px, py); g.rotate(0.6); g.fillStyle = '#fff'; g.beginPath(); g.ellipse(0, 0, 3.4, 7.5, 0, 0, 7); g.fill(); g.strokeStyle = '#1e9fb4'; g.lineWidth = 1.4; g.stroke(); g.beginPath(); g.moveTo(0, -5); g.lineTo(0, 11); g.stroke(); g.restore(); }
function foe(g: G, f: Foe) {
  const beetle = f.kind === 'beetle', fy = beetle ? floorAt(f.x) : f.y + Math.sin(clock * 3 + f.from) * 12;
  g.save(); g.translate(f.x, fy); if (f.gone) g.scale(1.2, 0.35);
  if (beetle) { g.scale(f.way, 1); g.strokeStyle = '#2c2438'; g.lineWidth = 1.7; g.beginPath(); for (const d of [-6, 0, 6]) { g.moveTo(d, -4); g.lineTo(d + Math.sin(clock * 14 + d) * 2.5, 0); } g.moveTo(9, -8); g.lineTo(14, -13); g.stroke(); g.fillStyle = '#463a63'; g.beginPath(); g.arc(8, -6, 4.5, 0, 7); g.fill(); g.fillStyle = '#7d5bb5'; g.beginPath(); g.arc(0, -3.500, 10, Math.PI, 0); g.fill(); g.fillStyle = '#ffd35c'; for (const [a, b] of [[-4, -8], [1, -10], [3, -6]]) { g.beginPath(); g.arc(a, b, 1.5, 0, 7); g.fill(); } g.fillStyle = '#fff'; g.beginPath(); g.arc(9.5, -7, 1.4, 0, 7); g.fill(); }
  else { const flap = Math.sin(clock * 18) * 0.5; for (const side of [-1, 1]) { g.save(); g.scale(side, 1); g.rotate(flap); g.fillStyle = '#e8c9e6'; g.beginPath(); g.ellipse(7, -4, 8, 5.5, -0.5, 0, 7); g.fill(); g.fillStyle = '#b06bb0'; g.beginPath(); g.arc(8, -5, 2.4, 0, 7); g.fill(); g.restore(); } g.fillStyle = '#4d2f55'; g.beginPath(); g.ellipse(0, 0, 3, 7, 0, 0, 7); g.fill(); }
  g.restore();
}
/** The sign of an item, also in the pocket. */
export function item(g: G, kind: ItemKind, px: number, py: number, r: number) {
  g.save(); g.translate(px, py); g.fillStyle = '#fff'; g.beginPath(); g.arc(0, 0, r, 0, 7); g.fill(); g.strokeStyle = '#34363a'; g.lineWidth = r * 0.2; g.stroke(); g.scale(r / 10, r / 10); g.lineWidth = 2; g.lineJoin = g.lineCap = 'round'; g.strokeStyle = g.fillStyle = { spring: '#e0484c', shield: '#2f86c9', wind: '#1e9fb4', bridge: '#a8703c', magnet: '#8a4fb0' }[kind]; g.beginPath();
  if (kind === 'spring') { for (let i = 0; i < 5; i++) g.lineTo(i % 2 ? 4 : -4, 5 - i * 2.5); g.stroke(); } else if (kind === 'shield') { g.moveTo(0, -6); g.lineTo(5, -4); g.quadraticCurveTo(5, 3, 0, 6); g.quadraticCurveTo(-5, 3, -5, -4); g.fill(); }
  else if (kind === 'wind') { for (const [a, b] of [[-3, 3], [0, 6], [3, 2]]) { g.moveTo(-6, a); g.lineTo(b, a); } g.stroke(); } else if (kind === 'bridge') { g.moveTo(-6, 3); g.quadraticCurveTo(0, -5, 6, 3); g.moveTo(-6, 3); g.lineTo(6, 3); g.stroke(); } else { g.arc(0, 0, 4, Math.PI, 0); g.moveTo(-4, 0); g.lineTo(-4, 5); g.moveTo(4, 0); g.lineTo(4, 5); g.stroke(); }
  g.restore();
}
/** A cut-out thing, standing on a spot. */
function thing(g: G, picture: HTMLCanvasElement, px: number, base: number, size: number) { const k = size / Math.max(picture.width, picture.height); g.drawImage(picture, px - (picture.width * k) / 2, base - picture.height * k, picture.width * k, picture.height * k); }
/** The hero: a small round fruit in boots, or anything that was cut out of a photo. */
export function figure(g: G, px: number, base: number, who: number, still = false) {
  const { cuts } = get().lite, cut = who >= CAST.length ? photos.get(cuts[who - CAST.length]) : undefined, moving = !still && ground && Math.abs(vx) > 12, swing = moving ? Math.sin(clock * 16) * 5 : 0, flying = !still && (open || gust > 0), lean = still ? 0 : vx / 900;
  g.save(); g.translate(px, base); g.scale(still ? 1 : facing, 1); g.rotate(lean * (still ? 1 : facing));
  if (flying) { g.strokeStyle = '#fff'; g.lineWidth = 1; g.beginPath(); g.moveTo(3, -14); g.quadraticCurveTo(0, -26, -3, -34); g.stroke(); g.fillStyle = '#ef5d60'; g.beginPath(); g.moveTo(-3, -58); g.lineTo(13, -44); g.lineTo(-3, -30); g.lineTo(-19, -44); g.fill(); g.fillStyle = '#ffd35c'; g.beginPath(); g.moveTo(-3, -58); g.lineTo(-3, -30); g.lineTo(-19, -44); g.fill(); g.strokeStyle = '#ffd35c'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(-19, -44); g.quadraticCurveTo(-28, -40 + Math.sin(clock * 12) * 4, -34, -46); g.stroke(); }
  g.strokeStyle = '#3a2a2a'; g.lineWidth = 2; g.lineCap = 'round'; g.beginPath(); g.moveTo(-3, -5); g.lineTo(-3 + swing, -1.5); g.moveTo(3, -5); g.lineTo(3 - swing, -1.5); g.stroke();
  g.fillStyle = '#34363a'; for (const d of [-3 + swing, 3 - swing]) { g.beginPath(); g.roundRect(d - 2.5, -3, 6.5, 3, 1.4); g.fill(); }
  if (cut) { thing(g, cut, 0, -4, 22); g.fillStyle = '#fff'; for (const d of [1, 7]) { g.beginPath(); g.arc(d, -13, 2.8, 0, 7); g.fill(); } g.fillStyle = '#111'; for (const d of [2, 8]) { g.beginPath(); g.arc(d, -13, 1.3, 0, 7); g.fill(); } }
  else {
    const [body, cap, shape] = CAST[who] ?? CAST[0];
    g.fillStyle = body; g.beginPath(); g.ellipse(0, -11, shape === 1 ? 8 : 7, shape === 2 ? 9 : 7.5, 0, 0, 7); g.fill();
    g.fillStyle = cap; g.beginPath(); if (shape === 0) { g.ellipse(0, -14, 8.5, 5.500, 0, Math.PI, 0); g.fill(); g.fillRect(-1, -22, 2.4, 4); } else { g.ellipse(-3, -20, 4.500, 2.4, 0.5, 0, 7); g.ellipse(4, -21, 4.5, 2.4, -0.5, 0, 7); g.fill(); g.fillRect(-0.8, -21, 1.8, 4); }
    g.fillStyle = '#fff'; for (const d of [1, 6]) { g.beginPath(); g.arc(d, -11.5, 2.3, 0, 7); g.fill(); } g.fillStyle = '#1c1720'; for (const d of [1.8, 6.6]) { g.beginPath(); g.arc(d, -11.5, 1.1, 0, 7); g.fill(); }
  }
  g.restore();
}
/** The whole level as a thin line, with the hero as a dot. */
export function map(g: G, px: number, py: number, w: number, h: number) {
  const k = w / wide(), top = highest();
  g.fillStyle = 'rgba(255,255,255,.16)'; g.fillRect(px, py, w, h); g.fillStyle = '#ffd35c';
  level.ground.forEach((high, i) => { if (high) g.fillRect(px + i * k, py + h - (high / top) * h, k + 0.3, (high / top) * h); });
  if (edge) { g.fillStyle = '#fff'; g.fillRect(px + edge * k - 0.5, py, 1, h); }
  g.fillStyle = '#ef5d60'; g.beginPath(); g.arc(px + (x / TILE) * k, py + h - ((HIGH - y) / TILE / top) * h - 3, 3.4, 0, 7); g.fill();
}
begin();
