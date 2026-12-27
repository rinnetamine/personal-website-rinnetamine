/** Small mechanical sounds, synthesised. Nothing plays before the first press. */
let ctx: AudioContext | null = null;
let muted = false;

export const setMuted = (m: boolean) => { muted = m; };

function audio() {
  if (muted) return null;
  ctx ??= new AudioContext();
  if (ctx.state === 'suspended') void ctx.resume();
  return ctx;
}

function noise(freq: number, q: number, length: number, gain: number, delay = 0) {
  const a = audio();
  if (!a) return;
  const buffer = a.createBuffer(1, Math.ceil(a.sampleRate * length), a.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length) ** 2;
  const src = a.createBufferSource();
  src.buffer = buffer;
  const filter = new BiquadFilterNode(a, { type: 'bandpass', frequency: freq, Q: q });
  const vol = new GainNode(a, { gain });
  src.connect(filter).connect(vol).connect(a.destination);
  src.start(a.currentTime + delay);
}

function thump(freq: number, length: number, gain: number, delay = 0) {
  const a = audio();
  if (!a) return;
  const at = a.currentTime + delay;
  const osc = new OscillatorNode(a, { frequency: freq });
  osc.frequency.exponentialRampToValueAtTime(freq / 2, at + length);
  const vol = new GainNode(a, { gain: 0 });
  vol.gain.setValueAtTime(gain, at);
  vol.gain.exponentialRampToValueAtTime(0.001, at + length);
  osc.connect(vol).connect(a.destination);
  osc.start(at);
  osc.stop(at + length);
}

export const sound = {
  key: () => { noise(2600, 1.2, 0.03, 0.35); thump(170, 0.05, 0.25); },
  lamp: () => { noise(1500, 2, 0.04, 0.6); thump(110, 0.08, 0.4); },
  feed: () => noise(3400, 3, 0.018, 0.14),
  tear: () => { for (let i = 0; i < 9; i++) noise(1800 + i * 260, 0.8, 0.05, 0.3, i * 0.022); },
  card: () => noise(1100, 0.6, 0.11, 0.22),
  step: () => { noise(900, 1.5, 0.03, 0.3); thump(260, 0.05, 0.22); },
  die: (hard: number) => { noise(2000, 1, 0.03, 0.4 * hard); thump(210, 0.06, 0.4 * hard); },
};
