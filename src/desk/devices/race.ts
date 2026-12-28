/** Night road, the PSP's racing game. A road of flat strips that shrink towards the horizon. */
import { deviceSound, hum } from '../audio';
import { get, setPsp, type DeskState, type Hurdle } from '../store';
import { chime, clunk, whirr } from '../sounds';
import { cover, photos } from '../film';
import { GARAGE, guest, has } from './psp';

const W = 480, H = 272, SKY = 118, LAP = 2600, LAPS = 3;
interface Car { z: number; x: number; speed: number; color: string }
const LOOK = {
  city: { sky: ['#1b1a3a', '#a4506a'], land: ['#25233a', '#2b2943'], road: '#3a3947', edge: ['#e9e4dc', '#c33d3d'] },
  coast: { sky: ['#2c6e95', '#f3c58f'], land: ['#d8b878', '#e2c58a'], road: '#5a5560', edge: ['#f4efe4', '#2a8fa8'] },
  frost: { sky: ['#8fa9c4', '#e6edf4'], land: ['#e8eef4', '#d5dfe9'], road: '#6c7682', edge: ['#c94545', '#f6f6f6'] },
};
const PAINTS = ['#e8413a', '#ffb03a', '#35b48a', '#3f8be0', '#a45bd6', '#f2f0ea'];

/** The photos on the Cyber-shot's card while it sits in the PSP, the newest first, small enough for a billboard. */
const small = new WeakMap<HTMLCanvasElement, HTMLCanvasElement>();
function album(s: DeskState) {
  return guest(s) !== 'duo' ? [] : [...s.cybershot.photos].reverse().flatMap((id) => {
    const photo = photos.get(id);
    if (photo && !small.has(photo)) { const c = Object.assign(document.createElement('canvas'), { width: 192, height: 108 }); cover(c.getContext('2d')!, photo, 0, 0, 192, 108); small.set(photo, c); }
    return photo ? [small.get(photo)!] : [];
  });
}

let air = 0, ticked = 0;
const knocked = new Map<Hurdle, number>();
let z = 0, x = 0, speed = 0, clock = 0, nitro = 1, burning = 0, bump = 0, best = 0, lap = 1, lapFrom = 0, done = 0, place = 4, rivals: Car[] = [];
export function reset() {
  z = 0; x = 0; speed = 0; clock = -2.2; nitro = 1; burning = 0; bump = 0; air = 0; lap = 1; lapFrom = 0; done = 0; knocked.clear();
  rivals = [0, 1, 2].map((i) => ({ z: 40 + i * 34, x: [-0.5, 0.45, -0.1][i], speed: 0.78 + i * 0.045, color: PAINTS[(i * 2 + 1) % PAINTS.length] }));
}
reset();
export const boost = () => { if (nitro > 0.2 && !done) { burning = 1.2; nitro -= 0.34; } };
const bend = (at: number, track: number) => { const a = (at / LAP) * Math.PI * 2; return track === 0 ? Math.sin(a * 3) * 0.9 + Math.sin(a * 7) * 0.6 : track === 1 ? Math.sin(a * 2) * 1.3 : Math.sin(a * 5) * 1.2 + Math.cos(a * 2) * 0.5; };
export const standing = () => ({ z, x, speed, lap, done, air });
/** Where everyone is on the lap, from 0 to 1, and on the road: first the visitor's own car. */
export const field = () => [{ z, x, color: '' }, ...rivals].map((c) => ({ at: (((c.z % LAP) + LAP) % LAP) / LAP, x: c.x, color: c.color }));
/** The game goes on by the time that has passed, whichever screen asks. */
export function tick(s: DeskState, now: number, keys: Set<string>) {
  const dt = Math.min(0.1, (now - ticked) / 1000);
  ticked = now;
  if (!s.psp.paused && dt > 0) drive(s, dt, keys, !s.psp.drive);
}

function drive(s: DeskState, dt: number, keys: Set<string>, self: boolean) {
  const p = s.psp, steer = self ? Math.max(-1, Math.min(1, -x * 2 + bend(z + 30, p.track) * 0.5)) : (keys.has('left') ? -1 : 0) + (keys.has('right') ? 1 : 0) + (p.nub - 0.5) * 2.4;
  clock += dt;
  if (clock < 0) return;
  const slick = air > 0 ? 0.2 : p.weather === 1 ? 0.75 : p.track === 2 ? 0.85 : 1, off = Math.abs(x) > 1.05 && !air;
  air = Math.max(0, air - dt * 1.2);
  burning = Math.max(0, burning - dt); nitro = Math.min(1, nitro + dt * 0.04);
  // It keeps a cruising pace by itself, so one thumb is enough. Cross goes faster, square brakes.
  const top = (off ? 0.4 : burning ? 1.45 : keys.has('cross') || self ? 1.05 : 0.85) + (p.car === 1 ? 0.08 : 0), want = done ? 0 : keys.has('square') ? 0 : top;
  speed += (want - speed) * Math.min(1, dt * (want < speed ? (keys.has('square') ? 2.6 : 1.4) : 0.7 * slick));
  x += (steer * 1.7 * slick * Math.min(1, speed * 1.6) - bend(z, p.track) * speed * 0.62) * dt;
  x = Math.max(-1.7, Math.min(1.7, x));
  const before = z;
  z += speed * 105 * dt;
  bump = Math.max(0, bump - dt * 3);
  // What was drawn onto the track from the 3DS.
  for (const hurdle of s.ds.hurdles) {
    if ((((hurdle.z - before) % LAP) + LAP) % LAP > z - before || Math.abs(hurdle.x - x) > 0.42 || air > 0 || clock - (knocked.get(hurdle) ?? -9) < 4) continue;
    if (hurdle.kind === 'ramp') { air = 1; speed = Math.max(speed, 0.6) * 1.12; deviceSound(whirr, 0.7, 0.8); } else { knocked.set(hurdle, clock); speed *= 0.45; bump = 1; deviceSound(clunk, 0.8, 0.85); }
  }
  for (const r of rivals) {
    r.z += (done ? r.speed * 0.9 : r.speed) * 105 * dt; r.x += Math.sin(clock * 0.6 + r.speed * 40) * 0.12 * dt;
    if (Math.abs(r.z - z - 5) < 4 && Math.abs(r.x - x) < 0.42 && !done) { speed *= 0.55; r.z += 6; bump = 1; deviceSound(clunk, 0.8, 0.7); }
  }
  place = 1 + rivals.filter((r) => r.z > z).length;
  if (Math.floor(z / LAP) > Math.floor(before / LAP) && !self) {
    const took = clock - lapFrom; lapFrom = clock; best = best ? Math.min(best, took) : took; deviceSound(chime, 0.6, 1.2);
    if (lap === LAPS) { done = clock; } else lap++;
  }
  if (self && z > LAP * 50) z -= LAP * 50;
}

type G = CanvasRenderingContext2D;
/** Where a point of the road lies on the screen. `ahead` counts from the eye. */
const DEEP = 260;
function project(ahead: number, side: number, track: number, low: number) {
  const k = low / Math.max(1.2, ahead), curve = (() => { let sum = 0, slope = 0; for (let d = 0; d < ahead; d += 8) { slope += bend(z + d, track) * 0.0042 * 8; sum += slope * 8; } return sum; })();
  return { y: SKY + k * 118, half: k * 330, at: W / 2 + (side - x) * k * 330 + curve * k * 9, k };
}
export function draw(g: G, s: DeskState, now: number, keys: Set<string>) {
  const p = s.psp, self = !p.drive, look = LOOK[GARAGE.track[p.track]], storm = p.weather === 1, low = p.view ? 0.9 : 1.35;
  tick(s, now, keys);
  if (!self && !p.paused && clock > 0) hum(46 + speed * 96, p.mute ? 0 : 0.1 * (p.volume / 5) * (p.phones ? 0.3 : 1));
  g.save();
  if (bump) g.translate(Math.sin(now / 14) * 5 * bump, 0);
  const sky = g.createLinearGradient(0, 0, 0, SKY + 6); sky.addColorStop(0, storm ? '#23262f' : look.sky[0]); sky.addColorStop(1, storm ? '#6a6f7c' : look.sky[1]);
  g.fillStyle = sky; g.fillRect(-10, 0, W + 20, SKY + 6);
  // far away: a skyline, the sea, or mountains, which turn with the road
  const turn = bend(z, p.track) * 26 + z * 0.02;
  g.fillStyle = storm ? '#3b404b' : p.track === 0 ? '#2c2347' : p.track === 1 ? '#2f86a2' : '#7d93ab';
  if (p.track === 1) g.fillRect(-10, SKY - 16, W + 20, 24);
  for (let i = -1; i < 16; i++) {
    const at = i * 36 - (turn % 36), n = i + Math.floor(turn / 36), h = 16 + 34 * Math.abs(Math.sin(n * 1.9));
    if (p.track === 0) { g.fillRect(at, SKY - h, 32, h + 8); if (!storm) { const wall = g.fillStyle as string; g.fillStyle = '#ffd27a'; for (let w = 0; w < 4; w++) if ((n * 5 + w * 3) % 7 < 3) g.fillRect(at + 6 + (w % 2) * 12, SKY - h + 6 + (w >> 1) * 9, 4, 4); g.fillStyle = wall; } }
    else if (p.track === 2) { g.beginPath(); g.moveTo(at - 26, SKY + 8); g.lineTo(at + 18, SKY - h * 1.4); g.lineTo(at + 62, SKY + 8); g.fill(); }
  }
  if (p.track === 1 && !storm) { g.fillStyle = '#ffe9bd'; g.beginPath(); g.arc(350 - turn * 0.2, SKY - 18, 17, Math.PI, 0); g.fill(); }
  // the road, one strip after the other, from far to near
  let slope = 0, sum = 0;
  const centre: number[] = [], strips: [number, number, number, number][] = [];
  for (let d = 0; d <= DEEP; d += 4) { slope += bend(z + d, p.track) * 0.0168; sum += slope * 4; centre.push(sum); }
  for (let y = SKY + 1; y < H; y += 2) { const k = (y - SKY) / 118, ahead = low / k; if (ahead > DEEP) continue; strips.push([y, k, ahead, W / 2 - x * k * 330 + centre[Math.min(centre.length - 1, Math.round(ahead / 4))] * k * 9]); }
  g.fillStyle = look.land[0]; g.fillRect(-10, SKY, W + 20, H);
  for (const [y, k, ahead, at] of strips) {
    const band = Math.floor((z + ahead * 3.2) / 9) % 2, half = k * 330 * 0.92, tall = 2.6;
    g.fillStyle = look.land[band]; g.fillRect(-10, y, W + 20, tall);
    g.fillStyle = look.edge[band]; g.fillRect(at - half * 1.09, y, half * 2.18, tall);
    g.fillStyle = look.road; g.fillRect(at - half, y, half * 2, tall);
    if (band) { g.fillStyle = 'rgba(255,255,255,.75)'; for (const lane of [-0.33, 0.33]) g.fillRect(at + lane * half - k * 4, y, k * 8, tall); }
    if (Math.floor((z + ahead * 3.2) / LAP) !== Math.floor((z + ahead * 3.2 + 6) / LAP)) for (let i = 0; i < 12; i++) { g.fillStyle = (i + band) % 2 ? '#fff' : '#111'; g.fillRect(at - half + (i * half) / 6, y, half / 6, tall); }
  }
  // what stands beside it, and who else drives on it
  const boards = album(s), skin = boards[p.skin % boards.length];
  const things: { ahead: number; paint: (at: number, y: number, k: number) => void; side: number }[] = [];
  for (let i = 0; i < 11; i++) { const gapped = 26, at = Math.ceil(z / gapped) * gapped + i * gapped; things.push({ ahead: (at - z) / 3.2 + 1, side: (Math.round(at / gapped) % 2 ? 1 : -1) * 1.5, paint: (px, py, k) => post(g, p.track, px, py, k * 330, storm) }); }
  if (boards.length) for (let i = 0; i < 4; i++) { const n = Math.ceil(z / 78) + i, ahead = (n * 78 - z) / 3.2 + 1, side = n % 2 ? 2.15 : -2.15; things.push({ ahead, side, paint: (px, py, k) => billboard(g, boards[n % boards.length], px, py, k * 330) }); }
  for (const r of rivals) { const far = (self ? ((r.z - z) % 240 + 240) % 240 : r.z - z) / 3.2 + 1.6; if (far > 0.9 && far < 80) things.push({ ahead: far, side: r.x, paint: (px, py, k) => car(g, px, py, k * 330 * 0.3, r.color, 0, 0) }); }
  for (const hurdle of s.ds.hurdles) { const ahead = ((((hurdle.z - z) % LAP) + LAP) % LAP) / 3.2 + 1; if (ahead < 80) things.push({ ahead, side: hurdle.x, paint: (px, py, k) => block(g, hurdle.kind, px, py, k * 330 * 0.34, clock - (knocked.get(hurdle) ?? -9) < 4) }); }
  things.sort((a, b) => b.ahead - a.ahead).forEach(({ ahead, side, paint }) => { const { y, at, k } = project(ahead, side, p.track, low); if (at > -200 && at < W + 200 && y < H + 160) paint(at, y, k); });
  const steer = self ? 0 : (keys.has('left') ? -1 : 0) + (keys.has('right') ? 1 : 0) + (p.nub - 0.5) * 2, wobble = Math.abs(x) > 1.05 ? Math.sin(now / 22) * 3 : Math.sin(now / 60) * speed;
  const own = p.paint === null ? (p.car ? '#3f8be0' : '#e8413a') : PAINTS[p.paint % PAINTS.length];
  const jump = Math.sin(Math.PI * air) * 62;
  if (jump && !p.view) { g.fillStyle = 'rgba(0,0,0,.3)'; g.beginPath(); g.ellipse(W / 2, 254, 50, 6, 0, 0, 7); g.fill(); }
  if (!p.view) car(g, W / 2 + steer * 6, 252 + wobble - jump, 104, own, p.car, steer * 0.05, burning > 0, keys.has('square'), skin); else { g.save(); g.fillStyle = own; g.beginPath(); g.moveTo(60, H + 4); g.quadraticCurveTo(W / 2, 222 + wobble, W - 60, H + 4); g.fill(); if (skin) { g.clip(); cover(g, skin, 60, 210, W - 120, 66); } g.restore(); }
  if (storm) { g.strokeStyle = 'rgba(210,225,245,.4)'; g.lineWidth = 1; g.beginPath(); for (let i = 0; i < 60; i++) { const rx = (i * 97 + now * 0.05) % 500, ry = (i * 61 + now * 0.7) % 290; g.moveTo(rx, ry); g.lineTo(rx - 3 - x * 2, ry + 15); } g.stroke(); if (Math.floor(now / 90) % 61 === 0) { g.fillStyle = 'rgba(230,236,255,.28)'; g.fillRect(0, 0, W, SKY); } }
  if (p.track === 2 && !storm) { g.fillStyle = '#fff'; for (let i = 0; i < 50; i++) g.fillRect((Math.abs(Math.sin(i * 12.9)) * 900 + now * (0.02 + (i % 3) * 0.012)) % W, (Math.abs(Math.sin(i * 78.2)) * 900 + now * (0.07 + (i % 4) * 0.02)) % H, 1.6 + (i % 3), 1.6 + (i % 3)); }
  g.restore();
  if (self) garage(g, s, now, skin, boards.length); else dash(g, s);
}
const text = (g: G, t: string, x_: number, y: number, size = 13, align: CanvasTextAlign = 'left', color = '#fff') => { g.font = `600 ${size}px Inter, sans-serif`; g.textAlign = align; g.fillStyle = color; g.fillText(t, x_, y); };
const clockText = (t: number) => `${Math.floor(t / 60)}:${(t % 60).toFixed(1).padStart(4, '0')}`;
function dash(g: G, s: DeskState) {
  const p = s.psp;
  g.fillStyle = 'rgba(8,10,18,.55)'; for (const [a, w] of [[12, 104], [188, 104], [364, 104]]) { g.beginPath(); g.roundRect(a, 10, w, 38, 6); g.fill(); }
  text(g, `lap ${lap} of ${LAPS}`, 22, 27, 12); text(g, clockText(Math.max(0, done || clock)), 22, 42, 12, 'left', '#ffd27a');
  text(g, `${Math.round(speed * 180)}`, 240, 36, 22, 'center'); text(g, 'km/h', 282, 42, 9, 'right');
  text(g, `place ${place} of 4`, 374, 27, 12); g.fillStyle = 'rgba(255,255,255,.3)'; g.fillRect(374, 34, 84, 6); g.fillStyle = burning ? '#fff' : '#ffb03a'; g.fillRect(374, 34, 84 * Math.max(0, nitro), 6);
  if (clock < 0) text(g, clock < -0.6 ? String(Math.min(3, Math.ceil((-clock - 0.4) / 0.6))) : 'go', 240, 130, 54, 'center');
  if (done) { text(g, place === 1 ? 'first!' : `finished ${place}.`, 240, 120, 40, 'center'); text(g, `best lap ${clockText(best)}, circle: garage`, 240, 146, 13, 'center'); }
  if (p.paused && p.drive) { g.fillStyle = 'rgba(8,10,18,.6)'; g.fillRect(0, 0, W, H); text(g, 'paused', 240, 130, 30, 'center'); text(g, 'start: go on     circle: garage', 240, 156, 13, 'center'); }
  if (p.radio) text(g, 'radio on', 468, 262, 11, 'right');
}
function garage(g: G, s: DeskState, now: number, skin: HTMLCanvasElement | undefined, many: number) {
  const p = s.psp, listens = s.pairs.includes('tune garage'), rows = [['track', p.track], ['weather', p.weather], ['car', p.car]] as const;
  g.fillStyle = 'rgba(8,10,18,.62)'; g.beginPath(); g.roundRect(20, 18, 270, 146, 8); g.fill();
  text(g, 'night road', 36, 44, 20);
  rows.forEach(([row, at], i) => {
    const y = 74 + i * 27, chosen = p.row % 3 === i;
    if (chosen) { g.fillStyle = 'rgba(255,255,255,.18)'; g.beginPath(); g.roundRect(28, y - 17, 254, 25, 5); g.fill(); }
    text(g, row, 36, y, 13);
    let left = 100;
    GARAGE[row].forEach((name, n) => { const free = has(name, s); text(g, free ? name : 'locked', left, y, 13, 'left', n === at ? '#ffb03a' : free ? '#fff' : 'rgba(255,255,255,.4)'); left += 62; });
  });
  text(g, 'cross: drive', 36, 153, 12, 'left', 'rgba(255,255,255,.8)');
  if (skin) {
    g.fillStyle = 'rgba(8,10,18,.62)'; g.beginPath(); g.roundRect(304, 96, 156, 68, 8); g.fill();
    cover(g, skin, 312, 104, 62, 52); text(g, 'car paint', 382, 118, 12); text(g, `photo ${(p.skin % many) + 1} of ${many}`, 382, 135, 11, 'left', 'rgba(255,255,255,.75)'); text(g, many > 1 ? 'square: next' : 'take more', 382, 151, 11, 'left', '#ffb03a');
  } else if (s.pairs.includes('photo paint')) {
    g.fillStyle = 'rgba(8,10,18,.62)'; g.beginPath(); g.roundRect(304, 96, 156, 68, 8); g.fill();
    text(g, 'Push the Cyber-shot\'s', 316, 116, 12); text(g, 'card in: its photos', 316, 133, 12); text(g, 'become paint and signs', 316, 150, 12);
  }
  if (listens) {
    // the microphone hears the buzzer
    const f = s.flipper.playing;
    g.fillStyle = 'rgba(8,10,18,.62)'; g.beginPath(); g.roundRect(304, 18, 156, 66, 8); g.fill();
    for (let i = 0; i < 16; i++) { const note = f?.notes[i], h = f && note != null ? 4 + note * 1.6 : 2; g.fillStyle = f && i === f.step ? '#fff' : '#ffb03a'; g.fillRect(316 + i * 8.4, 60 - h, 6, h); }
    text(g, f ? `hears: ${f.name}` : now - won.at < 4000 ? `new: ${won.name}` : 'listening', 316, 76, 12);
  } else if (p.info) { g.fillStyle = 'rgba(8,10,18,.62)'; g.fillRect(304, 18, 156, 44); text(g, 'Flipper knows tunes', 314, 36, 12); text(g, 'that open the rest', 314, 53, 12); }
}
const won = { name: '', at: -1e9 };
/** A tune was heard. Each opens something of its own, and one that the sampler made mixes a paint. */
export function heard(name: string, notes: (number | null)[]) {
  const what: Record<string, ['track' | 'weather' | 'car', number]> = { coast: ['track', 1], frost: ['track', 2], thunder: ['weather', 1], comet: ['car', 1] };
  const opens = what[name], { unlocked } = get().psp;
  won.name = opens ? name : 'a paint'; won.at = performance.now();
  if (opens) setPsp({ unlocked: [...new Set([...unlocked, name])], [opens[0]]: opens[1] });
  else setPsp({ paint: notes.reduce<number>((sum, n, i) => sum + (n ?? 0) * (i + 1), 0) % PAINTS.length });
  deviceSound(chime, 0.5, 1.4);
}

function post(g: G, track: number, x_: number, y: number, u: number, storm: boolean) {
  if (track === 0) { g.fillStyle = '#20202a'; g.fillRect(x_ - u * 0.012, y - u * 0.75, u * 0.024, u * 0.75); g.fillRect(x_ - u * 0.1, y - u * 0.76, u * 0.2, u * 0.02); g.fillStyle = storm ? '#cfd6ea' : '#ffe08a'; g.beginPath(); g.arc(x_, y - u * 0.74, u * 0.035, 0, 7); g.fill(); return; }
  if (track === 1) { g.strokeStyle = '#7a5636'; g.lineWidth = u * 0.045; g.beginPath(); g.moveTo(x_, y); g.quadraticCurveTo(x_ + u * 0.03, y - u * 0.4, x_ + u * 0.1, y - u * 0.7); g.stroke(); g.strokeStyle = '#2d7a52'; g.lineWidth = u * 0.05; for (const a of [-2.9, -2.2, -1.2, -0.4, 0.2]) { g.beginPath(); g.moveTo(x_ + u * 0.1, y - u * 0.7); g.quadraticCurveTo(x_ + u * (0.1 + Math.cos(a) * 0.14), y - u * (0.78 - Math.sin(a) * 0.05), x_ + u * (0.1 + Math.cos(a) * 0.26), y - u * (0.62 - Math.sin(a) * 0.14)); g.stroke(); } return; }
  g.fillStyle = '#5b4030'; g.fillRect(x_ - u * 0.02, y - u * 0.12, u * 0.04, u * 0.12);
  for (const [k, w] of [[0.1, 0.2], [0.27, 0.16], [0.44, 0.11]]) { g.fillStyle = '#2f5b4a'; g.beginPath(); g.moveTo(x_ - u * w, y - u * k); g.lineTo(x_, y - u * (k + 0.3)); g.lineTo(x_ + u * w, y - u * k); g.fill(); g.fillStyle = '#f4f8fb'; g.beginPath(); g.moveTo(x_ - u * w * 0.4, y - u * (k + 0.18)); g.lineTo(x_, y - u * (k + 0.3)); g.lineTo(x_ + u * w * 0.4, y - u * (k + 0.18)); g.fill(); }
}
/** A photo on two legs beside the road. */
function billboard(g: G, photo: HTMLCanvasElement, x_: number, y: number, u: number) {
  const w = u * 0.98, h = w * 0.56, top = y - u * 0.92;
  g.fillStyle = '#2b2a33'; for (const a of [-0.34, 0.3]) g.fillRect(x_ + a * w, top + h, w * 0.045, y - top - h);
  g.fillStyle = '#efeae0'; g.fillRect(x_ - w / 2 - w * 0.025, top - w * 0.025, w * 1.05, h + w * 0.05);
  cover(g, photo, x_ - w / 2, top, w, h);
}
/** A ramp or a stack of crates, as drawn on the 3DS. */
function block(g: G, kind: Hurdle['kind'], x_: number, y: number, w: number, down: boolean) {
  if (kind === 'ramp') {
    g.fillStyle = '#ffb03a'; g.beginPath(); g.moveTo(x_ - w * 0.62, y); g.lineTo(x_ + w * 0.62, y); g.lineTo(x_ + w * 0.5, y - w * 0.4); g.lineTo(x_ - w * 0.5, y - w * 0.4); g.fill();
    g.strokeStyle = '#fff'; g.lineWidth = Math.max(1, w * 0.05); for (const k of [0.1, 0.24]) { g.beginPath(); g.moveTo(x_ - w * 0.22, y - w * k); g.lineTo(x_, y - w * (k + 0.12)); g.lineTo(x_ + w * 0.22, y - w * k); g.stroke(); }
    return;
  }
  for (const [a, b] of down ? [[-0.8, 0], [0.1, 0], [0.6, 0]] : [[-0.5, 0], [0, 0], [-0.25, 0.5]]) { g.fillStyle = '#a9713c'; g.fillRect(x_ + a * w, y - (b + 0.5) * w, w * 0.47, w * 0.47); g.strokeStyle = '#5f3c1c'; g.lineWidth = Math.max(1, w * 0.04); g.strokeRect(x_ + a * w, y - (b + 0.5) * w, w * 0.47, w * 0.47); g.beginPath(); g.moveTo(x_ + a * w, y - b * w); g.lineTo(x_ + (a + 0.47) * w, y - (b + 0.5) * w); g.stroke(); }
}
/** A car from behind, `w` wide. The first kind is a small hatchback, the second a low sports car. */
function car(g: G, x_: number, y: number, w: number, color: string, kind: number, lean: number, fire = false, brakes = false, skin?: HTMLCanvasElement) {
  g.save(); g.translate(x_, y); g.rotate(lean); const u = w / 100;
  g.fillStyle = 'rgba(0,0,0,.35)'; g.beginPath(); g.ellipse(0, 0, 52 * u, 6 * u, 0, 0, 7); g.fill();
  g.fillStyle = '#121218'; for (const a of [-44, 28]) { g.beginPath(); g.roundRect(a * u, -18 * u, 16 * u, 19 * u, 3 * u); g.fill(); }
  const roof = kind ? 46 : 60;
  g.fillStyle = color; g.beginPath(); g.roundRect(-48 * u, -36 * u, 96 * u, 27 * u, 7 * u); g.fill();
  g.beginPath(); g.moveTo(-38 * u, -34 * u); g.lineTo(-27 * u, -roof * u); g.lineTo(27 * u, -roof * u); g.lineTo(38 * u, -34 * u); g.fill();
  if (skin) {
    g.save(); g.beginPath(); g.roundRect(-48 * u, -36 * u, 96 * u, 27 * u, 7 * u); g.moveTo(-38 * u, -34 * u); g.lineTo(-27 * u, -roof * u); g.lineTo(27 * u, -roof * u); g.lineTo(38 * u, -34 * u); g.clip();
    cover(g, skin, -48 * u, -roof * u, 96 * u, (roof - 9) * u); g.restore();
  }
  g.fillStyle = 'rgba(0,0,0,.22)'; g.fillRect(-48 * u, -19 * u, 96 * u, 9 * u);
  g.fillStyle = '#1d2b3a'; g.beginPath(); g.moveTo(-31 * u, -36 * u); g.lineTo(-23 * u, -(roof - 5) * u); g.lineTo(23 * u, -(roof - 5) * u); g.lineTo(31 * u, -36 * u); g.fill(); g.fillStyle = 'rgba(255,255,255,.25)'; g.beginPath(); g.moveTo(-8 * u, -36 * u); g.lineTo(0, -(roof - 5) * u); g.lineTo(9 * u, -(roof - 5) * u); g.lineTo(2 * u, -36 * u); g.fill();
  g.fillStyle = brakes ? '#ff4a3a' : '#b3201c'; if (kind) g.fillRect(-43 * u, -31 * u, 86 * u, 4 * u); else for (const a of [-44, 32]) g.fillRect(a * u, -32 * u, 12 * u, 8 * u);
  if (kind) { g.fillStyle = color; g.fillRect(-46 * u, -45 * u, 92 * u, 4 * u); g.fillRect(-34 * u, -43 * u, 4 * u, 9 * u); g.fillRect(30 * u, -43 * u, 4 * u, 9 * u); }
  g.fillStyle = '#ece8dc'; g.fillRect(-12 * u, -20 * u, 24 * u, 7 * u);
  if (fire) for (const a of [-22, 22]) { g.fillStyle = '#ffb03a'; g.beginPath(); g.moveTo((a - 5) * u, -8 * u); g.lineTo(a * u, (10 + Math.random() * 10) * u); g.lineTo((a + 5) * u, -8 * u); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(a * u, -7 * u, 3 * u, 0, 7); g.fill(); }
  g.restore();
}
