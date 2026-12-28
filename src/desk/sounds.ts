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

// ---- the two cameras ----

const tone = (seconds: number, hz: number[], decay: number, peak = 0.35) => render(seconds, (t) => {
  const n = Math.min(hz.length - 1, Math.floor((t / seconds) * hz.length)), at = t - (n * seconds) / hz.length;
  return (Math.sin(TAU * hz[n] * t) + 0.2 * Math.sin(TAU * hz[n] * 3 * t)) * attack(at, 0.002) * Math.exp(-at * decay);
}, peak);
export const beep = () => tone(0.13, [1760], 14);
export const chime = () => tone(0.34, [880, 1320, 1760], 12, 0.32);
export const deny = () => tone(0.26, [330, 330], 22, 0.4);
export const pin = () => tone(0.05, [2640], 70, 0.3);
/** A key under a film: hardly a sound at all. */
export const tick = () => { const hiss = highpassed(101); return render(0.03, (t) => hiss() * 0.4 * Math.exp(-t * 900) + modes(t, [[3100, 0.5, 260], [1450, 0.5, 190]]), 0.35); };
export const servo = () => { const grind = noise(103); return render(0.12, (t) => (Math.sin(TAU * 412 * t + 0.8 * Math.sin(TAU * 61 * t)) * 0.5 + Math.sign(Math.sin(TAU * 206 * t)) * 0.12 + grind() * 0.1) * Math.sin(Math.PI * Math.min(1, t / 0.12)), 0.3); };
export const whirr = () => { const slide = highpassed(107, 0.7); return render(0.22, (t) => slide() * 0.5 * Math.sin(Math.PI * Math.min(1, t / 0.16)) ** 2 + (t < 0.16 ? 0 : modes(t - 0.16, [[1320, 0.8, 90], [2900, 0.5, 150], [410, 0.6, 70]])), 0.6); };
export const clunk = () => { const hit = highpassed(109); return render(0.13, (t) => hit() * 0.4 * Math.exp(-t * 420) + modes(t, [[290, 0.9, 48], [760, 0.6, 75], [1810, 0.35, 130]]), 0.7); };
export const flick = () => { const hit = highpassed(113); return render(0.08, (t) => hit() * 0.5 * Math.exp(-t * 700) + modes(t, [[1180, 0.8, 95], [2560, 0.4, 150]]), 0.55); };
export const ratchet = () => { const teeth = highpassed(127); return render(0.24, (t) => teeth() * 0.5 * Math.exp(-(t % 0.034) * 260) + modes(t % 0.034, [[1700, 0.4, 240], [620, 0.5, 170]]) * (t < 0.2 ? 0.8 : 0.3), 0.5); };
export const tray = () => { const scrape = highpassed(131, 0.85); return render(0.26, (t) => scrape() * 0.3 * Math.sin(Math.PI * Math.min(1, t / 0.17)) + (t < 0.17 ? 0 : modes(t - 0.17, [[520, 1, 60], [1340, 0.5, 110]])), 0.65); };
/** Flipper's buzzer: a small plate that only knows on and off. */
export const buzz = () => render(0.13, (t) => Math.tanh(6 * Math.sin(TAU * 880 * t)) * attack(t, 0.002) * Math.min(1, (0.13 - t) / 0.02), 0.3);
/** Fins in water. */
export const splash = () => { const water = highpassed(151, 0.4); return render(0.5, (t) => water() * 0.4 * Math.exp(-t * 9) * attack(t, 0.02) + Math.sin(TAU * (620 * t + 60 * Math.sin(TAU * 9 * t) * t)) * 0.3 * Math.exp(-t * 11), 0.45); };
export const chirp = () => render(0.24, (t) => Math.sin(TAU * (1500 * t + 2600 * t * t)) * Math.sin(Math.PI * Math.min(1, t / 0.24)) * (Math.sin(TAU * 34 * t) > -0.2 ? 1 : 0.2), 0.32);
/** A disc running up in its drive. */
export const spinUp = () => { const air = noise(157); return render(0.9, (t) => (Math.sin(TAU * (90 * t + 160 * t * t)) * 0.5 + air() * 0.12) * Math.sin(Math.PI * Math.min(1, t / 0.9)), 0.3); };
export const horn = () => render(0.45, (t) => Math.tanh(2 * (Math.sin(TAU * 392 * t) + Math.sin(TAU * 494 * t))) * attack(t, 0.01) * Math.min(1, (0.45 - t) / 0.06), 0.4);
/** Two shutters: small blades folding, and a mirror's clack. */
export const shutterFold = () => { const blades = highpassed(137); return render(0.12, (t) => blades() * 0.6 * (Math.exp(-t * 330) + 0.8 * Math.exp(-(((t - 0.055) / 0.007) ** 2))), 0.55); };
export const mirror = () => { const hit = highpassed(139); return render(0.17, (t) => hit() * 0.45 * (Math.exp(-t * 300) + Math.exp(-(((t - 0.08) / 0.005) ** 2))) + modes(t, [[980, 0.6, 85], [2210, 0.4, 130]]) + (t < 0.08 ? 0 : modes(t - 0.08, [[720, 0.7, 90]])), 0.65); };
export const leaf = () => { const paper = highpassed(149, 0.5); return render(0.13, (t) => paper() * Math.sin(Math.PI * Math.min(1, t / 0.12)) ** 3, 0.28); };

const photoScale = (key: number) => 220 * 2 ** ((12 * Math.floor(key / 5) + [0, 3, 5, 7, 10][key % 5]) / 12);
export const PHOTO_SOUND = 1.2;
/** Reads a photo from left to right. `light` holds the brightness of each column, 0 to 1: brighter is higher, always in A minor. */
export function photoSound(light: number[], rate = RATE) {
  const low = Math.min(...light), range = Math.max(0.05, Math.max(...light) - low);
  const out = new Float32Array(Math.floor(PHOTO_SOUND * rate)), fade = rate * 0.01;
  let phase = 0, hz = 0;
  for (let i = 0; i < out.length; i++) {
    const column = Math.min(light.length - 1, Math.floor((i / out.length) * light.length));
    const want = photoScale(Math.round(((light[column] - low) / range) * 14));
    hz = hz ? hz + (want - hz) * (60 / rate) : want;
    phase += (TAU * hz) / rate;
    out[i] = (Math.sin(phase) + 0.35 * Math.sin(2 * phase) + 0.12 * Math.sin(5 * phase)) * 0.55 * Math.min(1, i / fade, (out.length - i) / fade);
  }
  return out;
}
