/** Every sound is made here. Nothing exists until the first press, so the page starts silent. */
let ctx: AudioContext | null = null;
let out: GainNode;
let noise: AudioBuffer;
let muted = false;

export function wake() {
  if (ctx) { void ctx.resume(); return; }
  ctx = new AudioContext();
  out = ctx.createGain();
  out.gain.value = muted ? 0 : 0.5;
  out.connect(ctx.destination);
  noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const data = noise.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
}
export function setMuted(value: boolean) {
  muted = value;
  if (ctx) out.gain.setTargetAtTime(value ? 0 : 0.5, ctx.currentTime, 0.01);
}

function hit(freq: number, length: number, level: number, q = 1, delay = 0) {
  if (!ctx) return;
  const at = ctx.currentTime + delay;
  const src = ctx.createBufferSource();
  src.buffer = noise;
  const band = ctx.createBiquadFilter();
  band.type = 'bandpass'; band.frequency.value = freq; band.Q.value = q;
  const env = ctx.createGain();
  env.gain.setValueAtTime(level, at);
  env.gain.exponentialRampToValueAtTime(0.0001, at + length);
  src.connect(band).connect(env).connect(out);
  src.start(at, Math.random() * 0.5, length);
}
function tone(freq: number, length: number, level: number, type: OscillatorType = 'square', delay = 0) {
  if (!ctx) return;
  const at = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  osc.type = type; osc.frequency.value = freq;
  const env = ctx.createGain();
  env.gain.setValueAtTime(level, at);
  env.gain.exponentialRampToValueAtTime(0.0001, at + length);
  osc.connect(env).connect(out);
  osc.start(at); osc.stop(at + length);
}

export const sound = {
  key() { hit(2400, 0.03, 0.7, 2); hit(320, 0.06, 0.6, 2); },
  lamp() { hit(1500, 0.04, 1, 3); hit(180, 0.09, 1, 2, 0.02); },
  lift() { hit(500, 0.12, 0.25); },
  drop() { hit(160, 0.12, 1, 1); hit(900, 0.04, 0.3); },
  slot() { hit(700, 0.16, 0.3); hit(2100, 0.04, 0.9, 3, 0.2); hit(240, 0.08, 0.9, 2, 0.2); tone(1320, 0.07, 0.08, 'square', 0.45); },
  detent() { hit(3200, 0.012, 0.35, 4); },
  feed(lines: number) { for (let i = 0; i < lines; i++) { hit(1900, 0.03, 0.35, 5, i * 0.045); tone(170, 0.03, 0.05, 'sawtooth', i * 0.045); } },
  tear() { for (let i = 0; i < 14; i++) hit(2600 + i * 160, 0.035, 0.5, 1, i * 0.013); },
  tick() { tone(220, 0.02, 0.05); },
  sign() { tone(880, 0.06, 0.09); tone(1175, 0.08, 0.09, 'square', 0.08); },
  fault() { hit(1400, 0.22, 0.35, 9); tone(140, 0.16, 0.1, 'sawtooth'); },
  done() { [660, 880, 1320].forEach((f, i) => tone(f, 0.12, 0.09, 'square', i * 0.12)); },
};
