import { clampTempo, reshuffle, starterPatterns, toggleStep, ROOT_KEY, SLOTS, type Pattern } from './pattern';

export type Mode = 'sound' | 'pattern' | 'bpm' | 'fx' | 'rec' | null;
export type GadgetId = 'sampler' | 'd20';
export type Unit = 'bpm' | 'pat' | 'snd' | 'arm' | 'key' | 'vol' | 'frq' | 'res' | 'd20';

/** pitch counts scale steps, the other three run 0 to 1. */
export interface Tone { pitch: number; volume: number; cutoff: number; resonance: number }

export const FX = ['loop', 'stutter', 'oct up', 'oct dn', 'reverse', 'retrig'];

export interface DeskState {
  held: GadgetId | null;
  flipped: boolean;
  lamp: boolean;
  muted: boolean;
  playing: boolean;
  bpm: number;
  mode: Mode;
  write: boolean;
  filterPage: boolean;
  fx: number | null;
  slot: number;
  pattern: number;
  /** Pattern waiting for the end of the bar. */
  queued: number | null;
  /** Slot that takes the next sound made on the desk. */
  armed: number | null;
  recording: boolean;
  recorded: number[];
  patterns: Pattern[];
  tones: Tone[];
  lastKey: number[];
  roll: number | null;
  undo: { pattern: number; before: Pattern } | null;
  /** What the audio clock is playing right now. */
  beat: { step: number; hits: number[] };
  readout: { unit: Unit; value: number } | null;
}

let state: DeskState = {
  held: null, flipped: false, lamp: true, muted: false,
  playing: false, bpm: 120, mode: null, write: false, filterPage: false, fx: null,
  slot: 1, pattern: 0, queued: null, armed: null, recording: false, recorded: [],
  patterns: starterPatterns(),
  tones: Array.from({ length: SLOTS }, () => ({ pitch: 0, volume: 0.75, cutoff: 1, resonance: 0 })),
  lastKey: Array(SLOTS).fill(ROOT_KEY),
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
export const show = (unit: Unit, value: number) => {
  clearTimeout(readoutTimer);
  set({ readout: { unit, value } });
  readoutTimer = setTimeout(() => set({ readout: null }), 1400);
};

const replacePattern = (index: number, pattern: Pattern) =>
  state.patterns.map((old, i) => (i === index ? pattern : old));

export const toggle = (slot: number, step: number) =>
  set({ patterns: replacePattern(state.pattern, toggleStep(state.patterns[state.pattern], slot, step, state.lastKey[slot])) });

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
