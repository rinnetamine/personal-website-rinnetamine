import recorderUrl from './recorder.worklet.js?url';
import { KIT, RATE, knock as renderKnock, lampOff, lampOn, plugClick, springSnap } from './sounds';
import { emit, on } from './bus';
import type { Tape } from './film';
import { get, lockStep, nextBar, plainTone, punch, set, show, toneAt } from './store';
import { isDrum, keyToSemitones, STEPS, type Pattern } from './pattern';

const LOOKAHEAD = 0.12;
const LIVE_SNAP = 0.045;
const SPEAKER = 90;
const SAMPLER_LEVEL = 0.42;

interface Rig {
  ctx: AudioContext;
  master: GainNode;
  /** Sampler voices. */
  sampler: GainNode;
  /** Everything else on the desk. This is what the recorder hears. */
  gadgets: GainNode;
  recorder: Promise<AudioWorkletNode>;
  /** The sampler's small speaker. Open wide while headphones are plugged in. */
  speaker: BiquadFilterNode;
  mic: GainNode;
  /** The songs that the PSP plays. */
  song: GainNode;
  /** Listens to the PSP's own song, and to the whole desk. */
  ears: [AnalyserNode, AnalyserNode];
  line: GainNode;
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
  const sampler = new GainNode(ctx, { gain: SAMPLER_LEVEL });
  const gadgets = new GainNode(ctx, { gain: 0.8 });
  const speaker = new BiquadFilterNode(ctx, { type: 'highpass', frequency: SPEAKER, Q: 0.5 });
  sampler.connect(speaker).connect(master);
  gadgets.connect(master);
  const song = new GainNode(ctx, { gain: 0.7 }), ears: Rig['ears'] = [new AnalyserNode(ctx, { fftSize: 1024 }), new AnalyserNode(ctx, { fftSize: 1024 })];
  song.connect(gadgets);
  song.connect(ears[0]); speaker.connect(ears[1]); gadgets.connect(ears[1]);

  // The microphone hears the desk. A cable in the line input records the sampler itself instead.
  const mic = new GainNode(ctx, { gain: 1 });
  const line = new GainNode(ctx, { gain: 0 });
  gadgets.connect(mic);
  sampler.connect(line);
  const recorder = ctx.audioWorklet.addModule(recorderUrl).then(() => {
    const node = new AudioWorkletNode(ctx, 'desk-recorder');
    mic.connect(node);
    line.connect(node);
    node.connect(ctx.destination); // its output is silence, the link keeps it running
    node.port.onmessage = ({ data }) => (data.started ? set({ recording: true }) : store(data.sound));
    return node;
  });
  return { ctx, master, sampler, gadgets, recorder, speaker, mic, song, ears, line };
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

on('sound', ({ slot, samples }) => { store(samples, slot, RATE); playKey(slot, 5); });

function store(sound: Float32Array, slot = get().armed, rate = audio().ctx.sampleRate) {
  if (slot === null) return;
  const peak = sound.reduce((max, v) => Math.max(max, Math.abs(v)), 0);
  if (get().armed !== null && get().armed !== slot) void arm(null);
  slots[slot] = toBuffer(sound.map((v) => (v * 0.85) / peak), rate);
  slices[slot] = isDrum(slot) ? findHits(sound, rate) : [0];
  const { recorded, lastKey, tones } = get();
  set({
    armed: null, recording: false, slot, recorded: [...new Set([...recorded, slot])], hold: null,
    lastKey: lastKey.map((key, i) => (i === slot ? 5 : key)), tones: tones.map((tone, i) => (i === slot ? plainTone() : tone)),
  });
  show(String(slot + 1));
}

export function deleteSound(slot: number) {
  slots[slot] = toBuffer(new Float32Array(1));
  slices[slot] = [0];
}
export function copySound(from: number, to: number) {
  slots[to] = slotBuffer(from);
  slices[to] = slices[from];
  set({ tones: get().tones.map((tone, i) => (i === to ? get().tones[from] : tone)), recorded: [...new Set([...get().recorded, to])] });
}

/** Where each hit starts, in seconds. Drum slots give every hit its own key. */
const slices: (number[] | undefined)[] = [];
function findHits(sound: Float32Array, rate: number) {
  const size = Math.round(rate * 0.005);
  const starts = [0];
  let floor = 0;
  let peak = 0;
  for (const v of sound) peak = Math.max(peak, Math.abs(v));
  for (let i = 0; i + size <= sound.length && starts.length < 16; i += size) {
    let level = 0;
    for (let j = i; j < i + size; j++) level = Math.max(level, Math.abs(sound[j]));
    if (level > peak * 0.2 && level > floor * 3 && i / rate - starts[starts.length - 1] > 0.05) starts.push(i / rate);
    floor = Math.max(level, floor * 0.75);
  }
  return starts;
}

// ---- voices ----

interface Voice { source: AudioBufferSourceNode; gain: GainNode; time: number }
const voices = new Map<number, Voice>();
const HAT = 11;

const cutVoice = (voice: Voice, time: number) => {
  voice.gain.gain.setTargetAtTime(0, time, 0.004);
  voice.source.stop(time + 0.04);
};

interface Trigger { level?: number; step?: number | null; fx?: number | null; detune?: number; layered?: boolean }

function voice(slot: number, key: number, time: number, { level = 1, step = null, fx = null, detune = 0, layered = false }: Trigger = {}) {
  const { ctx, sampler } = audio();
  const tone = toneAt(slot, step);
  const original = slotBuffer(slot);
  const buffer = fx === 14 ? reverse(original) : original;
  const hits = slices[slot] ?? [0];
  const hit = hits.length > 1 ? key % hits.length : 0;
  const from = hits[hit], to = hits[hit + 1] ?? buffer.duration;
  const offset = from + tone.start * (to - from) * 0.95;
  const duration = Math.max(0.004, (to - offset) * tone.length);
  const begin = fx === 14 ? Math.max(0, buffer.duration - offset - duration) : offset; // the same stretch of sound, found from the other end
  const semitones = (hits.length > 1 ? tone.pitch : keyToSemitones(key + tone.pitch)) + (fx === 6 ? 12 : fx === 7 ? -12 : 0);
  const rate = 2 ** ((semitones + detune) / 12);
  const source = new AudioBufferSourceNode(ctx, { buffer, playbackRate: rate });
  if (fx === 10 || fx === 11) {
    // A hand on a record: the speed swings from nearly still to double.
    const swings = fx === 10 ? 2 : 5;
    source.playbackRate.setValueCurveAtTime(Float32Array.from({ length: 48 }, (_, i) => rate * (1.05 - 0.95 * Math.cos((i / 47) * swings * Math.PI * 2))), time, stepLength() * 3);
  }
  const filter = new BiquadFilterNode(ctx, {
    type: tone.filter > 0 ? 'highpass' : 'lowpass',
    frequency: tone.filter > 0 ? 30 * 2 ** (tone.filter * 8) : Math.min(ctx.sampleRate / 2, 90 * 2 ** ((1 + tone.filter) * 7.7)),
    Q: tone.resonance * 16,
  });
  const gain = new GainNode(ctx, { gain: tone.volume ** 2 * 1.4 * level });
  source.connect(filter).connect(gain).connect(sampler);
  if (!layered) note(() => voice(slot, key, audio().ctx.currentTime, { level, fx }));
  source.start(time, begin, duration);

  // One voice per sound, and the two hats share one. Layers of the same hit ring together.
  const lane = slot === HAT + 1 ? HAT : slot;
  const entry = { source, gain, time };
  if (!layered) {
    const previous = voices.get(lane);
    if (previous && previous.time > time) cutVoice(entry, previous.time); // a pattern hit is already booked after this one
    else {
      if (previous) cutVoice(previous, time);
      voices.set(lane, entry);
    }
  }
  source.onended = () => {
    gain.disconnect();
    if (voices.get(lane) === entry) voices.delete(lane);
  };
  if (!layered && (fx === 4 || fx === 5))
    for (const cents of fx === 4 ? [0.13, -0.13] : [0.09, -12]) voice(slot, key, time, { level: level * 0.7, step, detune: cents, layered: true });
}

/** A key press: at once when stopped, on the nearest step when a pattern runs. With `write` it also lands in the pattern. */
export function playKey(slot: number, key: number, write = false) {
  unlock();
  const { ctx } = audio();
  let time = ctx.currentTime;
  if (get().playing) {
    const length = stepLength();
    const position = (time - origin) / length;
    const late = (position - Math.floor(position)) * length;
    const n = originStep + Math.floor(position) + (late > LIVE_SNAP ? 1 : 0);
    if (late > LIVE_SNAP) time += length - late;
    if (write) {
      punch(slot, ((n % STEPS) + STEPS) % STEPS, key);
      if (n >= next) return; // the clock has not booked this step yet and will play it itself
    }
  }
  voice(slot, key, time, { fx: get().fx });
}

// A clip remembers which sounds the desk made while it was recorded, and makes them again.
let tape: Tape | null = null, tapeFrom = 0, replaying: ReturnType<typeof setTimeout>[] = [], loudness = 1;
const note = (again: () => void) => { if (tape && !replaying.length) tape.push([(performance.now() - tapeFrom) / 1000, again]); };
export const record = (to: Tape | null) => { tape = to; tapeFrom = performance.now(); };
export const stopTape = () => { replaying.forEach(clearTimeout); replaying = []; };
/** Plays the sounds of a clip from a moment on, at this speed. */
export function playTape(sounds: Tape, level: number, from = 0, speed = 1) {
  stopTape();
  replaying = sounds.filter(([at]) => at >= from).map(([at, again]) => setTimeout(() => { loudness = level; again(); loudness = 1; }, ((at - from) / speed) * 1000));
}

/** Sounds made by touching things. They go through the bus that the sampler can record. */

export function deviceSound(render: () => Float32Array, level = 1, rate = 1) {
  unlock();
  note(() => deviceSound(render, level, rate));
  const { ctx, gadgets } = audio();
  if (!oneShots.has(render)) oneShots.set(render, toBuffer(render()));
  const source = new AudioBufferSourceNode(ctx, { buffer: oneShots.get(render)!, playbackRate: rate });
  source.connect(new GainNode(ctx, { gain: level * loudness })).connect(gadgets);
  source.start();
}

// ---- songs ----

let song: { source: AudioBufferSourceNode; from: number } | null = null, wanted = 0;
/** Plays bars of patterns as one song, round and round, from a moment in it. */
export async function playSong(bars: Pattern[], bpm: number, from = 0) {
  unlock();
  stopSong();
  const mine = wanted, { ctx, song: out } = audio(), step = 60 / bpm / 4, seconds = bars.length * STEPS * step;
  // The song is a loop, so what rings past its end is heard at its start.
  const off = new OfflineAudioContext(1, Math.ceil(seconds * 2 * RATE), RATE);
  for (const round of [0, 1]) bars.forEach((bar, b) => bar.forEach((row, slot) => row.forEach((key, i) => {
    if (key === null) return;
    const source = new AudioBufferSourceNode(off, { buffer: slotBuffer(slot), playbackRate: isDrum(slot) ? 1 : 2 ** (keyToSemitones(key) / 12) });
    source.connect(new GainNode(off, { gain: 0.35 })).connect(off.destination);
    source.start((round * bars.length * STEPS + b * STEPS + i) * step);
  })));
  const mixed = await off.startRendering();
  if (mine !== wanted) return;
  const buffer = toBuffer(mixed.getChannelData(0).slice(Math.floor(seconds * RATE), Math.floor(seconds * 2 * RATE)));
  const source = new AudioBufferSourceNode(ctx, { buffer, loop: true });
  source.connect(out);
  source.start(0, from % seconds);
  song = { source, from: ctx.currentTime - from };
}
/** Stops it, and says how far it was. */
export function stopSong() {
  wanted++;
  if (!song) return 0;
  const at = audio().ctx.currentTime - song.from;
  song.source.stop();
  song = null;
  return at;
}
export const songSeconds = () => (song ? audio().ctx.currentTime - song.from : 0);
export const songLevel = (level: number) => { if (rig || level) audio().song.gain.setTargetAtTime(level, audio().ctx.currentTime, 0.02); };
const heights = new Uint8Array(512);
/** How loud each pitch is right now, 0 to 255: in the PSP's song, or in everything on the desk. */
export function spectrum(desk: boolean) {
  if (rig) rig.ears[desk ? 1 : 0].getByteFrequencyData(heights); else heights.fill(0);
  return heights;
}

/** A motor. It dies away by itself when nobody keeps it running. */
let motor: { tone: OscillatorNode; gain: GainNode } | null = null;
export function hum(hz: number, level: number) {
  if (!rig) return;
  const { ctx, gadgets } = rig, now = ctx.currentTime;
  if (!motor) {
    const tone = new OscillatorNode(ctx, { type: 'sawtooth' }), gain = new GainNode(ctx, { gain: 0 });
    tone.connect(new BiquadFilterNode(ctx, { type: 'lowpass', frequency: 420 })).connect(gain).connect(gadgets);
    tone.start();
    motor = { tone, gain };
  }
  motor.tone.frequency.setTargetAtTime(hz, now, 0.05);
  motor.gain.gain.cancelScheduledValues(now);
  motor.gain.gain.setTargetAtTime(level, now, 0.05);
  motor.gain.gain.setTargetAtTime(0, now + 0.5, 0.08);
}

export const lampClick = (on: boolean) => deviceSound(on ? lampOn : lampOff);
export const knock = (force: number) => deviceSound(renderKnock, 0.15 + 0.85 * force, 0.92 + Math.random() * 0.16);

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

/** The longest frame of the last seconds. Computers that draw slowly plan that much further ahead. */
let busy = 0;
let lastFrame = 0;

function schedule() {
  const now = audio().ctx.currentTime;
  while (timeOf(next) < now + LOOKAHEAD + busy * 1.5) {
    const time = timeOf(next);
    // A sleeping tab wakes up late. Missed steps are skipped, never squeezed in.
    if (time > now - 0.02) playStep(next, Math.max(time, now));
    next++;
  }
}

const later = (n: number) => (n % 2 ? (get().swing * stepLength()) / 3 : 0);

function playStep(n: number, time: number) {
  if (n % STEPS === 0 && n > 0) nextBar();
  const { pattern: at, patterns, stepFx, write, tweak, slot: selected, rests } = get();
  let step = n % STEPS;
  const live = get().fx;
  if (live !== null && live < 15 && write) set({ stepFx: { ...stepFx, [`${at}.${step}`]: live } });
  const fx = live ?? stepFx[`${at}.${step}`] ?? null;
  if (fx !== lastFx) {
    lastFx = fx;
    fxFrom = n;
  }
  const length = stepLength();
  const trigger = (source: number, when: number, level = 1) => patterns[at].flatMap((row, slot) => {
    const key = row[source];
    if (key === null || (rests.length && rests.includes(`${slot}.${source}`))) return [];
    if (write && tweak && slot === selected) lockStep(at, slot, source, tweak);
    voice(slot, key, when, { step: source, fx, level });
    return [slot];
  });

  let hits: number[] = [];
  if (fx !== null && fx < 4) {
    // Loops repeat the step they caught: 16 or 12 times a bar, then twice and four times as fast.
    const period = [1, 4 / 3, 0.5, 0.25][fx];
    step = fxFrom % STEPS;
    for (let i = Math.ceil((n - fxFrom) / period - 1e-6); i * period < n - fxFrom + 1 - 1e-6; i++)
      hits = trigger(step, time + (i * period - (n - fxFrom)) * length);
  } else if (fx === 8 || fx === 9) {
    const times = fx === 8 ? 4 : 3;
    for (let i = 0; i < times; i++) hits = trigger(step, time + (i * length) / times, 1 - i * 0.18);
  } else if (fx === 12) {
    // Three even notes in the room of four.
    if (step % 4 < 3) hits = trigger(step, time + ((step % 4) * length) / 3);
  } else {
    if (fx === 13) step = (n - fxFrom) % STEPS;
    hits = trigger(step, time + later(n));
  }
  upcoming.push({ time, step, hits });
}

/** Called once per frame. Moves the display to the step that is audible now. */
export function syncBeat() {
  const now = performance.now() / 1000;
  busy = Math.min(1, Math.max(lastFrame && now - lastFrame - 0.05, busy * 0.998));
  lastFrame = now;
  if (!rig || !upcoming.length) return;
  const heard = rig.ctx.currentTime - (rig.ctx.outputLatency || 0);
  let beat;
  while (upcoming.length && upcoming[0].time <= heard) beat = upcoming.shift();
  if (beat) { set({ beat }); emit('beat', beat); }
}

export function play() {
  unlock();
  origin = audio().ctx.currentTime + 0.06;
  originStep = next = 0;
  lastFx = null;
  set({ playing: true, chainAt: 0, chainWaiting: false, pattern: get().chain[0] });
  timer = setInterval(schedule, 25);
  schedule();
}

export function stop() {
  clearInterval(timer);
  upcoming.length = 0;
  voices.forEach((entry) => cutVoice(entry, audio().ctx.currentTime));
  const { chain } = get();
  set({ playing: false, chainAt: 0, chainWaiting: false, pattern: chain[0], beat: { step: -1, hits: [] } });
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
  set({ fx: null, hold: null });
  emit('hush', {});
}

export function toggleMute() {
  const muted = !get().muted;
  set({ muted });
  if (rig) rig.master.gain.setTargetAtTime(muted ? 0 : 0.8, rig.ctx.currentTime, 0.01);
}

export function plugHeadphones(headphones: boolean) {
  set({ headphones });
  audio().speaker.frequency.value = headphones ? 10 : SPEAKER;
}
export function plugLineIn(lineIn: boolean) {
  set({ lineIn });
  audio().mic.gain.value = lineIn ? 0 : 1;
  audio().line.gain.value = lineIn ? 1 : 0;
}
export function setVolume(volume: number) {
  set({ volume });
  audio().sampler.gain.setTargetAtTime(SAMPLER_LEVEL * volume, audio().ctx.currentTime, 0.01);
}
export const plug = () => deviceSound(plugClick, 0.7);
export const snap = () => deviceSound(springSnap, 0.7);
