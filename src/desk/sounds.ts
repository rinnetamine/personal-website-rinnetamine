/** Every sound on the desk, written sample by sample. Pitched sounds are all tuned to A. */
export const RATE = 44100;
const TAU = Math.PI * 2;

const render = (seconds: number, sample: (t: number) => number, peak = 0.9) => {
  const out = new Float32Array(Math.floor(seconds * RATE));
  let max = 0;
  for (let i = 0; i < out.length; i++) max = Math.max(max, Math.abs((out[i] = sample(i / RATE))));
  const fade = RATE * 0.008;
  for (let i = 0; i < out.length; i++) out[i] *= (peak / max) * Math.min(1, (out.length - i) / fade);
  return out;
};

const noise = (seed: number) => {
  let s = seed;
  return () => ((s = (s * 16807) % 2147483647) / 1073741823.5) - 1;
};
const highpassed = (seed: number, k = 1) => {
  const next = noise(seed);
  let last = 0;
  return () => {
    const now = next();
    const out = now - last * k;
    last = now;
    return out;
  };
};
const attack = (t: number, seconds: number) => Math.min(1, t / seconds);
const partials = (t: number, hz: number, count: number, decay: (h: number) => number, skip = 1) => {
  let sum = 0;
  for (let h = 1; h <= count; h += skip) sum += (Math.sin(TAU * hz * h * t) / h) * Math.exp(-t * decay(h));
  return sum;
};
const modes = (t: number, list: [hz: number, level: number, decay: number][]) =>
  list.reduce((sum, [hz, level, decay]) => sum + level * Math.sin(TAU * hz * t) * Math.exp(-t * decay), 0);

const metal = (t: number) =>
  [2050, 3067, 3691, 5313, 6457, 8011].reduce((sum, hz) => sum + Math.sign(Math.sin(TAU * hz * t)), 0) / 6;
const hat = (seconds: number, decay: number, seed: number) => {
  const hiss = highpassed(seed);
  let last = 0;
  return render(seconds, (t) => {
    const m = metal(t);
    const bright = m - last;
    last = m;
    return (hiss() * 0.7 + bright * 0.5) * Math.exp(-t * decay);
  }, 0.5);
};

const kick = () => {
  const click = highpassed(7);
  return render(0.42, (t) =>
    Math.tanh(1.8 * Math.sin(TAU * (48 * t + 5.2 * (1 - Math.exp(-t * 28)))) * Math.exp(-t * 8)) + click() * 0.25 * Math.exp(-t * 500));
};
const snare = () => {
  const hiss = highpassed(11, 0.8);
  return render(0.28, (t) => hiss() * 0.55 * Math.exp(-t * 19) + modes(t, [[186, 0.8, 24], [331, 0.4, 32]]), 0.8);
};
const clap = () => {
  const hiss = highpassed(23, 0.6);
  return render(0.3, (t) => {
    const burst = t < 0.03 ? Math.exp(-(t % 0.01) * 320) : Math.exp(-(t - 0.03) * 20);
    return hiss() * burst;
  }, 0.65);
};
const shaker = () => {
  const hiss = highpassed(31);
  return render(0.11, (t) => hiss() * Math.sin(Math.PI * Math.min(1, t / 0.1)) ** 2, 0.3);
};

const flute = () => {
  const breath = noise(41);
  return render(0.7, (t) => {
    const phase = TAU * 440 * t + 0.25 * Math.sin(TAU * 5.2 * t) * attack(t, 0.3);
    return (Math.sin(phase) + 0.25 * Math.sin(2 * phase) + breath() * 0.09) * attack(t, 0.03) * Math.exp(-t * 3.2);
  }, 0.6);
};

/** Slots 1-8 melodic, 9-16 drums. */
export const KIT: (() => Float32Array)[] = [
  () => render(0.55, (t) => Math.tanh(1.6 * partials(t, 110, 14, (h) => 3 + h * 2.2)) * attack(t, 0.003), 0.85),
  () => render(0.6, (t) => partials(t, 440, 12, (h) => 5 + h * 3) * attack(t, 0.002), 0.65),
  () => render(1.1, (t) => Math.sin(TAU * 440 * t + 2.6 * Math.exp(-t * 7) * Math.sin(TAU * 1760 * t)) * Math.exp(-t * 4) * attack(t, 0.002), 0.5),
  () => render(0.6, (t) =>
    [220, 220.9, 330, 331.1, 440, 441.4].reduce((sum, hz) => sum + partials(t, hz, 9, (h) => 4 + h * 1.6), 0) * attack(t, 0.004), 0.6),
  () => render(0.45, (t) => modes(t, [[220, 1, 2], [440, 0.8, 2], [660, 0.5, 4], [880, 0.35, 6], [1760, 0.15, 20]]) * attack(t, 0.004) * Math.min(1, (0.45 - t) / 0.12), 0.55),
  flute,
  () => render(0.4, (t) => partials(t, 440, 15, (h) => 5 + h * 0.8, 2) * attack(t, 0.002), 0.5),
  () => render(0.5, (t) => modes(t, [[440, 1, 9], [1760, 0.4, 28], [4400, 0.18, 60]]), 0.7),
  kick, snare, clap,
  () => hat(0.07, 70, 51),
  () => hat(0.34, 11, 53),
  () => render(0.4, (t) => Math.sin(TAU * (98 * t + 1.6 * (1 - Math.exp(-t * 22)))) * Math.exp(-t * 9), 0.8),
  () => render(0.06, (t) => modes(t, [[1720, 1, 90], [2460, 0.7, 120], [810, 0.4, 80]]), 0.55),
  shaker,
];

const click = (seed: number, hz: number) => {
  const snap = highpassed(seed);
  const hit = (t: number, level: number) =>
    t < 0 ? 0 : level * (snap() * 0.7 * Math.exp(-t * 900) + modes(t, [[hz, 0.7, 170], [hz * 1.83, 0.5, 240], [hz * 0.31, 0.8, 95]]));
  // A rocker makes two contacts: the toggle leaving one side, then landing on the other.
  return render(0.12, (t) => hit(t, 0.35) + hit(t - 0.013, 1), 0.75);
};
export const lampOn = () => click(61, 2350);
export const lampOff = () => click(67, 1850);

export const knock = () => {
  const tick = highpassed(71);
  return render(0.16, (t) => tick() * 0.35 * Math.exp(-t * 700) + modes(t, [[212, 0.9, 42], [534, 0.7, 60], [1130, 0.45, 95], [2710, 0.25, 160]]), 0.8);
};

export const plugClick = () => {
  const scrape = highpassed(83);
  return render(0.14, (t) => scrape() * 0.16 * Math.exp(-(((t - 0.02) / 0.012) ** 2)) + (t < 0.045 ? 0 : modes(t - 0.045, [[640, 0.9, 85], [1900, 0.5, 150], [3300, 0.3, 230]])), 0.75);
};
export const springSnap = () => render(0.3, (t) => modes(t, [[1250, 0.6, 24], [2130, 0.5, 30], [3790, 0.4, 46], [260, 0.8, 70]]), 0.6);
