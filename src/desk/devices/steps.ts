/** Step beat: the pattern that runs becomes a game. A note that is missed stays silent for one bar, and then comes back. */
import { deviceSound } from '../audio';
import { on } from '../bus';
import { keyToSemitones, STEPS } from '../pattern';
import { get, set, setLite, type DeskState } from '../store';
import { KIT, leaf, pin } from '../sounds';

type G = CanvasRenderingContext2D;
/** Which of the four lanes a sound of the sampler falls into: low drums, snare and clap, the light ones, and everything with a pitch. */
export const laneOf = (slot: number) => (slot < 8 ? 3 : slot === 8 || slot === 13 ? 0 : slot < 11 ? 1 : 2);
const COLOURS = ['#ef5d60', '#ffd35c', '#5fc6b4', '#8fa8ff'], NAMES = ['Y  left', 'B  down', 'X  up', 'A  right'];
/** How far from its moment a press still counts, in steps. */
const LATE = 1.1, AHEAD = 10;
export interface Note { at: number; lane: number; slots: number[]; done: 'hit' | 'miss' | null }
let notes: Note[] = [], bar = 0, step = 0, struck = 0, timer: ReturnType<typeof setTimeout> | undefined, pops: { lane: number; at: number; good: boolean }[] = [];
/** Notes that sit out, and the step from which they are back. */
let out = new Map<string, number>(), begun = false;
const share = () => { const rests = [...out.keys()]; if (rests.join() !== get().rests.join()) set({ rests }); };
/** The moment now, in steps since the game began. */
const now_ = (at = performance.now()) => bar * STEPS + step + Math.min(1.5, (at - struck) / (15000 / get().bpm));
/** What falls towards the line within a bar: one note for each lane and step, whatever sounds together. */
function chart(n: number): Note[] {
  const { patterns, pattern } = get(), all: Note[] = [];
  for (let s = 0; s < STEPS; s++) for (let lane = 0; lane < 4; lane++) {
    const slots = patterns[pattern].flatMap((row, slot) => (row[s] !== null && laneOf(slot) === lane && !((out.get(`${slot}.${s}`) ?? 0) > n * STEPS + s) ? [slot] : []));
    if (slots.length) all.push({ at: n * STEPS + s, lane, slots, done: null });
  }
  return all;
}
/** Too many notes for four fingers: two in one step stay, more do not, and nobody has to press two steps in a row in one lane. */
const thin = (all: Note[]) => all.filter((n, i) => all.slice(0, i).filter((o) => o.at === n.at).length < 2 && !all.some((o) => o.lane === n.lane && o.at === n.at - 1 && o.at % 2 === 0));
let sheet = '';
function strike(at: number) {
  if (at < step || !begun) {
    if (begun) bar++;
    begun = true;
    notes = [...notes.filter((n) => n.at >= bar * STEPS - 4 && n.at < bar * STEPS), ...thin(chart(bar)), ...thin(chart(bar + 1))];
  }
  step = at; struck = performance.now();
  const { pattern, patterns } = get(), now = `${pattern}`;
  if (sheet !== now) { sheet = now; notes = [...notes.filter((n) => n.at < bar * STEPS + step), ...thin(chart(bar)).filter((n) => n.at >= bar * STEPS + step), ...thin(chart(bar + 1))]; }
  const t = bar * STEPS + step, { held, lite } = get();
  for (const [key, until] of out) if (t >= until) out.delete(key);
  for (const n of notes) {
    if (n.done) continue;
    // Out of hand nobody can press, so the desk plays along.
    if (held !== 'switch' && n.at <= t) good(n);
    else if (n.at < t - LATE) {
      n.done = 'miss'; pops.push({ lane: n.lane, at: performance.now(), good: false });
      n.slots.forEach((slot) => out.set(`${slot}.${n.at % STEPS}`, n.at + STEPS + 1));
      notes = notes.filter((o) => o.lane !== n.lane || o.at !== n.at + STEPS);
      setLite({ miss: get().lite.miss + 1, streak: 0 });
    }
  }
  share();
  if (lite.run && !get().playing) patterns[pattern].forEach((row, slot) => { const key = row[at]; if (key !== null && !out.has(`${slot}.${at}`)) speaker(KIT[slot], 0.5, 2 ** (keyToSemitones(key) / 12)); });
}
const speaker = (make: () => Float32Array, level: number, rate: number) => { const { volume, phones } = get().lite; if (volume) deviceSound(make, level * (volume / 5) * (phones ? 0.4 : 1), rate); };
function good(n: Note) { n.done = 'hit'; pops.push({ lane: n.lane, at: performance.now(), good: true }); pops = pops.slice(-8); const { lite } = get(); setLite({ good: lite.good + 1, streak: lite.streak + 1 }); }
/** A press in a lane: the nearest note that is due counts. */
export function hit(lane: number) {
  const t = now_(), near = notes.filter((n) => n.lane === lane && !n.done && Math.abs(n.at - t) <= LATE + 0.4).sort((a, b) => Math.abs(a.at - t) - Math.abs(b.at - t))[0];
  if (near) { good(near); speaker(pin, 0.3, [0.5, 0.67, 0.84, 1][lane]); } else { pops.push({ lane, at: performance.now(), good: false }); setLite({ stray: get().lite.stray + 1, streak: 0 }); speaker(leaf, 0.4, 0.8 + lane * 0.1); }
}
export const chartNow = () => ({ notes, now: now_(), out: [...out.keys()] });
/** Starts over. With the sampler its beat leads, and alone the Switch counts by itself. */
let deaf: (() => void) | null = null;
export function play(run: boolean) {
  clearTimeout(timer); deaf?.(); deaf = null; notes = []; bar = 0; step = 0; begun = false; out = new Map(); pops = []; struck = performance.now(); sheet = '';
  share();
  if (!run) return;
  deaf = on('beat', (beat) => strike(beat.step));
  const next = (n: number) => { if (!get().playing) strike(n % STEPS); timer = setTimeout(next, 15000 / get().bpm, get().playing ? 0 : n + 1); };
  next(0);
}
export function draw(g: G, s: DeskState, now: number) {
  const { good: ok, miss, streak, run } = s.lite, t = now_(now), line = 548, wide = 34, lanes = [70, 134, 198, 262];
  g.fillStyle = '#1d1b3a'; g.fillRect(0, 0, 640, 360);
  const pulse = Math.max(0, 1 - ((t % 4) + 4) % 4), warm = Math.min(1, streak / 24); g.fillStyle = `rgba(${90 + warm * 120},70,${160 - warm * 60},${0.12 + pulse * 0.12})`; g.fillRect(0, 0, 640, 360);
  g.textBaseline = 'middle';
  lanes.forEach((y, lane) => {
    g.fillStyle = 'rgba(255,255,255,.06)'; g.beginPath(); g.roundRect(20, y - 27, 600, 54, 10); g.fill();
    const pop = pops.filter((p) => p.lane === lane).at(-1), age = pop ? (now - pop.at) / 260 : 1;
    g.strokeStyle = COLOURS[lane]; g.lineWidth = 3; g.beginPath(); g.arc(line, y, 21 + (age < 1 ? (1 - age) * 7 : 0), 0, 7); g.stroke();
    if (age < 1) { g.globalAlpha = 1 - age; g.fillStyle = pop!.good ? COLOURS[lane] : '#8b8794'; g.beginPath(); g.arc(line, y, 21, 0, 7); g.fill(); g.globalAlpha = 1; }
    g.font = '600 13px Inter, sans-serif'; g.textAlign = 'right'; g.fillStyle = 'rgba(255,255,255,.75)'; g.fillText(NAMES[lane], 626, y + 33 - 6);
  });
  for (let beat = Math.ceil(t / 4) * 4; beat < t + AHEAD; beat += 4) { g.fillStyle = 'rgba(255,255,255,.14)'; g.fillRect(line - (beat - t) * 50, 43, 2, 246); }
  for (const n of notes) {
    if (n.done === 'hit' || n.at - t > AHEAD + 1) continue;
    const x = line - (n.at - t) * 50; if (x > 660 || x < 0) continue;
    g.globalAlpha = n.done ? 0.25 : 1; g.fillStyle = COLOURS[n.lane]; g.beginPath(); g.roundRect(x - wide / 2, lanes[n.lane] - 16, wide, 32, 9); g.fill(); g.fillStyle = 'rgba(255,255,255,.45)'; g.fillRect(x - wide / 2 + 6, lanes[n.lane] - 11, wide - 12, 4); g.globalAlpha = 1;
  }
  g.textAlign = 'left'; g.fillStyle = '#fff'; g.font = '700 20px Inter, sans-serif'; g.fillText(`${ok} hit`, 24, 22); g.fillStyle = '#c9c4e6'; g.fillText(`${miss} missed`, 124, 22);
  g.textAlign = 'right'; g.fillStyle = streak > 7 ? '#ffd35c' : '#c9c4e6'; g.fillText(`${streak} in a row`, 616, 22);
  g.textAlign = 'center'; g.font = '600 15px Inter, sans-serif'; g.fillStyle = '#fff';
  const silent = out.size;
  g.fillText(!run ? 'plus: start' : silent ? `${silent} ${silent === 1 ? 'note sits' : 'notes sit'} out for a bar` : s.pairs.includes('rhythm game') ? 'the pattern of the sampler' : 'press as the notes reach the rings', 320, 316);
}
