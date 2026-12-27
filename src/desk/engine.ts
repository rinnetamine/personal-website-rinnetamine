import { Bank, clampBpm, editBank, Effect, EFFECTS, FIRST_DRUM, newBank, Note, PRESETS, rollBank, stepAt, stepSeconds, toggleStep, undoRoll } from './pattern';
import { Clip, factorySlots, knock, lampClick, RATE } from './sounds';

export type Mode = 'sound' | 'pattern' | 'tempo' | 'effect' | 'record';
export type Tone = { pitch: number; volume: number; cutoff: number; peak: number };
export interface State {
  bank: Bank;
  slot: number;
  /** Last key played; write mode places this one. */
  key: number;
  mode: Mode | null;
  write: boolean;
  filter: boolean;
  bpm: number;
  effect: Effect | null;
  playing: boolean;
  muted: boolean;
  tones: Tone[];
  filled: boolean[];
  armed: number | null;
  recording: boolean;
  /** Value of the knob being turned, shown on the LCD for a moment. */
  readout: { name: 'pitch' | 'volume' | 'cutoff' | 'peak'; value: number } | null;
}

let clips: (Clip | null)[] | null = null;
const loadClips = () => (clips ??= factorySlots());

let state: State = {
  bank: newBank(), slot: 8, key: 0, mode: null, write: false, filter: false, bpm: PRESETS[0], effect: null, playing: false, muted: false,
  tones: Array.from({ length: 16 }, () => ({ pitch: 0, volume: 80, cutoff: 100, peak: 0 })),
  filled: Array.from({ length: 16 }, (_, i) => i < 6 || (i >= 8 && i < 12)),
  armed: null, recording: false, readout: null,
};
const listeners = new Set<() => void>();
export const getState = () => state;
export const subscribe = (fn: () => void) => {
  listeners.add(fn);
  return () => void listeners.delete(fn);
};
function set(patch: Partial<State>) {
  state = { ...state, ...patch };
  listeners.forEach((fn) => fn());
}

// Audio graph
let ctx: AudioContext | null = null;
let master: GainNode;
const buffers = new WeakMap<Float32Array, AudioBuffer>();
function bufferOf(data: Float32Array) {
  let b = buffers.get(data);
  if (!b) {
    b = new AudioBuffer({ length: data.length, sampleRate: RATE });
    b.getChannelData(0).set(data);
    buffers.set(data, b);
  }
  return b;
}
const flipped = new WeakMap<Clip, Clip>();
function reversed(clip: Clip) {
  let r = flipped.get(clip);
  if (!r) {
    const total = clip.data.length / RATE;
    r = { data: clip.data.slice().reverse(), slices: clip.slices.map(([at, len]) => [total - at - len, len]) };
    flipped.set(clip, r);
  }
  return r;
}
/** Browsers only allow sound after a press, so every press calls this. */
export function unlock() {
  if (!ctx) {
    ctx = new AudioContext({ latencyHint: 'interactive' });
    master = new GainNode(ctx, { gain: state.muted ? 0 : 0.8 });
    master.connect(new DynamicsCompressorNode(ctx, { threshold: -14, ratio: 4, attack: 0.004, release: 0.12 })).connect(new GainNode(ctx, { gain: 0.6 })).connect(ctx.destination);
  }
  if (ctx.state !== 'running') void ctx.resume();
  return ctx;
}
export function toggleMute() {
  set({ muted: !state.muted });
  if (ctx) master.gain.setTargetAtTime(state.muted ? 0 : 0.8, ctx.currentTime, 0.01);
}

// Natural minor, so no key is out of tune with the beat.
const SCALE = [0, 2, 3, 5, 7, 8, 10];
const semitones = (key: number) => SCALE[key % 7] + 12 * Math.floor(key / 7);
const voices: (GainNode | undefined)[] = [];

function playNote({ slot, key }: Note, when: number, effect: Effect | null, length = Infinity) {
  let clip = loadClips()[slot];
  if (!ctx || !clip) return;
  if (effect === 'reverse') clip = reversed(clip);
  const tone = state.tones[slot];
  const melodic = slot < FIRST_DRUM;
  const [at, sliceLength] = clip.slices[melodic ? 0 : key % clip.slices.length];
  const span = melodic ? clip.data.length / RATE : sliceLength;
  const shift = tone.pitch + (melodic ? semitones(key) : 0) + (effect === 'up' ? 12 : effect === 'down' ? -12 : 0);
  const rate = 2 ** (shift / 12);
  const source = new AudioBufferSourceNode(ctx, { buffer: bufferOf(clip.data), playbackRate: rate });
  const filter = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: 90 * 2 ** ((tone.cutoff / 100) * 7.7), Q: tone.peak * 0.2 });
  const gain = new GainNode(ctx, { gain: (tone.volume / 80) ** 2 });
  source.connect(filter).connect(gain).connect(master);
  if (melodic) {
    voices[slot]?.gain.setTargetAtTime(0, when, 0.006);
    voices[slot] = gain;
  }
  source.start(when, melodic ? 0 : at, Math.min(span, length * rate));
}

// Sequencer. Steps are placed on the audio clock a little ahead of time; the timer only tops the queue up.
let tick = 0;
let effectFrom = 0;
let nextTime = 0;
let timer = 0;
let shown = -1;
let queue: { time: number; step: number }[] = [];
function schedule() {
  if (!ctx) return;
  const now = ctx.currentTime;
  // Background tabs run timers once a second, so they need a longer queue.
  const horizon = now + (document.hidden ? 2 : 0.12);
  while (nextTime < horizon) {
    const length = stepSeconds(state.bpm);
    // After a stall, skip missed steps but stay on the grid.
    if (nextTime >= now - 0.02) {
      const step = stepAt(tick, state.effect, effectFrom);
      const when = Math.max(nextTime, now);
      for (const note of state.bank.patterns[state.bank.current][step]) {
        if (state.effect === 'stutter') for (let i = 0; i < 4; i++) playNote(note, when + (i * length) / 4, state.effect, length / 5);
        else playNote(note, when, state.effect);
      }
      queue.push({ time: nextTime, step });
    }
    nextTime += length;
    tick++;
  }
}
document.addEventListener('visibilitychange', () => state.playing && schedule());

/** The step being heard right now, or -1. Visuals read the same clock as the notes. */
export function currentStep() {
  if (!ctx || !state.playing) return -1;
  const heard = ctx.currentTime - (ctx.outputLatency || 0);
  while (queue.length && queue[0].time <= heard) shown = queue.shift()!.step;
  return shown;
}
export function togglePlay() {
  unlock();
  window.clearInterval(timer);
  if (!state.playing) {
    tick = 0;
    effectFrom = 0;
    shown = -1;
    queue = [];
    nextTime = ctx!.currentTime + 0.06;
    timer = window.setInterval(schedule, 25);
  }
  set({ playing: !state.playing });
  if (state.playing) schedule();
}

// Recording. Everything on the desk plays through deskSound, so an armed slot takes the exact samples.
let take: { start: number; mix: Float32Array; end: number; hits: number[] } | null = null;
let takeTimer = 0;
const TAKE_SECONDS = 4;
function finishTake() {
  if (!take || state.armed === null) return;
  const slot = state.armed;
  const { mix, end, hits } = take;
  take = null;
  const data = mix.slice(0, Math.ceil(end * RATE));
  const peak = data.reduce((m, v) => Math.max(m, Math.abs(v)), 0.001);
  for (let i = 0; i < data.length; i++) data[i] *= 0.85 / peak;
  loadClips()[slot] = { data, slices: hits.map((at, i) => [at, (hits[i + 1] ?? end) - at]) };
  set({ armed: null, recording: false, mode: null, slot, key: 0, filled: state.filled.map((f, i) => f || i === slot) });
}
function deskSound(data: Float32Array, volume = 1, rate = 1) {
  const { currentTime } = unlock();
  const source = new AudioBufferSourceNode(ctx!, { buffer: bufferOf(data), playbackRate: rate });
  source.connect(new GainNode(ctx!, { gain: volume })).connect(master);
  source.start();
  if (state.armed === null) return;
  take ??= { start: currentTime, mix: new Float32Array(TAKE_SECONDS * RATE), end: 0, hits: [] };
  const at = currentTime - take.start;
  if (at >= TAKE_SECONDS) return;
  const offset = Math.round(at * RATE);
  for (let i = 0; i * rate < data.length - 1 && offset + i < take.mix.length; i++) {
    const p = i * rate;
    const k = Math.floor(p);
    take.mix[offset + i] += (data[k] + (data[k + 1] - data[k]) * (p - k)) * volume;
  }
  // Knocks a few milliseconds apart are heard as one hit.
  if (!take.hits.length || at - take.hits[take.hits.length - 1] > 0.05) take.hits.push(at);
  take.end = Math.min(TAKE_SECONDS, Math.max(take.end, at + data.length / RATE / rate));
  if (!state.recording) set({ recording: true });
  window.clearTimeout(takeTimer);
  takeTimer = window.setTimeout(finishTake, 700);
}
const clicks = [lampClick(false), lampClick(true)];
const knocks = [0, 1, 2].map(knock);
export const playLamp = (on: boolean) => deskSound(clicks[+on]);
export const playKnock = (force: number) =>
  deskSound(knocks[Math.floor(Math.random() * 3)], Math.min(1, 0.15 + force * 0.85), 0.92 + Math.random() * 0.16);

// Sampler controls
export function pressMode(mode: Mode) {
  const next = state.mode === mode ? null : mode;
  window.clearTimeout(takeTimer);
  take = null;
  set({ mode: next, effect: null, armed: null, recording: false });
}
export const toggleWrite = () => set({ write: !state.write });
export const toggleFilter = () => set({ filter: !state.filter });

export function pressKey(k: number) {
  unlock();
  const { mode, bank, slot } = state;
  if (mode === 'record') set({ armed: state.armed === k ? null : k });
  else if (mode === 'pattern') set({ bank: { ...bank, current: k } });
  else if (mode === 'tempo') PRESETS[k] && set({ bpm: PRESETS[k] });
  else if (mode === 'effect') {
    if (!EFFECTS[k]) return;
    effectFrom = tick;
    set({ effect: state.effect === EFFECTS[k] ? null : EFFECTS[k] });
  } else if (mode === 'sound') {
    set({ slot: k, key: 0 });
    playNote({ slot: k, key: 0 }, ctx!.currentTime, null);
  } else if (state.write) set({ bank: editBank(bank, toggleStep(bank.patterns[bank.current], k, { slot, key: state.key })) });
  else {
    set({ key: k });
    playNote({ slot, key: k }, ctx!.currentTime, null);
  }
}
let readoutTimer = 0;
export function setTone(name: keyof Tone, value: number) {
  set({ tones: state.tones.map((t, i) => (i === state.slot ? { ...t, [name]: value } : t)), readout: { name, value } });
  window.clearTimeout(readoutTimer);
  readoutTimer = window.setTimeout(() => set({ readout: null }), 1200);
}
export const setBpm = (bpm: number) => set({ bpm: clampBpm(bpm) });
export const roll = (n: number) => set({ bank: rollBank(state.bank, n) });
export const undo = () => set({ bank: undoRoll(state.bank) });
/** Computes the factory sounds before the first press needs them. */
export const warmUp = () => void loadClips();
