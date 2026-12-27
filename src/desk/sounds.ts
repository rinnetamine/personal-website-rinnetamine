// Every sound on the desk, computed as plain samples. No audio files.
export const RATE = 44100;
const TAU = Math.PI * 2;

let seed = 1;
const noise = () => {
  seed = (seed * 48271) % 2147483647;
  return (seed / 2147483647) * 2 - 1;
};
const fall = (t: number, length: number) => Math.exp(-t / length);

function make(seconds: number, sample: (t: number) => number) {
  const out = new Float32Array(Math.round(seconds * RATE));
  const fade = 0.005 * RATE;
  for (let i = 0; i < out.length; i++) out[i] = sample(i / RATE) * Math.min(1, (out.length - i) / fade);
  return out;
}
function level(data: Float32Array, peak: number) {
  let max = 0;
  for (const v of data) max = Math.max(max, Math.abs(v));
  return max ? data.map((v) => (v / max) * peak) : data;
}
/** A struck object: each partial is [frequency, decay in seconds, loudness]. */
const struck = (seconds: number, partials: number[][], grit = 0.3, delay = 0) =>
  make(seconds, (t) => {
    if (t < delay) return 0;
    const s = t - delay;
    return partials.reduce((sum, [f, d, a]) => sum + Math.sin(TAU * f * s) * fall(s, d) * a, noise() * fall(s, 0.0015) * grit);
  });
const mix = (a: Float32Array, b: Float32Array) => a.map((v, i) => v + (b[i] ?? 0));
/** White noise with the lows taken out. `bright` 1 keeps only the top. */
function hiss(seconds: number, decay: number, bright: number) {
  let last = 0;
  return make(seconds, (t) => {
    const n = noise();
    const v = n - last * bright;
    last = n;
    return v * fall(t, decay);
  });
}

// Desk objects
export const lampClick = (on: boolean) =>
  level(
    mix(
      struck(0.16, [[on ? 1900 : 1500, 0.004, 0.5], [3700, 0.003, 0.4]], 0.4),
      struck(0.16, [[210, 0.02, 0.6], [on ? 2600 : 2100, 0.006, 0.9], [4900, 0.004, 0.5]], 0.6, 0.022),
    ),
    0.7,
  );
export const knock = (n: number) => {
  const p = 1 + n * 0.13;
  return level(struck(0.2, [[260 * p, 0.03, 1], [690 * p, 0.018, 0.6], [1370 * p, 0.01, 0.4], [2900 * p, 0.005, 0.3]], 0.5), 0.85);
};

// Drums
const kick = (top: number, decay: number) => {
  let phase = 0;
  return make(decay * 4, (t) => {
    phase += (46 + top * fall(t, 0.028)) / RATE;
    return Math.tanh(1.7 * Math.sin(TAU * phase) * fall(t, decay)) + noise() * fall(t, 0.002) * 0.15;
  });
};
const snare = (size: number) => mix(hiss(0.3, 0.075 * size, 0.6), struck(0.3, [[186, 0.05, 0.7], [331, 0.03, 0.4]], 0.2));
const clap = () => {
  const h = hiss(0.3, 0.09, 0.7);
  return h.map((v, i) => {
    const t = i / RATE;
    return t < 0.03 ? v * (1 - ((t * 100) % 1)) : v * 0.9;
  });
};
const tom = (f: number) => {
  let phase = 0;
  return make(0.4, (t) => {
    phase += (f * (1 + 0.5 * fall(t, 0.03))) / RATE;
    return Math.sin(TAU * phase) * fall(t, 0.11);
  });
};
const zap = () => {
  let phase = 0;
  return make(0.25, (t) => {
    phase += (90 + 2400 * fall(t, 0.03)) / RATE;
    return Math.sin(TAU * phase) * fall(t, 0.07);
  });
};
const kit = () => [
  level(kick(170, 0.13), 0.95), level(kick(90, 0.08), 0.7),
  level(struck(0.12, [[1720, 0.012, 1], [510, 0.02, 0.6]], 0.5), 0.55), level(snare(1), 0.75), level(snare(0.5), 0.28), level(clap(), 0.65),
  level(hiss(0.09, 0.016, 0.97), 0.34), level(hiss(0.07, 0.011, 0.97), 0.17), level(hiss(0.32, 0.085, 0.97), 0.28),
  level(tom(82), 0.8), level(tom(118), 0.8), level(tom(164), 0.8),
  level(hiss(0.12, 0.035, 0.9), 0.22), level(struck(0.35, [[562, 0.08, 1], [845, 0.07, 0.8]], 0.2), 0.45),
  level(hiss(1.3, 0.35, 0.9), 0.4), level(zap(), 0.6),
];
/** The same kit through a worse machine: slower, with fewer bits and samples. */
const worn = (hit: Float32Array) =>
  make((hit.length / RATE) * 1.22, (t) => {
    const at = Math.floor((t * RATE) / 1.22 / 5) * 5;
    return Math.round((hit[at] ?? 0) * 14) / 14;
  });
const wood = (k: number) => {
  const f = 190 * 2 ** (k / 5);
  return level(k % 2 ? struck(0.3, [[f, 0.05, 1], [f * 2.76, 0.02, 0.4]], 0.3) : struck(0.5, [[f * 2, 0.12, 1], [f * 5.4, 0.05, 0.35], [f * 8.9, 0.03, 0.2]], 0.2), 0.55);
};
const blip = (k: number) => {
  const f = 160 * 2 ** (k / 6);
  return level(make(0.16, (t) => Math.sin(TAU * f * t + (1 + (k % 4) * 1.6) * Math.sin(TAU * f * (1.5 + (k % 3)) * t)) * fall(t, 0.04)), 0.45);
};

// Notes. Each is tuned to A, so every slot is in key with the others.
const bass = () => level(make(0.9, (t) => Math.tanh(1.8 * (Math.sin(TAU * 55 * t) + 0.35 * Math.sin(TAU * 110 * t) * fall(t, 0.12))) * fall(t, 0.28) * Math.min(1, t * 300)), 0.6);
// Stacked fifths have no third, so the chord fits wherever the scale moves it.
const keys = () =>
  level(
    make(2.4, (t) =>
      [220, 330, 495].reduce((s, f, i) => s + Math.sin(TAU * f * t + 1.1 * fall(t, 0.25) * Math.sin(TAU * f * 2 * t)) * (1 - i * 0.22), 0) *
      fall(t, 0.75) * Math.min(1, t * 200) * (1 + 0.12 * Math.sin(TAU * 5 * t))),
    0.58,
  );
const pluck = () => {
  const loop = Array.from({ length: Math.round(RATE / 220) }, noise);
  let i = 0;
  return level(
    make(1.3, () => {
      const next = (i + 1) % loop.length;
      const v = loop[i];
      loop[i] = (v + loop[next]) * 0.4975;
      i = next;
      return v;
    }),
    0.75,
  );
};
const bell = () => level(make(2, (t) => Math.sin(TAU * 440 * t + 2.2 * fall(t, 0.3) * Math.sin(TAU * 1540 * t)) * fall(t, 0.5)), 0.5);
const reed = () => level(make(0.7, (t) => (Math.sin(TAU * 220 * t) + Math.sin(TAU * 660 * t) / 3 + Math.sin(TAU * 1100 * t) / 5) * Math.min(1, t * 90) * fall(t, 0.3)), 0.4);
const sub = () => level(make(1.2, (t) => Math.sin(TAU * 110 * t + 3 * fall(t, 0.09) * Math.sin(TAU * 110 * t)) * fall(t, 0.35)), 0.6);

export type Clip = { data: Float32Array; /** start and length in seconds */ slices: [number, number][] };
const single = (data: Float32Array): Clip => ({ data, slices: [[0, data.length / RATE]] });
const chain = (hits: Float32Array[]): Clip => {
  const data = new Float32Array(hits.reduce((n, h) => n + h.length, 0));
  let at = 0;
  const slices = hits.map((h): [number, number] => {
    data.set(h, at);
    at += h.length;
    return [(at - h.length) / RATE, h.length / RATE];
  });
  return { data, slices };
};
/** Slots 1 to 6 are notes and 9 to 12 are kits. The rest start empty, for recording. */
export function factorySlots(): (Clip | null)[] {
  const hits = kit();
  const sixteen = Array.from({ length: 16 }, (_, k) => k);
  return [
    ...[bass, keys, pluck, bell, reed, sub].map((f) => single(f())), null, null,
    chain(hits), chain(hits.map(worn)), chain(sixteen.map(wood)), chain(sixteen.map(blip)), null, null, null, null,
  ];
}
