export const STEPS = 16;
export const SLOTS = 16;
export const KEYS = 16;
export const ROOT_KEY = 5;
export const TEMPO_MIN = 60;
export const TEMPO_MAX = 240;
export const TEMPO_PRESETS = [80, 120, 140];

/** One row per sound slot, one cell per step: the key that was played (0-15), or null. */
export type Pattern = (number | null)[][];

export const isDrum = (slot: number) => slot >= 8;

export const emptyPattern = (): Pattern =>
  Array.from({ length: SLOTS }, () => Array<number | null>(STEPS).fill(null));

export const toggleStep = (pattern: Pattern, slot: number, step: number, note: number): Pattern =>
  pattern.map((row, s) => (s === slot ? row.map((cell, i) => (i === step ? (cell === null ? note : null) : cell)) : row));

export const countHits = (pattern: Pattern) => pattern.flat().filter((cell) => cell !== null).length;

export const clampTempo = (bpm: number) => Math.min(TEMPO_MAX, Math.max(TEMPO_MIN, Math.round(bpm)));

// A minor pentatonic. Every pitched gadget goes through here, so nothing can leave the key.
const SCALE = [0, 3, 5, 7, 10];
export const keyToSemitones = (key: number) => {
  const degree = key - ROOT_KEY;
  return 12 * Math.floor(degree / 5) + SCALE[((degree % 5) + 5) % 5];
};

const STARTER_KIT = [0, 1, 8, 9, 11];

/** How well a slot suits a step, so that sparse rolls still land on strong beats. */
const fit = (slot: number, step: number) => {
  if (slot === 8) return step % 8 === 0 ? 3 : step % 4 === 0 ? 1.6 : step % 2 === 0 ? 1 : 0.4;
  if (slot === 9 || slot === 10) return step % 8 === 4 ? 3 : 0.4;
  return step % 4 === 0 ? 1.6 : step % 2 === 0 ? 1.4 : 0.8;
};

/** d20 roll: 1 leaves a single hit, 20 fills nine cells in ten of the slots in use. */
export function reshuffle(pattern: Pattern, roll: number, random: () => number = Math.random): Pattern {
  const used = pattern.flatMap((row, slot) => (row.some((cell) => cell !== null) ? [slot] : []));
  const slots = used.length ? used : STARTER_KIT;
  const cells = slots.flatMap((slot) =>
    Array.from({ length: STEPS }, (_, step) => ({ slot, step, rank: random() * fit(slot, step) })),
  );
  const hits = Math.round(1 + ((roll - 1) / 19) * (cells.length * 0.9 - 1));
  const next = emptyPattern();
  for (const { slot, step } of cells.sort((a, b) => b.rank - a.rank).slice(0, hits)) {
    const notes = pattern[slot].filter((cell) => cell !== null);
    const pool = notes.length ? notes : isDrum(slot) ? [ROOT_KEY] : [3, 5, 6, 8];
    next[slot][step] = pool[Math.floor(random() * pool.length)];
  }
  return next;
}

const rows = (parts: Record<number, string>): Pattern => {
  const pattern = emptyPattern();
  // Each character is a key in hex, "." is a rest.
  for (const [slot, line] of Object.entries(parts))
    [...line.replaceAll(' ', '')].forEach((c, i) => (pattern[+slot][i] = c === '.' ? null : parseInt(c, 16)));
  return pattern;
};

const BEATS: Record<number, string>[] = [
  {
    0: '0..0 ..0. 1..1 ..3.', 1: '..8. .a.. 8..7 ....', 3: '5... .... 6... ....',
    8: '5..5 .... 5.5. ....', 9: '.... 5... .... 5..5', 11: '5.55 5.5. 5.55 5.5.', 12: '.... ..5. .... ..5.', 14: '...5 .... ..5. .5..',
  },
  {
    0: '0... 0..0 3... 1.0.', 4: '5... ..6. 8... ..6.', 2: 'a..8 ..a. .d.. a...',
    8: '5... 5... 5... 5...', 10: '.... 5... .... 5...', 11: '..5. ..5. ..5. ..55', 15: '5555 5555 5555 5555',
  },
  {
    0: '0.0. .0.. 0.0. .3.1', 6: '.... a.8. .... 7.5.', 7: 'a... ..c. .a.. f...',
    8: '5.5. ..5. .55. ....', 9: '.... 5... .... 5...', 13: '.... .... ...5 ..3.', 11: '5555 5.55 5555 5.55',
  },
];

export const starterPatterns = (): Pattern[] =>
  Array.from({ length: 16 }, (_, i) => (BEATS[i] ? rows(BEATS[i]) : emptyPattern()));
