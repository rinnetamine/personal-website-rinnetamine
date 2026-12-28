import { clampTempo, emptyPattern, starterPatterns, toggleStep, ROOT_KEY, SLOTS, type Pattern } from './pattern';

export type Held = 'sound' | 'pattern' | 'bpm' | 'fx' | 'rec' | null;
export type GadgetId = 'po33' | 'flipper' | 'switch' | '3ds' | 'psp' | 'camcorder' | 'cybershot';
/** The memory card of the camcorder, and that of the Cyber-shot. */
export type CardId = 'video' | 'duo';
export type CardPlace = 'home' | 'desk' | 'psp';
export type View = 'front' | 'back' | 'top' | 'bottom' | 'left' | 'right';

/** pitch counts scale steps. filter runs from low-pass (-1) through open (0) to high-pass (1). The rest run 0 to 1. */
export interface Tone { pitch: number; volume: number; filter: number; resonance: number; start: number; length: number }
export const PAGES = ['tone', 'filter', 'trim'] as const;
export const CHAIN_MAX = 128;

export const FX = [
  'loop 16', 'loop 12', 'loop short', 'loop shorter', 'unison', 'unison low', 'octave up', 'octave down',
  'stutter 4', 'stutter 3', 'scratch', 'scratch fast', '6/8 quantize', 'retrigger', 'reverse', 'no effect',
];

/** A recorded clip. The pictures themselves are kept apart, by the clip's id. */
export interface Clip { id: number; seconds: number; /** Where a flash cut it, in seconds. */ cuts: number[] }

export interface Camcorder {
  on: boolean; movie: boolean; menu: boolean; grid: boolean; steady: boolean;
  zoom: number; light: boolean; focus: { x: number; y: number } | null;
  battery: boolean; card: boolean;
  /** Covers that stand open: DC IN and A/V door, card door, shoe cover. */
  door: boolean; hatch: boolean; shoe: boolean;
  /** What is plugged in. */
  mic: boolean; phones: boolean; hdmi: boolean; usb: boolean; dc: boolean; av: boolean; lead: boolean; tripod: boolean;
  recording: boolean; clips: Clip[]; stills: number[];
  /** Playback: which clip, and whether it stands still. */
  play: boolean; at: number; paused: boolean;
  /** The clip that the sampler triggered last, while the two stand together. */
  cut: { clip: number; n: number } | null;
}
export interface Cybershot {
  on: boolean; home: boolean; movie: boolean; play: boolean; slides: boolean;
  zoom: number; flash: 'auto' | 'on' | 'off'; timer: 0 | 2 | 10; burst: boolean; smile: boolean; ev: number; focus: { x: number; y: number } | null;
  /** Seconds left on the self-timer. */
  count: number;
  battery: boolean; card: boolean; door: boolean; usb: boolean; tripod: boolean;
  recording: boolean; clips: Clip[]; photos: number[]; at: number;
  /** How far the sampler has read the photo on the screen, 0 to 1. */
  scan: number | null;
}

/** Something that Flipper caught: up to 16 steps, each a key on the scale or a rest. */
export interface Signal { id: number; name: string; kind: 'sub' | 'nfc' | 'ir' | 'key' | 'beat'; bpm: number; notes: (number | null)[] }
export type FlipperPage = 'home' | 'menu' | 'sub' | 'nfc' | 'ir' | 'gpio' | 'key' | 'tunes' | 'saved' | 'settings' | 'passport' | 'beat' | 'photo';
export interface Flipper {
  on: boolean; page: FlipperPage; row: number; light: boolean; quiet: boolean;
  card: boolean; usb: boolean; cord: boolean;
  /** What stands in the pins: a board with a lamp in 1 to 8, a louder horn in 9 to 18. */
  board: boolean; horn: boolean;
  pin: number; high: number[]; band: number;
  saved: Signal[];
  /** How far a catch has come, 0 to 1. */
  catching: number | null;
  /** The tune on the buzzer and the step it is at. */
  playing: { name: string; notes: (number | null)[]; step: number } | null;
  /** The dolphin: how happy it was at that moment, how much it has eaten since, what it has learned. */
  mood: number; since: number; meals: number; xp: number;
  /** What it brought home from its last visit to the 3DS, and how often it was called while it was away. */
  souvenir: number; calls: number;
}
export type PspApp = 'music' | 'video' | 'photo' | 'race' | 'near' | 'ball' | 'clips' | null;
export interface Psp {
  on: boolean; section: number; row: number; app: PspApp;
  playing: boolean; song: string | null; look: number; info: boolean;
  disc: boolean; stickDoor: boolean; stick: boolean; cover: boolean; battery: boolean;
  wlan: boolean; usb: boolean; phones: boolean; dc: boolean; cord: boolean; mic: boolean;
  volume: number; bright: number; mute: boolean; theme: number; keys: boolean;
  /** The analog nub, 0 (left) to 1 (right). */
  nub: number;
  /** The song that the sampler wrote onto the disc, and how much of it is written while it does. */
  written: { bars: Pattern[]; bpm: number } | null; writing: number | null;
  /** The racing game: which track, weather and car, and which of them Flipper has unlocked. */
  drive: boolean; paused: boolean; view: number; radio: boolean;
  track: number; weather: number; car: number; paint: number | null; unlocked: string[];
  /** How slowly it plays the camcorder's clips, in steps, and which photo of the Cyber-shot the car wears, counted from the newest. */
  slow: number; skin: number;
}

export type DsPage = 'home' | 'sketch' | 'camera' | 'album' | 'boat' | 'pond' | 'settings' | 'roll' | 'map' | 'eye' | 'stereo' | 'hero';
export interface Stroke { points: [x: number, y: number][]; colour: number; thick: boolean }
/** Something drawn onto the PSP's race track: how far along the lap, and where on the road, -1 to 1. */
export interface Hurdle { z: number; x: number; kind: 'ramp' | 'crate' }
export interface Ds {
  on: boolean; page: DsPage; row: number; info: boolean;
  /** The 3D slider and the volume slider, 0 to 1, and the circle pad, 0 (left) to 1 (right). */
  depth: number; volume: number; stick: number;
  wifi: boolean; sdDoor: boolean; sd: boolean; game: boolean; phones: boolean; dc: boolean; cord: boolean;
  /** The stylus is out of its slot. */
  stylus: boolean;
  /** Where the pen is on the lower screen, 320 by 240, and whether it touches. */
  pen: [x: number, y: number] | null; touching: boolean;
  theme: number; keys: boolean; bright: number; large: boolean;
  /** How often its infrared window has said hello. */
  sent: number;
  strokes: Stroke[]; colour: number; tune: boolean;
  /** The camera that looks to you, and the 3D photos on the SD card. */
  inner: boolean; photos: number[]; at: number;
  /** How far its two outer cameras stand apart, in four steps. */
  apart: number;
  boat: { x: number; lane: number; score: number; lives: number; run: boolean; hops: number };
  pond: { x: number; y: number; food: number; night: boolean };
  /** The cell of the piano roll that the keys are at. */
  cell: [step: number, key: number];
  hurdles: Hurdle[]; tool: Hurdle['kind'] | 'none'; spot: [z: number, x: number];
  /** Where the fisheye bulges, 0 to 1. */
  bulge: [x: number, y: number];
  /** The Cyber-shot's two photos for a 3D one, and how far it has stepped aside, in steps of 7 mm. */
  pair: number[]; aside: number;
}

export type LitePage = 'home' | 'kite' | 'beat' | 'ball' | 'heroes' | 'album' | 'keys' | 'settings';
/** What Flipper can drop into the platform game, or the Cyber-shot. */
export type ItemKind = 'spring' | 'shield' | 'wind' | 'bridge' | 'magnet';
export interface Lite {
  on: boolean; page: LitePage; row: number; info: boolean;
  /** Both sticks, from -1 to 1. */
  left: [x: number, y: number]; right: [x: number, y: number];
  volume: number; theme: number; keys: boolean; bright: number; large: boolean;
  gameDoor: boolean; game: boolean; sdDoor: boolean; sd: boolean; phones: boolean; usb: boolean;
  /** Pictures of its own screen on the microSD card. */
  shots: number[]; at: number;
  /** The key that was tried last on the page that shows them all. */
  tried: string; tries: number;
  /** The platform game: which level, whether someone plays it, and how it stands. A film level is one that the camcorder made. */
  level: number; film: number | null; drive: boolean; paused: boolean; far: boolean;
  feathers: number; hearts: number; end: 'won' | 'lost' | null; pocket: ItemKind | null; won: number[];
  /** Who walks through it: one of its own heroes, or behind them the things that the Cyber-shot cut out. */
  hero: number; cuts: number[];
  /** The hero has walked over to the 3DS. */
  over: boolean;
  /** The rhythm game: whether it runs without the sampler, and how it goes. */
  run: boolean; good: number; miss: number; stray: number; streak: number;
  /** The ball game: the points of the Switch and of the other side, and its speed. */
  points: [number, number]; pace: number; rally: boolean;
}

export interface DeskState {
  held: GadgetId | null;
  /** Where the middle of each device lies on the desk, in desk units, and how far a pair has turned it, in degrees. */
  at: Record<GadgetId, [x: number, y: number]>;
  yaw: Partial<Record<GadgetId, number>>;
  /** The device that a finger or the mouse is moving across the desk. */
  dragging: GadgetId | null;
  /** The device that was just put down or moved by key. Only such a one starts a pair, and not one that was pushed aside. */
  moved: GadgetId | null;
  /** Where the cameras' cards are, and the one that someone is carrying. */
  cards: Record<CardId, { in: CardPlace; at: [x: number, y: number] }>;
  carried: CardId | null;
  /** Pairs that are running, by name. */
  pairs: string[];
  camcorder: Camcorder;
  cybershot: Cybershot;
  flipper: Flipper;
  psp: Psp;
  ds: Ds;
  lite: Lite;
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
  /** Notes that stay silent for now, by "slot.step": they were missed in the rhythm game. */
  rests: string[];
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

  /** What the audio clock is playing right now. */
  beat: { step: number; hits: number[] };
  readout: string | null;
}

export const plainTone = (): Tone => ({ pitch: 0, volume: 0.75, filter: 0, resonance: 0, start: 0, length: 1 });

export const CAMCORDER: Camcorder = {
  on: true, movie: true, menu: false, grid: true, steady: true, zoom: 0, light: false, focus: null, battery: true, card: true, door: false, hatch: false, shoe: false,
  mic: false, phones: false, hdmi: false, usb: false, dc: false, av: false, lead: false, tripod: false, recording: false, clips: [], stills: [], play: false, at: 0, paused: false, cut: null,
};
/** Someone pressed play with the cover shut, so it shows its last photo. */
export const CYBERSHOT: Cybershot = {
  on: true, home: false, movie: false, play: true, slides: false, zoom: 0, flash: 'auto', timer: 0, burst: false, smile: false, ev: 0, focus: null, count: 0,
  battery: true, card: true, door: false, usb: false, tripod: false, recording: false, clips: [], photos: [], at: 0, scan: null,
};
export const FLIPPER: Flipper = {
  on: true, page: 'home', row: 0, light: true, quiet: false, card: true, usb: false, cord: false, board: false, horn: false, pin: 0, high: [], band: 1,
  saved: [], catching: null, playing: null, mood: 60, since: 0, meals: 0, xp: 0, souvenir: 0, calls: 0,
};
export const PSP: Psp = {
  on: true, section: 2, row: 0, app: null, playing: false, song: null, look: 0, info: false, disc: true, stickDoor: false, stick: true, cover: true, battery: true,
  wlan: false, usb: false, phones: false, dc: false, cord: false, mic: false, volume: 4, bright: 2, mute: false, theme: 0, keys: true, nub: 0.5, written: null, writing: null,
  drive: false, paused: false, view: 0, radio: false, track: 0, weather: 0, car: 0, paint: null, unlocked: [], slow: 0, skin: 0,
};

export const DS: Ds = {
  on: true, page: 'home', row: 0, info: false, depth: 0.7, volume: 0.8, stick: 0.5, wifi: true, sdDoor: false, sd: true, game: true, phones: false, dc: false, cord: false, stylus: false, pen: null, touching: false,
  theme: 0, keys: true, bright: 2, large: false, sent: 0, strokes: [], colour: 0, tune: false, inner: false, photos: [], at: 0, apart: 1,
  boat: { x: 1, lane: 1, score: 0, lives: 3, run: false, hops: 0 }, pond: { x: 160, y: 110, food: 0, night: false }, cell: [0, 8], hurdles: [], tool: 'ramp', spot: [300, 0], bulge: [0.5, 0.5], pair: [], aside: 0,
};

export const LITE: Lite = {
  on: true, page: 'home', row: 0, info: false, left: [0, 0], right: [0, 0], volume: 4, theme: 0, keys: true, bright: 2, large: false,
  gameDoor: false, game: true, sdDoor: false, sd: true, phones: false, usb: false, shots: [], at: 0, tried: '', tries: 0,
  level: 0, film: null, drive: false, paused: false, far: false, feathers: 0, hearts: 3, end: null, pocket: null, won: [], hero: 0, cuts: [], over: false,
  run: false, good: 0, miss: 0, stray: 0, streak: 0, points: [0, 0], pace: 1, rally: false,
};

let state: DeskState = {
  at: { po33: [1160, 300], camcorder: [1730, 600], flipper: [245, 630], switch: [420, 950], cybershot: [1240, 1000], psp: [1090, 690], '3ds': [690, 300] },
  yaw: { camcorder: 24 }, dragging: null, moved: null, pairs: [], cards: { video: { in: 'home', at: [0, 0] }, duo: { in: 'home', at: [0, 0] } }, carried: null, camcorder: CAMCORDER, cybershot: CYBERSHOT, flipper: FLIPPER, psp: PSP, ds: DS, lite: LITE,
  held: null, view: 'front', zoom: 1, look: null, lamp: true, muted: false,
  playing: false, bpm: 120, swing: 0, volume: 1, hold: null, used: false, write: false, page: 0, fx: null,
  slot: 1, pattern: 0, chain: [0], chainAt: 0, chainWaiting: false, armed: null, recording: false, recorded: [],
  patterns: starterPatterns(), locks: {}, stepFx: {}, rests: [], tweak: null,
  tones: Array.from({ length: SLOTS }, plainTone),
  lastKey: Array(SLOTS).fill(ROOT_KEY),
  power: true, tabBroken: false, lineIn: false, headphones: false, stand: false, lid: 0, lidTurn: 0, open: { '3ds': true },
  beat: { step: -1, hits: [] },
  readout: null,
};

const listeners = new Set<() => void>();
export const get = () => state;
export const set = (patch: Partial<DeskState>) => {
  state = { ...state, ...patch };
  listeners.forEach((fn) => fn());
};
export const setCam = (patch: Partial<Camcorder>) => set({ camcorder: { ...state.camcorder, ...patch } });
export const setCyber = (patch: Partial<Cybershot>) => set({ cybershot: { ...state.cybershot, ...patch } });
export const setFlipper = (patch: Partial<Flipper>) => set({ flipper: { ...state.flipper, ...patch } });
export const setPsp = (patch: Partial<Psp>) => set({ psp: { ...state.psp, ...patch } });
export const setDs = (patch: Partial<Ds>) => set({ ds: { ...state.ds, ...patch } });
export const setLite = (patch: Partial<Lite>) => set({ lite: { ...state.lite, ...patch } });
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

/** Punches a note in, or out again, while the pattern runs. */
export const punch = (slot: number, step: number, key: number | null) =>
  set({ ...(key === null && { locks: without(state.locks, `${state.pattern}.${slot}.${step}.`) }), patterns: replacePattern(state.pattern, state.patterns[state.pattern].map((row, s) => (s === slot ? row.map((cell, i) => (i === step ? key : cell)) : row))) });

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
