import recorderUrl from './recorder.worklet.js?url';
import { KIT, RATE, knock as renderKnock, lampOff, lampOn } from './sounds';
import { get, set, show } from './store';
import { keyToSemitones, STEPS } from './pattern';

const LOOKAHEAD = 0.12;
const LIVE_SNAP = 0.045;

interface Rig {
  ctx: AudioContext;
  master: GainNode;
  /** Sampler voices. */
  sampler: GainNode;
  /** Everything else on the desk. This is what the recorder hears. */
  gadgets: GainNode;
  recorder: Promise<AudioWorkletNode>;
}

let rig: Rig | null = null;
const slots: (AudioBuffer | undefined)[] = [];
const reversed = new WeakMap<AudioBuffer, AudioBuffer>();
const oneShots = new Map<() => Float32Array, AudioBuffer>();

function start(): Rig {
  const ctx = new AudioContext({ latencyHint: 'interactive' });
  const master = new GainNode(ctx, { gain: get().muted ? 0 : 0.8 });
  const limiter = new DynamicsCompressorNode(ctx, { threshold: -9, knee: 6, ratio: 20, attack: 0.002, release: 0.12 });
  // The compressor lets fast peaks through, so a soft ceiling after it makes clipping impossible.
  const ceiling = new WaveShaperNode(ctx, {
    curve: Float32Array.from({ length: 2049 }, (_, i) => {
      const x = Math.abs(i / 1024 - 1);
      return Math.sign(i - 1024) * (x < 0.7 ? x : 0.7 + 0.27 * Math.tanh((x - 0.7) / 0.27));
    }),
  });
  master.connect(limiter).connect(ceiling).connect(ctx.destination);
  const sampler = new GainNode(ctx, { gain: 0.42 });
  const gadgets = new GainNode(ctx, { gain: 0.8 });
  sampler.connect(master);
  gadgets.connect(master);

  const recorder = ctx.audioWorklet.addModule(recorderUrl).then(() => {
    const node = new AudioWorkletNode(ctx, 'desk-recorder');
    gadgets.connect(node).connect(ctx.destination); // its output is silence, the link keeps it running
    node.port.onmessage = ({ data }) => (data.started ? set({ recording: true }) : store(data.sound));
    return node;
  });
  return { ctx, master, sampler, gadgets, recorder };
}

const audio = () => (rig ??= start());

/** Browsers only let sound begin inside a press, and touch only counts on release. */
export const unlock = () => {
  const { ctx } = audio();
  if (ctx.state !== 'running') void ctx.resume();
};

const toBuffer = (data: Float32Array, rate = RATE) => {
  const buffer = audio().ctx.createBuffer(1, data.length, rate);
  buffer.getChannelData(0).set(data);
  return buffer;
};
const slotBuffer = (slot: number) => (slots[slot] ??= toBuffer(KIT[slot]()));
const reverse = (buffer: AudioBuffer) => {
  let back = reversed.get(buffer);
  if (!back) reversed.set(buffer, (back = toBuffer(buffer.getChannelData(0).slice().reverse(), buffer.sampleRate)));
  return back;
};

// ---- recording ----

export async function arm(slot: number | null) {
  set({ armed: slot, recording: false });
  (await audio().recorder).port.postMessage(slot === null ? 'idle' : 'armed');
}

function store(sound: Float32Array) {
  const slot = get().armed;
  if (slot === null) return;
  const peak = sound.reduce((max, v) => Math.max(max, Math.abs(v)), 0);
  slots[slot] = toBuffer(sound.map((v) => (v * 0.85) / peak), audio().ctx.sampleRate);
  const { recorded, lastKey } = get();
  set({
    armed: null, recording: false, slot, recorded: [...new Set([...recorded, slot])],
    mode: get().mode === 'rec' ? null : get().mode, lastKey: lastKey.map((key, i) => (i === slot ? 5 : key)),
  });
  show('snd', slot + 1);
}

// ---- voices ----

interface Voice { source: AudioBufferSourceNode; gain: GainNode; time: number }
const voices = new Map<number, Voice>();
const HAT = 11;

const cutVoice = (voice: Voice, time: number) => {
  voice.gain.gain.setTargetAtTime(0, time, 0.004);
  voice.source.stop(time + 0.04);
};

function voice(slot: number, key: number, time: number, level = 1) {
  const { ctx, sampler } = audio();
  const { fx, tones } = get();
  const tone = tones[slot];
  const buffer = slotBuffer(slot);
  const octave = fx === 2 ? 12 : fx === 3 ? -12 : 0;
  const source = new AudioBufferSourceNode(ctx, {
    buffer: fx === 4 ? reverse(buffer) : buffer,
    playbackRate: 2 ** ((keyToSemitones(key + tone.pitch) + octave) / 12),
  });
  const filter = new BiquadFilterNode(ctx, {
    type: 'lowpass', frequency: Math.min(ctx.sampleRate / 2, 90 * 2 ** (tone.cutoff * 7.7)), Q: tone.resonance * 16,
  });
  const gain = new GainNode(ctx, { gain: tone.volume ** 2 * 1.4 * level });
  source.connect(filter).connect(gain).connect(sampler);
  source.start(time);

  // One voice per sound, and the two hats share one.
  const lane = slot === HAT + 1 ? HAT : slot;
  const previous = voices.get(lane);
  const entry = { source, gain, time };
  if (previous && previous.time > time) cutVoice(entry, previous.time); // a pattern hit is already booked after this one
  else {
    if (previous) cutVoice(previous, time);
    voices.set(lane, entry);
  }
  source.onended = () => {
    gain.disconnect();
    if (voices.get(lane) === entry) voices.delete(lane);
  };
}

/** A key press: at once when stopped, on the nearest step when a pattern runs. */
export function playKey(slot: number, key: number) {
  unlock();
  const { ctx } = audio();
  let time = ctx.currentTime;
  if (get().playing) {
    const length = stepLength();
    const late = (((time - origin) % length) + length) % length;
    if (late > LIVE_SNAP) time += length - late;
  }
  voice(slot, key, time);
}

/** Sounds made by touching things. They go through the bus that the sampler can record. */
function oneShot(render: () => Float32Array, level = 1, rate = 1) {
  unlock();
  const { ctx, gadgets } = audio();
  if (!oneShots.has(render)) oneShots.set(render, toBuffer(render()));
  const source = new AudioBufferSourceNode(ctx, { buffer: oneShots.get(render)!, playbackRate: rate });
  source.connect(new GainNode(ctx, { gain: level })).connect(gadgets);
  source.start();
}
export const lampClick = (on: boolean) => oneShot(on ? lampOn : lampOff);
export const knock = (force: number) => oneShot(renderKnock, 0.15 + 0.85 * force, 0.92 + Math.random() * 0.16);

// ---- clock ----

// Step n sits at origin + (n - originStep) * length. Nothing is added up, so nothing can drift.
let origin = 0;
let originStep = 0;
let next = 0;
let timer: ReturnType<typeof setInterval> | undefined;
let fxFrom = 0;
let lastFx: number | null = null;
const upcoming: { time: number; step: number; hits: number[] }[] = [];

const stepLength = () => 60 / get().bpm / 4;
const timeOf = (n: number) => origin + (n - originStep) * stepLength();

function schedule() {
  const now = audio().ctx.currentTime;
  while (timeOf(next) < now + LOOKAHEAD) {
    const time = timeOf(next);
    // A sleeping tab wakes up late. Missed steps are skipped, never squeezed in.
    if (time > now - 0.02) playStep(next, Math.max(time, now));
    next++;
  }
}

function playStep(n: number, time: number) {
  const { queued, fx } = get();
  if (queued !== null && n % STEPS === 0) set({ pattern: queued, queued: null });
  if (fx !== lastFx) {
    lastFx = fx;
    fxFrom = fx === 0 ? n - (n % 4) : n;
  }
  const step = (fx === 0 ? fxFrom + ((n - fxFrom) % 4) : fx === 1 ? fxFrom : n) % STEPS;
  const pattern = get().patterns[get().pattern];
  const hits: number[] = [];
  pattern.forEach((row, slot) => {
    const key = row[step];
    if (key === null) return;
    hits.push(slot);
    voice(slot, key, time);
    if (fx === 5) for (const i of [1, 2, 3]) voice(slot, key, time + (i * stepLength()) / 4, 1 - i * 0.2);
  });
  upcoming.push({ time, step, hits });
}

/** Called once per frame. Moves the display to the step that is audible now. */
export function syncBeat() {
  if (!rig || !upcoming.length) return;
  const heard = rig.ctx.currentTime - (rig.ctx.outputLatency || 0);
  let beat;
  while (upcoming.length && upcoming[0].time <= heard) beat = upcoming.shift();
  if (beat) set({ beat });
}

export function play() {
  unlock();
  origin = audio().ctx.currentTime + 0.06;
  originStep = next = 0;
  lastFx = null;
  set({ playing: true });
  timer = setInterval(schedule, 25);
  schedule();
}

export function stop() {
  clearInterval(timer);
  upcoming.length = 0;
  voices.forEach((entry) => cutVoice(entry, audio().ctx.currentTime));
  const { queued, pattern } = get();
  set({ playing: false, pattern: queued ?? pattern, queued: null, beat: { step: -1, hits: [] } });
}

/** Keeps the next step where it is and stretches everything after it. */
export function tempo(apply: () => void) {
  origin = timeOf(next);
  originStep = next;
  apply();
}

export function stopEverything() {
  if (rig) stop();
  if (get().armed !== null) void arm(null);
  set({ fx: null });
}

export function toggleMute() {
  const muted = !get().muted;
  set({ muted });
  if (rig) rig.master.gain.setTargetAtTime(muted ? 0 : 0.8, rig.ctx.currentTime, 0.01);
}
