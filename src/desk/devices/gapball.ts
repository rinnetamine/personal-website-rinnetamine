/** Gap ball: one ball, two screens, and the desk between them. Alone, the Switch plays against the desk. */
import { deviceSound } from '../audio';
import { get, setLite, type DeskState } from '../store';
import { beep, deny, horn, knock, whirr } from '../sounds';
import { down as pspKeys } from './psp';
import { down as liteKeys } from './switch';

type G = CanvasRenderingContext2D;
const PADDLE = 0.24, TO_WIN = 5;
/** Along the field: the Switch reaches from 0 to 1, then comes the gap, and the PSP takes the last stretch. Alone there is only a short strip of desk behind an open edge. */
let slip = 0, u = 0.5, v = 0.5, du = 0.6, dv = 0.2, wait = 1, spark = 0, clock = 0;
export const paddles: [number, number] = [0.5, 0.5];
/** Seconds since someone moved this paddle. The desk takes over one that nobody holds. */
const idle: [number, number] = [99, 99];
const paired = (s: DeskState) => s.pairs.includes('gap ball');
/** How wide the gap is, seen from a screen that is 1 long. */
const gapOf = (s: DeskState) => (paired(s) ? 0.35 : 0.3);
export const long = (s = get()) => (paired(s) ? 2 : 1) + gapOf(s);
/** How the two lie: beside each other or one above the other, and whether the PSP comes first. */
export function lie(s = get()) {
  if (!paired(s)) return { tall: false, turned: false };
  const [ax, ay] = s.at.switch, [bx, by] = s.at.psp, dx = (bx - ax) / 189, dy = (by - ay) / 82, tall = Math.abs(dy) > Math.abs(dx);
  return { tall, turned: tall ? dy < 0 : dx < 0 };
}
const speaker = (make: () => Float32Array, loudness: number, rate: number) => { const { volume, phones } = get().lite; if (volume) deviceSound(make, loudness * (volume / 5) * (phones ? 0.4 : 1), rate); };
export const where = () => ({ u, v, du, dv, paddles: [...paddles], idle: [...idle] });
export function serve(to = Math.random() < 0.5 ? -1 : 1) { const s = get(); u = long(s) / 2; v = 0.5; du = to * 0.55; dv = (Math.random() - 0.5) * 0.7; wait = 0.9; }
/** A finger puts a paddle where it is. */
export const put = (side: 0 | 1, at: number) => { paddles[side] = Math.min(1 - PADDLE / 2, Math.max(PADDLE / 2, at)); idle[side] = 0; };
/** Two people at one keyboard: W and S move the paddle of the Switch, I and K that of the PSP. */
const typed = new Set<string>();
export function listen() {
  const press = (e: KeyboardEvent) => { const key = e.key.toLowerCase(); if ('wsik'.includes(key) && key.length === 1 && !e.ctrlKey && !e.metaKey) { if (e.type === 'keydown') typed.add(key); else typed.delete(key); } };
  addEventListener('keydown', press); addEventListener('keyup', press);
  return () => { removeEventListener('keydown', press); removeEventListener('keyup', press); typed.clear(); };
}
function hand(side: 0 | 1, dt: number, s: DeskState) {
  const keys = side ? pspKeys : liteKeys, stick = side ? 0 : -s.lite.left[1], back = (keys.has('up') || keys.has('left') || typed.has(side ? 'i' : 'w') ? 1 : 0), on = (keys.has('down') || keys.has('right') || typed.has(side ? 'k' : 's') ? 1 : 0);
  const way = on - back + (Math.abs(stick) > 0.2 ? stick : 0);
  if (way) { put(side, paddles[side] + way * dt * 1.35); return; }
  idle[side] += dt;
  // The desk plays well, but not perfectly: it only looks up once the ball comes, is a little slow, and aims worse the faster the ball is.
  if (idle[side] < 2.5) return;
  const comes = side ? du > 0 : du < 0, want = comes ? v + slip * Math.abs(du) : 0.5, most = dt * (0.62 + 0.12 * s.lite.pace), by = want - paddles[side];
  paddles[side] = Math.min(1 - PADDLE / 2, Math.max(PADDLE / 2, paddles[side] + Math.max(-most, Math.min(most, by))));
}
function step(dt: number, s: DeskState) {
  const end = long(s), alone = !paired(s);
  clock += dt; spark = Math.max(0, spark - dt * 3);
  hand(0, dt, s); hand(1, dt, s);
  if ((wait -= dt) > 0) return;
  const fast = 0.75 + 0.25 * s.lite.pace, was = u;
  u += du * fast * dt; v += dv * fast * dt;
  if (v < 0.03 || v > 0.97) { dv = Math.abs(dv) * (v < 0.5 ? 1 : -1); v = Math.min(0.97, Math.max(0.03, v)); if (u < 1 || u > 1 + gapOf(s)) speaker(beep, 0.2, 0.5); }
  if ((was < 1) !== (u < 1) || (!alone && (was < end - 1) !== (u < end - 1))) speaker(whirr, 0.3, du > 0 ? 1.7 : 1.4);
  for (const side of [0, 1] as const) {
    const line = side ? end - 0.05 : 0.05;
    if (side ? du < 0 || u < line || was > line + 0.03 : du > 0 || u > line || was < line - 0.03) continue;
    const off = (v - paddles[side]) / (PADDLE / 2 + 0.03);
    if (Math.abs(off) > 1) continue;
    u = line; du = Math.min(1.5, Math.abs(du) * 1.09) * (side ? -1 : 1); dv = off * 0.8; spark = 1; slip = (Math.random() - 0.5) * 0.5; speaker(knock, 0.5, side ? 1.5 : 1.8);
    setLite({ rally: !get().lite.rally });
  }
  if (u < -0.04 || u > end + 0.04) {
    const [a, b] = get().lite.points, mine = u > 1, points: [number, number] = mine ? [a + 1, b] : [a, b + 1];
    speaker(mine ? horn : deny, 0.4, mine ? 1.3 : 0.8);
    setLite({ points }); serve(mine ? -1 : 1);
    if (Math.max(...points) >= TO_WIN) wait = 3;
    if (Math.max(...points) > TO_WIN) setLite({ points: mine ? [1, 0] : [0, 1] });
  }
}
let ticked = 0;
export function tick(s: DeskState, now: number) {
  let left = Math.min(0.12, Math.max(0, (now - ticked) / 1000));
  ticked = now;
  if (s.lite.paused) return;
  for (; left > 1e-4; left -= 0.01) step(Math.min(left, 0.01), get());
}
/** One screen's part of the field. The ball leaves it at the edge that looks at the other device. */
export function draw(g: G, w: number, h: number, side: 0 | 1, s: DeskState) {
  const { tall, turned } = lie(s), end = long(s), from = side ? end - 1 : 0, back = turned, { points, paused } = s.lite;
  const spot = (a: number, b: number): [number, number] => { const along = back ? 1 - (a - from) : a - from; return tall ? [b * w, along * h] : [along * w, b * h]; };
  const size = Math.min(w, h), won = Math.max(...points) >= TO_WIN;
  g.fillStyle = side ? '#3a2352' : '#143c4a'; g.fillRect(0, 0, w, h);
  g.strokeStyle = 'rgba(255,255,255,.13)'; g.lineWidth = size * 0.012;
  const inner = spot(from + (side ? 0 : 1), 0.5); g.beginPath(); g.arc(...inner, size * 0.3, 0, 7); g.stroke();
  g.font = `700 ${size * 0.34}px Inter, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = 'rgba(255,255,255,.18)'; g.fillText(String(points[side]), ...spot(from + 0.5, 0.5));
  g.fillStyle = side ? '#ffb03a' : '#5fe0c8';
  const [px, py] = spot(side ? end - 0.035 : 0.035, paddles[side]), thick = size * 0.045, tallness = PADDLE * (tall ? w : h);
  g.beginPath(); if (tall) g.roundRect(px - tallness / 2, py - thick / 2, tallness, thick, thick / 2); else g.roundRect(px - thick / 2, py - tallness / 2, thick, tallness, thick / 2); g.fill();
  for (let i = 5; i >= 0; i--) { const at = spot(u - du * i * 0.022, v - dv * i * 0.022); g.globalAlpha = i ? 0.35 - i * 0.055 : 1; g.fillStyle = i ? '#fff' : '#fff8d8'; g.beginPath(); g.arc(...at, size * (0.032 - i * 0.003 + (i ? 0 : spark * 0.01)), 0, 7); g.fill(); }
  g.globalAlpha = 1;
  // The whole field in small, because in hand the other half cannot be seen.
  const m = w * 0.36, x0 = (w - m) / 2, y0 = h * 0.045, k = m / end, on = (a: number) => x0 + (turned && !tall ? end - a : a) * k;
  g.fillStyle = 'rgba(0,0,0,.35)'; g.beginPath(); g.roundRect(x0 - 6, y0 - 4, m + 12, h * 0.05 + 8, 6); g.fill(); g.fillStyle = '#5fe0c8'; g.fillRect(Math.min(on(0), on(1)), y0 + h * 0.025 - 1.5, k, 3); if (end > 2) { g.fillStyle = '#ffb03a'; g.fillRect(Math.min(on(end - 1), on(end)), y0 + h * 0.025 - 1.5, k, 3); }
  g.fillStyle = '#fff'; g.beginPath(); g.arc(on(Math.max(0, Math.min(end, u))), y0 + h * 0.025, 4.500, 0, 7); g.fill();
  g.font = `600 ${size * 0.055}px Inter, sans-serif`; g.fillStyle = '#fff';
  const line = paused ? 'paused' : won ? (points[side] >= TO_WIN ? 'you won this one' : 'the other side won') : idle[side] > 2.5 ? (side ? 'the desk plays here. up and down: take over' : 'the desk plays here. up and down, or touch: take over') : '';
  if (line) g.fillText(line, w / 2, h * 0.86);
}
serve(1);
