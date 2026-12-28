import { clampTempo, emptyPattern, reshuffle, starterPatterns, toggleStep, ROOT_KEY, SLOTS, type Pattern } from './pattern';

export type Held = 'sound' | 'pattern' | 'bpm' | 'fx' | 'rec' | null;
export type GadgetId = 'po33' | 'flipper' | 'switch' | '3ds' | 'psp' | 'camcorder' | 'cybershot';
export type View = 'front' | 'back' | 'top' | 'bottom' | 'left' | 'right';

/** pitch counts scale steps. filter runs from low-pass (-1) through open (0) to high-pass (1). The rest run 0 to 1. */
export interface Tone { pitch: number; volume: number; filter: number; resonance: number; start: number; length: number }
export const PAGES = ['tone', 'filter', 'trim'] as const;
export const CHAIN_MAX = 128;

export const FX = [
  'loop 16', 'loop 12', 'loop short', 'loop shorter', 'unison', 'unison low', 'octave up', 'octave down',
  'stutter 4', 'stutter 3', 'scratch', 'scratch fast', '6/8 quantize', 'retrigger', 'reverse', 'no effect',
];

export interface DeskState {
  held: GadgetId | null;
  view: View;
  /** Magnification of the device in hand, and the point that is looked at. */
  zoom: number;
  look: { x: number; y: number } | null;
  lamp: boolean;
  muted: boolean;

  playing: boolean;
  bpm: number;
  swing: number;
  volume: number;
  /** Function key that is held down. A click holds it, the next click lets go. */
  hold: Held;
  /** Something was done while holding, so letting go does nothing more. */
  used: boolean;
  write: boolean;
  page: number;
  fx: number | null;
  slot: number;
  pattern: number;
  chain: number[];
  chainAt: number;
  /** The chain was changed while playing and takes over at the next bar. */
  chainWaiting: boolean;
  /** Slot that takes the next sound made on the desk. */
  armed: number | null;
  recording: boolean;
  recorded: number[];
  patterns: Pattern[];
  /** Parameter locks by "pattern.slot.step", saved effects by "pattern.step". */
  locks: Record<string, Partial<Tone>>;
  stepFx: Record<string, number>;
  /** What a knob is doing to the selected sound this moment, so that write mode can lock it. */
  tweak: Partial<Tone> | null;
  tones: Tone[];
  lastKey: number[];
  power: boolean;
  tabBroken: boolean;
  lineIn: boolean;
  headphones: boolean;
  stand: boolean;
  /** The camcorder's screen: how far it is swung out (0 to 1), and how far it is turned on its pin, in degrees. */
  lid: number;
  lidTurn: number;
  /** The Cyber-shot's cover, the PSP's disc door and the 3DS's lid. */
  open: Partial<Record<GadgetId, boolean>>;

  roll: number | null;
  undo: { pattern: number; before: Pattern } | null;
  /** What the audio clock is playing right now. */
  beat: { step: number; hits: number[] };
  readout: string | null;
}

export const plainTone = (): Tone => ({ pitch: 0, volume: 0.75, filter: 0, resonance: 0, start: 0, length: 1 });

let state: DeskState = {
  held: null, view: 'front', zoom: 1, look: null, lamp: true, muted: false,
  playing: false, bpm: 120, swing: 0, volume: 1, hold: null, used: false, write: false, page: 0, fx: null,
  slot: 1, pattern: 0, chain: [0], chainAt: 0, chainWaiting: false, armed: null, recording: false, recorded: [],
  patterns: starterPatterns(), locks: {}, stepFx: {}, tweak: null,
  tones: Array.from({ length: SLOTS }, plainTone),
  lastKey: Array(SLOTS).fill(ROOT_KEY),
  power: true, tabBroken: false, lineIn: false, headphones: false, stand: false, lid: 0, lidTurn: 0, open: { '3ds': true },
  roll: null, undo: null,
  beat: { step: -1, hits: [] },
  readout: null,
};

const listeners = new Set<() => void>();
export const get = () => state;
export const set = (patch: Partial<DeskState>) => {
  state = { ...state, ...patch };
  listeners.forEach((fn) => fn());
};
export const subscribe = (fn: () => void) => {
  listeners.add(fn);
  return () => void listeners.delete(fn);
};

let readoutTimer: ReturnType<typeof setTimeout> | undefined;
export const show = (text: string) => {
  clearTimeout(readoutTimer);
  set({ readout: text });
  readoutTimer = setTimeout(() => set({ readout: null }), 1400);
};

const replacePattern = (index: number, pattern: Pattern) =>
  state.patterns.map((old, i) => (i === index ? pattern : old));

const without = <T,>(record: Record<string, T>, prefix: string) =>
  Object.fromEntries(Object.entries(record).filter(([key]) => !`${key}.`.startsWith(prefix)));

export const toggle = (slot: number, step: number) => {
  const { pattern, patterns, lastKey, locks } = state;
  set({
    patterns: replacePattern(pattern, toggleStep(patterns[pattern], slot, step, lastKey[slot])),
    locks: without(locks, `${pattern}.${slot}.${step}.`),
  });
};

/** Punches a note in while the pattern runs. */
export const punch = (slot: number, step: number, key: number) =>
  set({ patterns: replacePattern(state.pattern, state.patterns[state.pattern].map((row, s) => (s === slot ? row.map((cell, i) => (i === step ? key : cell)) : row))) });

export const clearPattern = () =>
  set({
    patterns: replacePattern(state.pattern, emptyPattern()),
    locks: without(state.locks, `${state.pattern}.`), stepFx: without(state.stepFx, `${state.pattern}.`),
  });

export const pastePattern = (to: number) => {
  const from = state.pattern;
  if (from === to) return;
  const copy = <T,>(record: Record<string, T>) => ({
    ...without(record, `${to}.`),
    ...Object.fromEntries(Object.entries(record).filter(([key]) => key.startsWith(`${from}.`)).map(([key, v]) => [key.replace(`${from}.`, `${to}.`), v])),
  });
  set({ patterns: replacePattern(to, state.patterns[from]), locks: copy(state.locks), stepFx: copy(state.stepFx) });
};

export const lockStep = (pattern: number, slot: number, step: number, values: Partial<Tone>) => {
  const key = `${pattern}.${slot}.${step}`;
  set({ locks: { ...state.locks, [key]: { ...state.locks[key], ...values } } });
};
export const toneAt = (slot: number, step: number | null, pattern = state.pattern): Tone =>
  ({ ...state.tones[slot], ...(step === null ? {} : state.locks[`${pattern}.${slot}.${step}`]) });

/** The first key after holding "pattern" starts a chain, the keys after it add to it. */
export const chainKey = (pattern: number) => {
  const chain = state.used ? [...state.chain, pattern].slice(0, CHAIN_MAX) : [pattern];
  set({ chain, used: true, ...(state.playing ? { chainWaiting: state.chainWaiting || !state.used } : { chainAt: 0, pattern: chain[0] }) });
};
/** Moves to the pattern for the next bar. */
export const nextBar = () => {
  const chainAt = state.chainWaiting ? 0 : (state.chainAt + 1) % state.chain.length;
  if (state.chain[chainAt] !== state.pattern || chainAt !== state.chainAt || state.chainWaiting)
    set({ chainAt, chainWaiting: false, pattern: state.chain[chainAt] });
};

export const setTempo = (bpm: number) => set({ bpm: clampTempo(bpm) });

export const setTone = (patch: Partial<Tone>) =>
  set({ tones: state.tones.map((tone, i) => (i === state.slot ? { ...tone, ...patch } : tone)) });

export const rollPattern = (roll: number) => {
  const before = state.patterns[state.pattern];
  set({ roll, undo: { pattern: state.pattern, before }, patterns: replacePattern(state.pattern, reshuffle(before, roll)) });
};

export const undoRoll = () => {
  if (!state.undo) return;
  set({ patterns: replacePattern(state.undo.pattern, state.undo.before), undo: null, roll: null });
};
