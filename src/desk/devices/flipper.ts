/** Flipper Zero: what its keys do, the dolphin that lives in it, and what its screen shows. All signals are pretend. */
import { deviceSound, lampClick } from '../audio';
import { emit, gaze, on } from '../bus';
import { cover } from '../film';
import { keyToSemitones, STEPS } from '../pattern';
import { get, set, setFlipper, type DeskState, type FlipperPage, type Signal } from '../store';
import { buzz, chime, chirp, deny, horn, leaf, pin, plugClick, splash, tick, tray } from '../sounds';
import type { Control, Keys, Port } from './control';

const me = () => get().flipper;
export const powered = (s = get()) => s.flipper.on;
const sound = (make: () => Float32Array, level = 1, rate = 1) => deviceSound(make, level, rate);
/** The buzzer. The horn in its pins is louder and lower. */
const beep = (key: number, level = 0.5) => {
  const { quiet, horn: loud } = me();
  if (!quiet) sound(buzz, level * (loud ? 1.6 : 1), 2 ** ((keyToSemitones(key) + (loud ? -12 : 0)) / 12));
};

// ---- tunes ----

export const TUNES: { name: string; notes: (number | null)[]; bpm: number }[] = [
  { name: 'coast', bpm: 120, notes: [5, null, 8, 10, null, 8, 12, null, 10, null, 8, 5, null, 3, 5, null] },
  { name: 'thunder', bpm: 150, notes: [0, 0, null, 3, 0, 0, null, 5, 0, 0, null, 8, 7, 5, 3, 0] },
  { name: 'comet', bpm: 170, notes: [5, 7, 9, 10, 12, 14, 15, 17, null, 17, null, 15, null, 17, null, null] },
  { name: 'frost', bpm: 96, notes: [15, null, 13, null, 12, 13, null, 10, 12, null, 8, null, 10, null, null, null] },
];
let playing: ReturnType<typeof setTimeout> | undefined;
export function hush() { stopCatch(); clearTimeout(playing); if (me().playing) setFlipper({ playing: null }); }
/** Plays a tune once on the buzzer. */
export function playTune({ name, notes, bpm }: { name: string; notes: (number | null)[]; bpm: number }) {
  hush();
  const step = (n: number) => {
    if (n === notes.length) { setFlipper({ playing: null }); emit('tune', { from: 'flipper', name, notes }); return; }
    setFlipper({ playing: { name, notes, step: n } });
    if (notes[n] !== null) beep(notes[n]!, 0.55);
    playing = setTimeout(step, 15000 / bpm, n + 1);
  };
  step(0);
}
on('hush', hush);

// ---- signals ----

const BANDS = [315, 433, 868], ROOM = 8;
let ids = 0;
export const keepSignal = (signal: Omit<Signal, 'id'>) => {
  const f = me();
  if (!f.card) { sound(deny, 0.7, 1.7); return null; }
  const kept = { ...signal, id: ++ids };
  setFlipper({ saved: [...f.saved, kept].slice(-ROOM), xp: f.xp + 1 });
  return kept;
};
let catching: ReturnType<typeof setInterval> | undefined;
function stopCatch() { clearInterval(catching); if (me().catching !== null) setFlipper({ catching: null }); }
const NAMES: Record<string, () => string> = {
  sub: () => `${['gate', 'bell', 'weather'][Math.floor(Math.random() * 3)]} ${BANDS[me().band]}`,
  nfc: () => `card ${Math.floor(Math.random() * 65536).toString(16).padStart(4, '0')}`,
  ir: () => `remote ${10 + Math.floor(Math.random() * 90)}`,
  key: () => `key ${10 + Math.floor(Math.random() * 90)}`,
};
/** Listens for a moment, and keeps what it made up. */
function listen(kind: 'sub' | 'nfc' | 'ir' | 'key') {
  if (me().catching !== null) { stopCatch(); beep(3); return; }
  hush();
  setFlipper({ catching: 0 });
  sound(chirp, 0.4, 0.7);
  catching = setInterval(() => {
    const now = (me().catching ?? 0) + 0.07;
    if (now < 1) { setFlipper({ catching: now }); return; }
    stopCatch();
    const kept = keepSignal({ kind, name: NAMES[kind](), bpm: 140, notes: Array.from({ length: STEPS }, () => (Math.random() < 0.55 ? Math.floor(Math.random() * 13) : null)) });
    if (kept) { cheer(4); sound(chime, 0.4, 1.3); }
  }, 100);
}
const last = (kind: string) => me().saved.filter((s) => s.kind === kind).at(-1);
let blinked = -1e9;
/** The infrared window sends. The desk lamp understands. */
function sendInfrared(code: number) {
  blinked = performance.now();
  sound(chirp, 0.3, 1.6 + code * 0.25);
  setFlipper({ page: 'ir', row: code });
  if (code === 0) { const lamp = !get().lamp; set({ lamp }); lampClick(lamp); }
}

// ---- the dolphin ----

/** It gets bored by itself, a point every ten seconds. */
export const mood = (s = get(), now = performance.now()) => Math.max(0, Math.min(100, s.flipper.mood - (now - s.flipper.since) / 10000));
export const level = (s = get()) => 1 + Math.floor(s.flipper.xp / 3);
let said = { text: '', until: 0 }, jumped = -1e9, ate = -1e9;
const say = (text: string) => { said = { text, until: performance.now() + 1600 }; };
const cheer = (by: number) => setFlipper({ mood: Math.max(0, Math.min(100, mood() + by)), since: performance.now() });
function pet() { jumped = performance.now(); sound(splash, 0.8, 1); say(mood() > 70 ? 'whee!' : 'hello!'); cheer(12); }
function feed() {
  const full = me().meals > 3;
  sound(splash, 0.6, full ? 0.6 : 1.5);
  ate = performance.now();
  say(full ? 'too much' : 'yum!');
  cheer(full ? -8 : 10);
  setFlipper({ meals: me().meals + 1 });
  setTimeout(() => setFlipper({ meals: Math.max(0, me().meals - 1) }), 15000);
}
/** It has swum over to the 3DS. */
export const away = (s = get()) => s.pairs.includes('dolphin visit');
/** Nobody is home, so whoever wants something of it can only call. */
function call() { sound(chirp, 0.4, 1.2); setFlipper({ calls: me().calls + 1 }); emit('call', {}); }
/** What it wears once it is back from a visit. */
export const SOUVENIRS = ['nothing', 'a cap', 'a shell', 'glasses', 'a bow'];
export const leave = () => { sound(chirp, 0.5, 0.9); sound(splash, 0.7, 0.8); };
export const comeHome = () => { const f = me(); setFlipper({ souvenir: 1 + (f.souvenir % (SOUVENIRS.length - 1)), xp: f.xp + 2 }); cheer(25); jumped = performance.now(); say("i'm back!"); };
on('infrared', ({ from }) => { if (from !== 'flipper' && powered() && !away()) { jumped = performance.now(); say('oh, hello!'); cheer(4); } });
/** It notices when Flipper is carried across the desk. */
export function jolt() { if (!powered() || away()) return; jumped = performance.now(); say('whoa!'); cheer(-2); }

// ---- a photo that the dolphin lives in ----

/** The photo as dots: one for each dark spot. */
let scene: HTMLCanvasElement | null = null;
/** Where it stands in the picture and where it wants to go, which way it looks, and until when it smiles. */
const fin = { x: 128, to: 60, left: true, grin: -1e9, seen: 0 };
/** Turns a photo into one-bit dots. What is too bright or too dark for one is passed on to the dots beside it. */
export function picture(photo: HTMLCanvasElement) {
  const c = Object.assign(document.createElement('canvas'), { width: 128, height: 64 }), g = c.getContext('2d', { willReadFrequently: true })!;
  cover(g, photo, 0, 0, 128, 64);
  const image = g.getImageData(0, 0, 128, 64), { data } = image, grey = Float32Array.from({ length: 128 * 64 }, (_, i) => data[i * 4] * 0.3 + data[i * 4 + 1] * 0.59 + data[i * 4 + 2] * 0.11), sorted = grey.slice().sort();
  const low = sorted[Math.floor(sorted.length * 0.04)], range = Math.max(24, sorted[Math.floor(sorted.length * 0.9)] - low);
  for (let y = 0; y < 64; y++) for (let x = 0; x < 128; x++) {
    const i = y * 128 + x, v = Math.min(1.1, (grey[i] - low) / range), dark = v < 0.5, rest = (v - (dark ? 0 : 1)) * range;
    for (const [dx, dy, part] of [[1, 0, 7], [-1, 1, 3], [0, 1, 5], [1, 1, 1]]) if (x + dx >= 0 && x + dx < 128 && y + dy < 64) grey[i + dy * 128 + dx] += (rest * part) / 16;
    data.set([29, 17, 8, dark ? 255 : 0], i * 4);
  }
  g.putImageData(image, 0, 0);
  if (!scene) Object.assign(fin, { x: 128, to: 44 + Math.random() * 30, left: true });
  scene = c;
  sound(leaf, 0.5, 1.5);
}
export const forget = () => { scene = null; };
/** It smiles for a moment. Whoever watches for that hears of it. */
export function smile() {
  const now = performance.now();
  if (!scene || away() || !powered() || now - fin.grin < 2600) return;
  fin.grin = now; sound(splash, 0.6, 1.3); cheer(6); emit('smile', {});
}

/** Holds what is chosen under "saved" to an NFC reader. */
export function hand() {
  const f = me();
  blinked = performance.now();
  sound(chirp, 0.45, 1.05); setFlipper({ xp: f.xp + 1 });
  emit('tap', { signal: f.saved[f.row] ?? null });
}

// ---- keys ----

const MENU: [FlipperPage, string][] = [['sub', 'sub-ghz'], ['nfc', 'nfc'], ['ir', 'infrared'], ['gpio', 'gpio'], ['key', 'ibutton'], ['tunes', 'buzzer'], ['saved', 'saved'], ['settings', 'settings']];
const TURN = { up: -1, down: 1, left: -1, right: 1 } as const;
type Key = keyof typeof TURN | 'ok' | 'back';
const PITCH: Record<Key, number> = { up: 12, down: 7, left: 8, right: 10, ok: 15, back: 3 };
const go = (page: FlipperPage, row = 0) => { stopCatch(); setFlipper({ page, row }); };
let menuRow = 0;

export function press(key: Key) {
  const f = me(), { page, row } = f;
  if (!f.on) { if (key === 'ok' || key === 'back') { setFlipper({ on: true, page: 'home', row: 0 }); sound(chime, 0.5, 1.1); } else sound(tick, 0.4); return; }
  sound(tick, 0.7, 0.8 + PITCH[key] / 20);
  beep(PITCH[key], 0.16);
  const by = key in TURN ? TURN[key as keyof typeof TURN] : 0, tall = key === 'up' || key === 'down';
  const roll = (n: number) => setFlipper({ row: (row + by + n) % n });
  // Held to the reader in the Switch's right stick, OK hands over what is chosen.
  if (key === 'ok' && page === 'saved' && get().pairs.includes('item tap')) { hand(); return; }
  if (key === 'back') { hush(); if (page === 'home' && away()) call(); else if (page === 'home') { say('hm?'); cheer(1); } else if (page === 'menu' || page === 'passport' || page === 'beat' || page === 'photo') go('home'); else go('menu', menuRow); return; }
  switch (page) {
    case 'home':
      if (key === 'ok') go('menu', menuRow); else if (away() && key !== 'right' && key !== 'down') call(); else if (key === 'up') pet(); else if (key === 'left') feed(); else if (key === 'right') go('passport'); else go('saved');
      return;
    case 'menu':
      if (tall) { roll(MENU.length); menuRow = me().row; } else if (key === 'left') go('home'); else go(MENU[row][0]);
      return;
    case 'sub':
      if (key === 'ok') listen('sub'); else if (tall) { const s = last('sub'); if (s) playTune(s); else listen('sub'); } else setFlipper({ band: (f.band + by + 3) % 3 });
      return;
    case 'nfc': case 'key':
      if (key === 'ok' || !last(page)) listen(page); else playTune(last(page)!);
      return;
    case 'ir':
      if (tall) roll(3); else if (key === 'ok') sendInfrared(row); else listen('ir');
      return;
    case 'gpio':
      if (tall) setFlipper({ high: key === 'up' ? Array.from({ length: 16 }, (_, i) => i) : [] });
      else if (key === 'ok') setFlipper({ high: f.high.includes(f.pin) ? f.high.filter((p) => p !== f.pin) : [...f.high, f.pin] });
      else setFlipper({ pin: (f.pin + by + 16) % 16 });
      return;
    case 'tunes':
      if (tall) roll(TUNES.length); else if (f.playing && key === 'ok') hush(); else playTune(TUNES[row]);
      return;
    case 'saved': {
      const n = f.saved.length, signal = f.saved[row];
      if (!n) { if (key === 'ok') go('sub'); else go('menu', menuRow); } else if (tall) roll(n); else if (key === 'right') { hush(); setFlipper({ saved: f.saved.filter((s) => s !== signal), row: Math.max(0, row - 1) }); sound(tray, 0.4, 1.6); }
      else if (f.playing && key === 'ok') hush(); else playTune(signal);
      return;
    }
    case 'settings':
      if (tall) roll(3); else if (row === 0) setFlipper({ light: !f.light }); else if (row === 1) setFlipper({ quiet: !f.quiet }); else { hush(); setFlipper({ on: false, page: 'home', row: 0 }); sound(chime, 0.4, 0.6); }
      return;
    case 'passport': go(key === 'ok' ? 'menu' : 'home', key === 'ok' ? menuRow : 0); return;
    case 'photo': if (key === 'ok' || key === 'up') smile(); else if (key === 'down') feed(); else fin.to = Math.max(4, Math.min(90, fin.to + (key === 'left' ? -30 : 30))); return;
    case 'beat': if (key === 'ok') setFlipper({ quiet: !f.quiet }); else go('saved'); return;
  }
}

// ---- the case ----

type Place = [number, number, number];
const UP: Place = [0, 0, 1], DOWN: Place = [0, 0, -1], PINS: Place = [0, 1, 0], NEARBY: Place = [0, -1, 0], TAIL: Place = [1, 0, 0], NOSE: Place = [-1, 0, 0];
const PAD = [24.4, 6];
const on_ = (key: 'usb' | 'cord' | 'board' | 'horn', make: () => Float32Array, pitch: number) => () => { setFlipper({ [key]: !me()[key] }); sound(make, 0.7, me()[key] ? pitch : pitch * 0.85); if (key === 'horn' && me().horn) sound(horn, 0.5); };
const key = (id: Key, name: string, x: number, y: number, size: number): Control => ({ id, name, faces: UP, box: [x, y, 27, size, size, 2], press: () => press(id) });
export const CONTROLS: Control[] = [
  key('up', 'up', PAD[0], PAD[1] + 7.7, 6.6), key('down', 'down', PAD[0], PAD[1] - 7.7, 6.6), key('left', 'left', PAD[0] - 7.7, PAD[1], 6.6), key('right', 'right', PAD[0] + 7.7, PAD[1], 6.6),
  key('ok', 'OK', PAD[0], PAD[1], 7.4), key('back', 'back', 39.9, -0.8, 7.4),
  { id: 'board', name: (s) => (s.flipper.board ? 'pull the lamp board out of pins 1 to 8' : 'put a lamp board in pins 1 to 8'), faces: PINS, box: [-16.7, 20, 12.9, 21, 1, 7], press: on_('board', plugClick, 1.45), on: (s) => s.flipper.board },
  { id: 'horn', name: (s) => (s.flipper.horn ? 'pull the horn out of pins 9 to 18' : 'put a horn in pins 9 to 18'), faces: PINS, box: [16.8, 20, 12.9, 26, 1, 7], press: on_('horn', plugClick, 1.15), on: (s) => s.flipper.horn },
  { id: 'card', name: (s) => (s.flipper.card ? 'take the microSD card out' : 'put the microSD card in'), faces: NEARBY, box: [26.8, -20, 15, 14, 1, 5], press: () => { setFlipper({ card: !me().card }); sound(tray, 0.6, me().card ? 2.3 : 2); }, on: (s) => s.flipper.card },
  { id: 'usb', name: 'USB-C', faces: TAIL, box: [49.7, -4.5, 14.8, 1, 10, 5], press: on_('usb', plugClick, 1.7), on: (s) => s.flipper.usb },
  { id: 'cord', name: 'lanyard hole', faces: TAIL, box: [49.7, -16.8, 13.3, 1, 5, 5], press: on_('cord', leaf, 1.3), on: (s) => s.flipper.cord },
  { id: 'window', name: 'infrared window: send', faces: NOSE, box: [-49.5, -1, 11, 1, 12, 11], press: () => { if (powered()) sendInfrared(me().page === 'ir' ? me().row : 0); else sound(tick, 0.4); } },
  { id: 'contacts', name: 'iButton contacts: touch a key to them', faces: DOWN, box: [-41, -2, 1, 12, 9, 2], press: () => { if (!powered()) { sound(tick, 0.4); return; } sound(pin, 0.6, 0.7); if (me().page !== 'key') go('key'); listen('key'); } },
];
export const PORTS: Port[] = [
  { on: (s) => s.flipper.usb, shape: 'flat', at: [49.7, -4.5, 14.8], out: [1, 0, 0], wide: 8 },
  { on: (s) => s.flipper.cord, shape: 'cord', at: [46.5, -17, 13.3], out: [0.7, -0.7, 0] },
  { on: (s) => s.flipper.board, shape: 'board', at: [-16.7, 20, 12.9], out: [0, 1, 0], wide: 21 },
  { on: (s) => s.flipper.horn, shape: 'board', at: [16.8, 20, 12.9], out: [0, 1, 0], wide: 26 },
];
export const KEYS: Keys = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', Enter: 'ok', Backspace: 'back' };
/** The small light: blue while it listens, purple when it sends, orange while it charges. */
export const light = (s: DeskState, now: number): [string, number] => {
  const f = s.flipper;
  if (!f.on) return f.usb ? ['#ff8a1e', 1.2] : ['#000', 0];
  if (now - blinked < 500) return ['#b04bff', Math.floor((now - blinked) / 60) % 2 ? 3 : 0.3];
  if (f.catching !== null || (f.page === 'beat' && s.pairs.includes('buzzer beat'))) return ['#2f7dff', 1 + Math.sin(now / 90)];
  if (f.playing) return ['#35ff7a', f.playing.notes[f.playing.step] === null ? 0.2 : 2];
  return f.usb ? ['#ff8a1e', 1] : ['#000', 0];
};
/** Something on its screen moves by itself. */
export const lively = (s: DeskState, now: number) => powered(s) && (s.flipper.page === 'home' || s.flipper.page === 'beat' || s.flipper.page === 'photo' || s.flipper.catching !== null || !!s.flipper.playing || now - blinked < 700);

// ---- the screen, 128 by 64 dots ----

/** Small letters, five dots high and as wide as they need, each row a number whose bits are the dots. */
const GLYPHS: Record<string, [width: number, top: number, rows: number[]]> = {
  a: [4, 2, [6, 1, 7, 9, 7]], b: [4, 0, [8, 8, 14, 9, 9, 9, 14]], c: [3, 2, [3, 4, 4, 4, 3]], d: [4, 0, [1, 1, 7, 9, 9, 9, 7]], e: [4, 2, [6, 9, 15, 8, 7]], f: [3, 0, [3, 4, 6, 4, 4, 4, 4]], g: [4, 2, [7, 9, 9, 7, 1, 6]], h: [4, 0, [8, 8, 14, 9, 9, 9, 9]],
  i: [1, 0, [1, 0, 1, 1, 1, 1, 1]], j: [2, 0, [1, 0, 1, 1, 1, 1, 1, 2]], k: [4, 0, [8, 8, 9, 10, 12, 10, 9]], l: [1, 0, [1, 1, 1, 1, 1, 1, 1]], m: [5, 2, [30, 21, 21, 21, 21]], n: [4, 2, [14, 9, 9, 9, 9]], o: [4, 2, [6, 9, 9, 9, 6]], p: [4, 2, [14, 9, 9, 14, 8, 8]], q: [4, 2, [7, 9, 9, 7, 1, 1]], r: [3, 2, [5, 6, 4, 4, 4]],
  s: [4, 2, [7, 8, 6, 1, 14]], t: [3, 0, [2, 2, 7, 2, 2, 2, 1]], u: [4, 2, [9, 9, 9, 9, 7]], v: [5, 2, [17, 17, 10, 10, 4]], w: [5, 2, [17, 21, 21, 21, 10]], x: [4, 2, [9, 9, 6, 9, 9]], y: [4, 2, [9, 9, 9, 7, 1, 6]], z: [4, 2, [15, 1, 6, 8, 15]],
  0: [4, 0, [6, 9, 9, 9, 9, 9, 6]], 1: [2, 0, [1, 3, 1, 1, 1, 1, 1]], 2: [4, 0, [6, 9, 1, 2, 4, 8, 15]], 3: [4, 0, [14, 1, 1, 6, 1, 1, 14]], 4: [4, 0, [9, 9, 9, 15, 1, 1, 1]], 5: [4, 0, [15, 8, 14, 1, 1, 9, 6]], 6: [4, 0, [6, 8, 8, 14, 9, 9, 6]], 7: [4, 0, [15, 1, 1, 2, 2, 4, 4]], 8: [4, 0, [6, 9, 9, 6, 9, 9, 6]], 9: [4, 0, [6, 9, 9, 7, 1, 1, 6]],
  '-': [3, 3, [7]], "'": [1, 0, [1, 1]], ',': [1, 6, [1, 1]], '.': [1, 6, [1]], ':': [1, 3, [1, 0, 0, 1]], '!': [1, 0, [1, 1, 1, 1, 1, 0, 1]], '?': [4, 0, [6, 9, 1, 2, 2, 0, 2]], '+': [3, 3, [2, 7, 2]], '%': [4, 1, [9, 1, 2, 4, 8, 9]], ' ': [2, 0, []],
};
const wide = (t: string) => [...t].reduce((sum, c) => sum + (GLYPHS[c] ?? GLYPHS['?'])[0] + 1, -1);
function write(g: CanvasRenderingContext2D, t: string, x: number, y: number, align: 'left' | 'right' | 'center' = 'left') {
  if (align !== 'left') x -= align === 'right' ? wide(t) : Math.floor(wide(t) / 2);
  for (const c of t) {
    const [w, top, rows] = GLYPHS[c] ?? GLYPHS['?'];
    rows.forEach((row, j) => { for (let i = 0; i < w; i++) if (row & (1 << (w - 1 - i))) g.fillRect(x + i, y + top + j, 1, 1); });
    x += w + 1;
  }
}

/** My own dolphin, 34 by 20 dots, resting on the water. */
const DOLPHIN = [
  '..............####................', '............##....#...............', '..........###......#..............', '.......###...........###..........',
  '.....##.................##........', '....#.....................##......', '..#...##...................#.....', '..#....##....................#....',
  '.#............................#...', '#...#..........................#..', '.####.....#####.................#.', '.....#...#.....#............#...#.',
  '......###.......#..........#.#...#', '................#.........#...#..#', '...............#.........#.....##.', '..............#.........#.........',
  '..............#........#..........', '...............#......#...........', '................######............',
];
/** Ten by ten dots for each line of the menu. */
const ICONS: Record<string, string[]> = {
  sub: ['.#......#.', '#..#..#..#', '#.#....#.#', '#.#.##.#.#', '#.#.##.#.#', '#..#..#..#', '.#..##..#.', '....##....', '....##....', '...####...'],
  nfc: ['.......#..', '....#...#.', '.....#..#.', '.##..#...#', '####..#..#', '####..#..#', '.##..#...#', '.....#..#.', '....#...#.', '.......#..'],
  ir: ['....##....', '#...##...#', '.#......#.', '..........', '...####...', '..#....#..', '..#....#..', '.########.', '.#......#.', '.########.'],
  gpio: ['.#.#.#.#..', '.#.#.#.#..', '#########.', '#.......#.', '#.##....#.', '#.##....#.', '#.......#.', '#########.', '.#.#.#.#..', '.#.#.#.#..'],
  key: ['...####...', '..#....#..', '..#.##.#..', '..#....#..', '...####...', '....##....', '....##....', '....####..', '....##....', '....####..'],
  tunes: ['...######.', '...#....#.', '...######.', '...#....#.', '...#....#.', '...#....#.', '.###..###.', '####.####.', '####.####.', '.##...##..'],
  saved: ['.####.....', '#....####.', '#........#', '##########', '#........#', '#...##...#', '#.######.#', '#...##...#', '#........#', '##########'],
  settings: ['..#...#...', '..#...#...', '.###..#...', '..#...#.#.', '..#...#.#.', '..#...#.#.', '..#..###..', '..#...#...', '..#...#...', '..#...#...'],
};
const paint = (g: CanvasRenderingContext2D, rows: string[], x: number, y: number) => rows.forEach((row, j) => [...row].forEach((p, i) => { if (p === '#') g.fillRect(x + i, y + j, 1, 1); }));

/** A signal as pulses: the higher the note, the taller. */
function wave(g: CanvasRenderingContext2D, notes: (number | null)[], x: number, y: number, w: number, h: number, at: number, all = true) {
  const step = w / STEPS;
  notes.forEach((note, i) => {
    if (!all && i > at) return;
    const tall = note === null ? 0 : 3 + Math.round((note / 17) * (h - 3)), left = Math.round(x + i * step);
    for (let j = 0; j < step - 1; j++) g.fillRect(left + j, y - (j % 3 < 2 ? tall : 0), 1, j % 3 < 2 && tall ? tall : 1);
    if (i === at) g.fillRect(left, y + 3, Math.max(1, step - 1), 2);
  });
}

/** The screen. `t` is the time in milliseconds. */
export function draw(g: CanvasRenderingContext2D, s: DeskState, t: number) {
  const f = s.flipper, ink = '#1d1108', back = f.on ? (f.light ? '#ff9a2e' : '#7d5322') : '#221a10';
  g.fillStyle = back; g.fillRect(0, 0, 128, 64);
  if (!f.on) return;
  g.fillStyle = ink;
  const flip = (x: number, y: number, w: number, h: number, inner: () => void) => { g.fillRect(x + 1, y, w - 2, h); g.fillRect(x, y + 1, w, h - 2); g.fillStyle = back; inner(); g.fillStyle = ink; };
  const box = (x: number, y: number, w: number, h: number) => { g.fillRect(x + 1, y, w - 2, 1); g.fillRect(x + 1, y + h - 1, w - 2, 1); g.fillRect(x, y + 1, 1, h - 2); g.fillRect(x + w - 1, y + 1, 1, h - 2); };
  const title = (text: string, right = '') => { flip(0, 0, 128, 11, () => { write(g, text, 4, 2); write(g, right, 124, 2, 'right'); }); };
  const hint = (left: string, right = '') => { write(g, left, 3, 55); write(g, right, 125, 55, 'right'); };
  /** Up to three lines, the chosen one in the middle of them. */
  const list = (lines: [string, string?][], y = 13, icons?: string[]) => {
    const show = Math.min(lines.length, 3), first = Math.max(0, Math.min(lines.length - show, f.row - 1)), tall = 13;
    lines.slice(first, first + show).forEach(([line, side], i) => {
      const n = first + i, top = y + i * tall, inner = () => { if (icons) paint(g, ICONS[icons[n]], 4, top + 1); write(g, line, icons ? 19 : 5, top + 3); if (side) write(g, side, 118, top + 3, 'right'); };
      if (n === f.row) flip(0, top, 122, 12, inner); else inner();
    });
    if (lines.length > show) { for (let i = 0; i < show * tall; i += 3) g.fillRect(125, y + i, 1, 1); g.fillRect(124, y + Math.round((f.row / (lines.length - 1)) * (show * tall - 9)), 3, 8); }
  };
  const radio = (kind: 'sub' | 'nfc' | 'key', idle: string) => {
    const kept = f.saved.filter((x) => x.kind === kind).at(-1);
    if (f.catching !== null) {
      for (let x = 0; x < 122; x++) { const h = Math.abs(Math.sin(x * 0.9 + t / 60) * Math.sin(x * 0.23 + t / 210)) * 13 * Math.min(1, f.catching * 3); g.fillRect(3 + x, 31 - Math.round(h), 1, 1 + 2 * Math.round(h)); }
      box(3, 47, 122, 5); g.fillRect(5, 49, Math.round(118 * f.catching), 1); hint('listening', 'ok: stop');
    } else if (kept) {
      write(g, kept.name, 64, 14, 'center'); wave(g, kept.notes, 6, 44, 116, 18, f.playing?.name === kept.name ? f.playing.step : -1); hint(kind === 'sub' ? 'up: send' : 'left: send', 'ok: again');
    } else { paint(g, ICONS[kind], 59, 17); write(g, idle, 64, 34, 'center'); hint('', 'ok: read'); }
  };
  switch (f.page) {
    case 'home': home(g, s, t, ink, back); return;
    case 'menu': list(MENU.map(([, name]) => [name]), 2, MENU.map(([page]) => page)); hint('left: dolphin', 'ok: open'); return;
    case 'sub': title('sub-ghz', `${BANDS[f.band]} mhz`); radio('sub', 'pretend radio'); return;
    case 'nfc': title('nfc', '13.56 mhz'); radio('nfc', 'hold a card to its back'); return;
    case 'key': title('ibutton'); radio('key', 'touch the contacts'); return;
    case 'ir': {
      const unseen = s.pairs.includes('hidden light') && f.catching === null;
      title('infrared', unseen ? 'sending' : f.catching === null ? '' : 'learning');
      list([['desk lamp', s.lamp ? 'on' : 'off'], ['pretend tv'], ['pretend fan']], 14);
      if (t - blinked < 500) for (let i = 0; i < 3; i++) if ((t - blinked) / 90 > i) { g.fillRect(84 + i * 4, 30 - i * 2, 1, 5 + i * 4); }
      if (f.catching !== null) { box(3, 50, 122, 4); g.fillRect(5, 51, Math.round(118 * f.catching), 2); } hint(unseen ? 'only a camera sees it' : f.catching === null ? 'left: learn' : '', unseen ? '' : 'ok: send');
      return;
    }
    case 'gpio': {
      title('gpio', `pin ${f.pin + 1 + (f.pin > 7 ? 1 : 0)}: ${f.high.includes(f.pin) ? '3.3 v' : '0 v'}`);
      for (let i = 0; i < 16; i++) { const x = 3 + i * 7 + (i > 7 ? 8 : 0); box(x, 24, 7, 9); if (f.high.includes(i)) g.fillRect(x + 2, 26, 3, 5); if (i === f.pin) { g.fillRect(x + 3, 17, 1, 1); g.fillRect(x + 2, 16, 3, 1); g.fillRect(x + 1, 15, 5, 1); } }
      write(g, f.board ? (f.high.some((p) => p < 8) ? 'lamp board: lit' : 'lamp board') : 'pins 1-8 free', 3, 38); write(g, f.horn ? 'horn' : '', 125, 38, 'right'); hint('up: all on', 'ok: switch');
      return;
    }
    case 'tunes': title('buzzer', f.quiet ? 'muted' : ''); if (f.playing) { write(g, f.playing.name, 64, 14, 'center'); wave(g, f.playing.notes, 6, 44, 116, 18, f.playing.step); hint('', 'ok: stop'); } else { list(TUNES.map(({ name }) => [name]), 14); hint('', 'ok: play'); } return;
    case 'saved':
      title('saved', f.card ? `${f.saved.length} of ${ROOM}` : 'no card');
      if (f.playing) { write(g, f.playing.name, 64, 14, 'center'); wave(g, f.playing.notes, 6, 44, 116, 18, f.playing.step); hint('', 'ok: stop'); return; }
      if (!f.saved.length) { write(g, 'nothing caught yet', 64, 28, 'center'); hint('', 'ok: listen'); return; }
      list(f.saved.map(({ name, kind }) => [name, kind]), 14); hint('right: erase', s.pairs.includes('item tap') ? 'ok: hand over' : 'ok: play'); return;
    case 'settings': title('settings'); list([['backlight', f.light ? 'on' : 'off'], ['buzzer', f.quiet ? 'off' : 'on'], ['switch off']], 14); hint('', 'ok: change'); return;
    case 'photo': inPhoto(g, s, t, back); return;
    case 'passport': {
      box(0, 0, 128, 64); if (!away(s)) { paint(g, DOLPHIN, 6, 14); wear(g, f.souvenir, 6, 14, back); } g.fillRect(4, 40, 40, 1);
      const m = Math.round(mood(s, t));
      write(g, 'name: fin', 50, 8); write(g, `level ${level(s)}`, 50, 20); write(g, f.souvenir ? `has ${SOUVENIRS[f.souvenir]}` : m > 75 ? 'mood: happy' : m > 40 ? 'mood: fine' : 'mood: bored', 50, 32);
      box(50, 44, 72, 7); g.fillRect(52, 46, Math.round(68 * m / 100), 3); write(g, `${f.saved.length} caught`, 6, 48);
      return;
    }
    case 'beat': {
      const step = Math.max(0, s.beat.step), now = f.playing;
      title(now ? 'replaying' : 'catching the beat', `${s.bpm}`);
      if (now) { write(g, now.name, 64, 14, 'center'); wave(g, now.notes, 6, 46, 116, 20, step); } else { wave(g, heard, 6, 46, 116, 28, step, false); }
      hint(now ? 'saved' : 'from the sampler', `${step + 1} of 16`);
    }
  }
}
/** The notes that the sampler plays while Flipper listens to it. */
let heard: (number | null)[] = [];
export const hear = (notes: (number | null)[]) => { heard = notes; };
export { beep };

/** Drawn over the dolphin, whose upper left corner is given. */
function wear(g: CanvasRenderingContext2D, what: number, x: number, y: number, back: string) {
  const ink = g.fillStyle;
  if (what === 1) { g.fillRect(x + 9, y - 1, 10, 3); g.fillRect(x + 11, y - 3, 6, 2); g.fillRect(x + 6, y + 1, 4, 1); }
  if (what === 2) { for (const [i, j, w] of [[18, -4, 3], [17, -3, 5], [16, -2, 7], [16, -1, 7]]) g.fillRect(x + i, y + j, w, 1); g.fillStyle = back; for (const i of [17, 19, 21]) g.fillRect(x + i, y - 2, 1, 2); }
  if (what === 3) { g.fillRect(x + 5, y + 5, 5, 4); g.fillRect(x + 11, y + 5, 5, 4); g.fillRect(x + 10, y + 6, 1, 1); g.fillRect(x + 16, y + 5, 4, 1); g.fillStyle = back; g.fillRect(x + 6, y + 6, 1, 1); g.fillRect(x + 12, y + 6, 1, 1); }
  if (what === 4) { g.fillRect(x + 13, y - 1, 2, 2); for (const d of [-1, 1]) for (let i = 0; i < 3; i++) g.fillRect(x + (d < 0 ? 12 - i : 15 + i), y - 1 - i, 1, 2 + 2 * i); }
  g.fillStyle = ink;
}

/** The photo, with the dolphin in it. It walks in from the right, wanders about, and smiles now and then. */
function inPhoto(g: CanvasRenderingContext2D, s: DeskState, now: number, back: string) {
  const ink = g.fillStyle as string, hint = (t: string) => { g.fillStyle = back; g.fillRect(0, 54, 128, 10); g.fillStyle = ink; g.fillRect(0, 54, 128, 1); write(g, t, 64, 56, 'center'); };
  if (!scene) { write(g, 'waiting for a photo', 64, 26, 'center'); return; }
  g.imageSmoothingEnabled = false; g.drawImage(scene, 0, 0);
  if (away(s)) { hint('fin is on the 3ds'); return; }
  const dt = Math.min(0.1, (now - fin.seen) / 1000), grins = now - fin.grin < 1800;
  fin.seen = now;
  const way = fin.to - fin.x, walks = Math.abs(way) > 1 && !grins;
  if (walks) { fin.left = way < 0; fin.x += Math.sign(way) * Math.min(Math.abs(way), dt * 26); } else if (!grins && !gaze.still && Math.floor(now / 1000) % 9 === 0) fin.to = 4 + Math.random() * 86;
  const x = Math.round(fin.x), y = 33 - (walks && Math.floor(now / 160) % 2 ? 2 : 0) - (now - ate < 500 ? 3 : 0);
  const dots = (row: string, j: number, dx: number, dy: number) => [...row].forEach((p, i) => { if (p === '#') g.fillRect(x + (fin.left ? i : 33 - i) + dx, y + j + dy, 1, 1); });
  // Its own dots stand on a clear shape, so that the picture does not run through it.
  g.fillStyle = back;
  DOLPHIN.forEach((row, j) => { const a = row.indexOf('#'), b = row.lastIndexOf('#'); g.fillRect(x + (fin.left ? a : 33 - b) - 1, y + j - 1, b - a + 3, 3); });
  g.fillStyle = ink;
  DOLPHIN.forEach((row, j) => dots(grins && j === 6 ? row.replace('#...##', '#..#..') : row, j, 0, 0));
  if (grins) {
    // eyes shut, a wide mouth, and rays around the head
    ['.......#..#', '......#.##.', '.....#.....', '.####......'].forEach((row, j) => dots(row, 5 + j, 1, 0));
    for (const [i, j, w, h] of [[-6, 6, 4, 1], [-4, 0, 1, 3], [2, -5, 1, 3]]) g.fillRect(x + (fin.left ? i : 34 - i - w), y + j, w, h);
  }
  hint(grins ? 'smile!' : 'up: smile    down: feed');
}

function home(g: CanvasRenderingContext2D, s: DeskState, now: number, ink: string, back: string) {
  const f = s.flipper, t = now / 1000, m = mood(s, now), gone = away(s), sleeps = !gone && !s.lamp && s.held !== 'flipper';
  write(g, `level ${level(s)}`, 3, 1);
  if (f.card) { g.fillRect(96, 1, 5, 7); g.fillRect(101, 3, 1, 5); }
  if (f.usb) { g.fillRect(88, 1, 2, 4); g.fillRect(87, 4, 4, 1); g.fillRect(88, 5, 2, 4); }
  g.fillRect(107, 1, 16, 1); g.fillRect(107, 7, 16, 1); g.fillRect(107, 1, 1, 7); g.fillRect(122, 1, 1, 7); g.fillRect(123, 3, 2, 3); g.fillRect(109, 3, f.usb ? 4 + (Math.floor(t * 3) % 4) * 3 : 10, 3);
  g.fillRect(0, 10, 128, 1);
  // It jumps when it is happy to see you, lies low when it is bored, and bobs with the swell.
  const leap = (now - jumped) / 900, high = leap > 0 && leap < 1 ? Math.sin(leap * Math.PI) * 11 : 0;
  const y = 22 + Math.round(Math.sin(t * (m > 40 ? 1.6 : 0.8)) * 1.5 - high + (m < 40 ? 4 : 0) + (sleeps ? 3 : 0)), shut = sleeps || t % 4 > 3.8;
  if (gone) { for (let i = 0; i < 3; i++) if ((t * 1.5) % 4 > i) { g.fillRect(14 - i * 4, 26 - i * 2, 1, 5 + i * 4); } write(g, 'fin is on the 3ds', 64, 27, 'center'); }
  else DOLPHIN.forEach((row, j) => [...row].forEach((p, i) => { if (p === '#' && !(shut && j === 6 && i < 9 && i > 6)) g.fillRect(28 + i, y + j, 1, 1); }));
  if (shut && !gone) g.fillRect(34, y + 7, 3, 1);
  if (!gone) wear(g, f.souvenir, 28, y, back);
  const meal = (now - ate) / 700;
  if (meal > 0 && meal < 1) { const x = 8 + meal * 16, fy = 14 + meal * 15; g.fillRect(x, fy + 1, 5, 2); g.fillRect(x + 1, fy, 3, 4); g.fillRect(x + 6, fy, 1, 4); }
  // sea
  for (let x = 0; x < 128; x++) {
    const top = 47 + Math.round(Math.sin(x / 7 + t * 1.8) * 1.6);
    g.fillStyle = back; g.fillRect(x, top, 1, 6); g.fillStyle = ink; g.fillRect(x, top, 1, 1);
    if ((x + Math.floor(t * 6)) % 9 < 4) g.fillRect(x, top + 5, 1, 1);
  }
  const words = gone ? '' : now < said.until ? said.text : sleeps ? 'zzz' : m < 25 ? 'so bored' : '';
  if (words) { const w = wide(words) + 8; g.fillRect(66, 13, w, 1); g.fillRect(66, 24, w, 1); g.fillRect(65, 14, 1, 10); g.fillRect(65 + w, 14, 1, 10); g.fillRect(63, 25, 2, 1); write(g, words, 70, 15); }
  else if (!gone) { g.beginPath(); g.arc(104, 23, 6, 0, 7); g.fill(); g.fillStyle = back; g.beginPath(); g.arc(101, 21, 5, 0, 7); g.fill(); g.fillStyle = ink; }
  g.fillStyle = back; g.fillRect(0, 54, 128, 10); g.fillStyle = ink;
  if (gone) write(g, 'up: call it', 3, 55); else { write(g, 'left: feed', 3, 55); write(g, 'up: pet', 51, 55); } write(g, 'ok: menu', 125, 55, 'right');
}
