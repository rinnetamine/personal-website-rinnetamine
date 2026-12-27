// Sampler rules with no audio or DOM, so tests can load this file on its own.
export type Note = { slot: number; key: number };
/** 16 steps, each holding the notes that start on it. */
export type Pattern = Note[][];
export type Effect = 'loop' | 'stutter' | 'up' | 'down' | 'reverse' | 'retrigger';
export type Bank = { patterns: Pattern[]; current: number; undo: { index: number; pattern: Pattern }[] };

export const EFFECTS: Effect[] = ['loop', 'stutter', 'up', 'down', 'reverse', 'retrigger'];
export const PRESETS = [80, 120, 140];
export const FIRST_DRUM = 8;

export const clampBpm = (bpm: number) => Math.min(240, Math.max(60, Math.round(bpm)));
export const stepSeconds = (bpm: number) => 60 / bpm / 4;
export const emptyPattern = (): Pattern => Array.from({ length: 16 }, () => []);

/** A melodic slot plays one note per step. A drum slot can stack different keys. */
const clashes = (a: Note, b: Note) => a.slot === b.slot && (a.slot < FIRST_DRUM || a.key === b.key);
export const stepHas = (step: Note[], note: Note) => step.some((n) => clashes(n, note));
const place = (step: Note[], note: Note) => [...step.filter((n) => !clashes(n, note)), note];

export function toggleStep(pattern: Pattern, index: number, note: Note): Pattern {
  return pattern.map((step, i) => {
    if (i !== index) return step;
    const same = step.some((n) => n.slot === note.slot && n.key === note.key);
    return same ? step.filter((n) => !clashes(n, note)) : place(step, note);
  });
}

export const editBank = (bank: Bank, pattern: Pattern): Bank => ({
  ...bank,
  patterns: bank.patterns.map((p, i) => (i === bank.current ? pattern : p)),
});

/** Deals the pattern's own notes onto new steps: a 1 fills one step, a 20 fills all sixteen. */
export function reshuffle(pattern: Pattern, roll: number, random = Math.random): Pattern {
  const own = pattern.flat();
  const notes = own.length ? own : BEATS[0].flat();
  const pick = () => notes[Math.floor(random() * notes.length)];
  const chosen = Array.from({ length: 16 }, (_, step) => ({
    step,
    // Beats and half beats win more often, so a low roll still has a pulse.
    score: random() + (step % 4 === 0 ? 0.6 : step % 2 === 0 ? 0.25 : 0),
  }))
    .sort((a, b) => b.score - a.score)
    .slice(0, Math.ceil((roll * 16) / 20));
  const next = emptyPattern();
  for (const { step } of chosen) {
    next[step] = [pick()];
    if (random() < roll / 25) next[step] = place(next[step], pick());
    if (random() < roll / 50) next[step] = place(next[step], pick());
  }
  return next;
}

export function rollBank(bank: Bank, roll: number, random = Math.random): Bank {
  const pattern = bank.patterns[bank.current];
  return { ...editBank(bank, reshuffle(pattern, roll, random)), undo: [...bank.undo, { index: bank.current, pattern }] };
}

export function undoRoll(bank: Bank): Bank {
  const last = bank.undo[bank.undo.length - 1];
  if (!last) return bank;
  return { patterns: bank.patterns.map((p, i) => (i === last.index ? last.pattern : p)), current: last.index, undo: bank.undo.slice(0, -1) };
}

/** Which step sounds on a given tick. `from` is the tick on which the effect was switched on. */
export function stepAt(tick: number, effect: Effect | null, from = 0) {
  if (effect === 'loop') return (from + ((tick - from) % 2)) % 16;
  if (effect === 'retrigger') return (tick - from) % 4;
  if (effect === 'reverse') return 15 - (tick % 16);
  return tick % 16;
}

const beat = (...lines: [slot: number, key: number, steps: number[]][]) => {
  const pattern = emptyPattern();
  for (const [slot, key, steps] of lines) for (const s of steps) pattern[s].push({ slot, key });
  return pattern;
};
const BEATS = [
  beat(
    [8, 0, [0, 7, 10]], [8, 3, [4, 12]], [8, 4, [15]], [8, 6, [0, 4, 8, 12]], [8, 7, [2, 3, 6, 10, 11]], [8, 8, [14]],
    [0, 0, [0, 3]], [0, 5, [7, 10]], [0, 6, [13]],
    [1, 0, [0]], [1, 5, [8]],
    [2, 9, [2]], [2, 8, [5]], [2, 4, [6, 14]], [2, 7, [9]], [2, 6, [12]],
  ),
  beat(
    [8, 0, [0, 4, 8, 12]], [8, 5, [4, 12]], [8, 8, [2, 6, 10, 14]], [8, 7, [1, 3, 5, 7, 9, 11, 13, 15]],
    [0, 0, [2, 3, 6]], [0, 3, [10, 11]], [0, 4, [14]],
    [1, 0, [3]], [1, 3, [11]],
  ),
  beat(
    [10, 0, [0, 6, 11]], [10, 5, [3, 14]], [10, 9, [4, 12]], [8, 1, [0, 8]], [8, 12, [2, 6, 10, 14]],
    [3, 0, [0]], [3, 4, [6]], [3, 2, [11]],
  ),
];
export const newBank = (): Bank => ({
  patterns: Array.from({ length: 16 }, (_, i) => BEATS[i] ?? emptyPattern()),
  current: 0,
  undo: [],
});
