/** The Switch Lite: what its keys, sticks, doors and slots do, and its home screen. The games are only fetched when one is opened. */
import { deviceSound, play, stop } from '../audio';
import { on } from '../bus';
import { keep, photos } from '../film';
import { get, set, setLite, subscribe, type DeskState, type ItemKind, type Lite, type LitePage } from '../store';
import { beep, chime, clunk, deny, flick, leaf, pin, plugClick, shutterFold, springSnap, tick, tray, whirr } from '../sounds';
import type { Control, Keys, Port } from './control';
import type * as Apps from './liteapps';

const me = () => get().lite;
export const powered = (s = get()) => s.lite.on;
const sound = (make: () => Float32Array, level = 1, rate = 1) => deviceSound(make, level, rate);
const loud = (l = me()) => (l.volume / 5) * (l.phones ? 0.4 : 1);
const speak = (make: () => Float32Array, level: number, rate = 1) => { if (loud()) sound(make, level * loud(), rate); };

let apps: typeof Apps | null = null;
export const loadApps = () => import('./liteapps').then((made) => (apps = made));
/** The games, once they are here. */
export const games = () => apps;
/** Keys that are held down. The games read them. */
export const down = new Set<string>();

// ---- pages ----

/** Its own heroes: the colour of the body and of the cap, and a shape. */
export const CAST: [body: string, cap: string, shape: number][] = [['#c98a4b', '#7a4a2a', 0], ['#7a4b9a', '#5f9e54', 1], ['#d9c04a', '#5f9e54', 2]];
export const heroes = (s = get()) => ['acorn', 'plum', 'pear', ...s.lite.cuts.map((_, i) => `photo ${i + 1}`)];
export const THEMES: [paper: string, soft: string, name: string][] = [['#ececee', '#cfe6ea', 'light'], ['#f3e6da', '#f0cdb0', 'sand'], ['#dfe8dc', '#bcd9bd', 'mint']];
const TILES: { page: LitePage; name: string }[] = [{ page: 'kite', name: 'kite hill' }, { page: 'beat', name: 'step beat' }, { page: 'ball', name: 'gap ball' }, { page: 'heroes', name: 'hero book' }];
const ROUND: { page: LitePage | 'sleep'; name: string }[] = [{ page: 'album', name: 'album' }, { page: 'keys', name: 'try the keys' }, { page: 'settings', name: 'settings' }, { page: 'sleep', name: 'sleep' }];
/** Everything that the home screen can open. Kite hill is on the game card. */
export const doors = (s = get()) => [...TILES.filter(({ page }) => page !== 'kite' || s.lite.game), ...ROUND];
/** The page that each pair opens. */
export const SHARED: Record<string, LitePage> = { 'rhythm game': 'beat', 'gap ball': 'ball', 'item tap': 'kite', 'hero falls over': 'kite', 'film level': 'kite', 'photo hero': 'kite' };
export function go(page: LitePage) {
  if (page === 'kite' && !me().game) page = 'home';
  if (me().page === 'beat' && page !== 'beat') apps?.steps.play(false);
  down.clear();
  setLite({ page, info: false, paused: false, drive: page === 'kite' && get().held === 'switch', run: false, ...(page === 'album' && { at: Math.max(0, me().shots.length - 1) }), ...(page === 'keys' && { tried: '', tries: 0 }) });
  if (page !== 'home') void loadApps().then((made) => {
    if (get().lite.page !== page) return;
    if (page === 'beat') startBeat();
    if (page === 'kite' && me().end) made.kite.begin();
  });
}
/** The rhythm game follows the sampler if that runs, and otherwise counts by itself. */
function startBeat() { setLite({ run: true, good: 0, miss: 0, stray: 0, streak: 0 }); apps?.steps.play(true); }
const sleep = () => { go('home'); setLite({ on: !me().on }); sound(chime, 0.5, me().on ? 1.25 : 0.65); };
const enter = (row: number) => { const door = doors()[row]; if (!door) return; setLite({ row }); speak(chime, 0.4, 1.6); if (door.page === 'sleep') sleep(); else go(door.page); };
on('hush', () => { if (me().page === 'kite' || me().page === 'ball') setLite({ paused: true }); else if (me().page === 'beat' && me().run) { apps?.steps.play(false); setLite({ run: false }); } });

// ---- keys ----

type Key = 'up' | 'down' | 'left' | 'right' | 'a' | 'b' | 'x' | 'y' | 'l' | 'r' | 'zl' | 'zr' | 'plus' | 'minus' | 'capture' | 'home' | 'left stick' | 'right stick';
const PITCH: Record<Key, number> = { up: 11, down: 6, left: 7, right: 10, a: 14, b: 4, x: 13, y: 9, l: 2, r: 3, zl: 0, zr: 1, plus: 16, minus: 15, capture: 18, home: 5, 'left stick': 8, 'right stick': 12 };
const WAY: Partial<Record<Key, [number, number]>> = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
const LANE: Partial<Record<Key, number>> = { left: 0, y: 0, zl: 0, down: 1, b: 1, up: 2, x: 2, right: 3, a: 3, zr: 3 };
const within = (v: number, low: number, high: number) => Math.min(high, Math.max(low, v));
const info = () => setLite({ info: !me().info });
const SETTINGS = ['colour', 'key sounds', 'brightness', 'text size'] as const;
function change(row: number, by = 1) {
  const l = me();
  if (row === 0) setLite({ theme: (l.theme + by + THEMES.length) % THEMES.length }); else if (row === 1) setLite({ keys: !l.keys }); else if (row === 2) setLite({ bright: (l.bright + by + 3) % 3 }); else setLite({ large: !l.large });
}
let glass: HTMLCanvasElement | null = null;
const ROOM = 8;
/** The square key keeps a picture of the screen on the card. */
function capture() {
  const l = me();
  if (!l.sd || !glass) { speak(deny, 0.7, 1.25); info(); return; }
  const picture = Object.assign(document.createElement('canvas'), { width: 640, height: 360 });
  picture.getContext('2d')!.drawImage(glass, 0, 0, 640, 360);
  l.shots.slice(0, Math.max(0, l.shots.length + 1 - ROOM)).forEach((old) => photos.delete(old));
  const shots = [...l.shots, keep(picture)].slice(-ROOM);
  setLite({ shots, at: shots.length - 1 });
  snapped = performance.now();
  sound(shutterFold, 0.6, 1.4);
}
let snapped = -1e9;
const leafTo = (by: number) => { const { shots, at } = me(); if (shots.length < 2) info(); else { setLite({ at: (at + by + shots.length) % shots.length }); sound(leaf, 0.6, 1.1); } };
const erase = () => { const { shots, at } = me(); if (!shots.length) { info(); return; } photos.delete(shots[at]); setLite({ shots: shots.filter((_, i) => i !== at), at: Math.max(0, at - 1) }); sound(tray, 0.5, 1.45); };
const heroBy = (by: number) => { const n = heroes().length; setLite({ hero: (me().hero + by + n) % n }); };
const throwOut = () => { const { hero, cuts } = me(), i = hero - CAST.length; if (i < 0) { info(); return; } photos.delete(cuts[i]); setLite({ cuts: cuts.filter((_, n) => n !== i), hero: Math.max(0, hero - 1) }); sound(tray, 0.5, 1.35); };
/** A cut-out joins the hero book, and walks at once. */
export function join(picture: HTMLCanvasElement) {
  const { cuts } = me();
  cuts.slice(0, Math.max(0, cuts.length - 4)).forEach((old) => photos.delete(old));
  const all = [...cuts, keep(picture)].slice(-5);
  setLite({ cuts: all, hero: CAST.length + all.length - 1 });
  speak(chime, 0.6, 1.8);
}
const levelBy = (by: number) => { const kite = apps?.kite; if (kite) kite.enter((me().level + by + kite.LEVELS.length) % kite.LEVELS.length); };
const pause = () => setLite({ paused: !me().paused });
/** What the right stick does while Flipper is held to it. A pair sets this. */
let tapped: (() => void) | null = null;
export const onTap = (fn: (() => void) | null) => { tapped = fn; };
const KINDS: ItemKind[] = ['spring', 'shield', 'wind', 'bridge', 'magnet'];

/** Everything that a key does. Whoever plays on the 3DS calls the game directly. */
export function press(key: Key) {
  sound(tick, 0.65, 0.72 + PITCH[key] * 0.052);
  const l = me(), { page } = l, way = WAY[key], [dx, dy] = way ?? [0, 0], side = key === 'l' || key === 'zl' ? -1 : key === 'r' || key === 'zr' ? 1 : 0;
  if (!l.on) { if (key === 'home') sleep(); return; }
  if (l.keys && page !== 'beat' && page !== 'kite') speak(pin, 0.3, 0.45 + PITCH[key] * 0.04);
  if (key === 'capture') { capture(); return; }
  if (page === 'keys' && key !== 'home') { setLite({ tried: key, tries: key === l.tried ? l.tries + 1 : 1 }); return; }
  if (key === 'home') { const shared = SHARED[get().pairs.filter((name) => SHARED[name]).at(-1) ?? '']; if (page !== 'home') go('home'); else if (shared) go(shared); else setLite({ row: l.row ? 0 : 1 }); return; }
  if (key === 'minus') { info(); return; }
  switch (page) {
    case 'home': {
      const n = doors().length, top = n - ROUND.length, row = Math.min(l.row, n - 1);
      if (dx || side) setLite({ row: (row + (dx || side) + n) % n }); else if (dy) setLite({ row: row < top ? top + Math.min(row, ROUND.length - 1) : Math.min(row - top, top - 1) });
      else if (key === 'a' || key === 'plus') enter(row); else if (key === 'x') change(0); else if (key === 'y') change(2); else if (key === 'left stick') enter(0); else if (key === 'right stick') enter(n - 2); else info();
      return;
    }
    case 'kite': {
      const kite = apps?.kite;
      if (key === 'plus') { pause(); return; }
      if (!kite) return;
      if (l.end) { if (key === 'a' || key === 'b' || key === 'left stick') { kite.next(); setLite({ drive: true }); } else if (side) levelBy(side); else info(); return; }
      if (key === 'l' || key === 'r') levelBy(side); else if (key === 'zl' || key === 'up') setLite({ far: !l.far }); else if (key === 'left stick') { kite.begin(); sound(whirr, 0.4, 1.1); }
      else if (key === 'right stick') { if (tapped) tapped(); else { kite.give(KINDS[(KINDS.indexOf(l.pocket!) + 1) % KINDS.length]); info(); } } else if (key === 'x') { if (!kite.use()) { speak(deny, 0.4, 1.6); info(); } } else if (!l.drive) setLite({ drive: true }); else if (key === 'down') info();
      return;
    }
    case 'beat': {
      const lane = LANE[key];
      if (key === 'plus' || !l.run) { if (l.run) { apps?.steps.play(false); setLite({ run: false }); if (get().playing && get().pairs.includes('rhythm game')) stop(); } else { startBeat(); if (get().pairs.includes('rhythm game') && !get().playing) play(); } }
      else if (lane !== undefined) apps?.steps.hit(lane); else if (key === 'l' || key === 'r') { const n = get().patterns.length; set({ pattern: (get().pattern + side + n) % n, chain: [(get().pattern + side + n) % n], chainAt: 0 }); } else startBeat();
      return;
    }
    case 'ball':
      if (key === 'plus' || key === 'a') pause(); else if (key === 'l' || key === 'r' || dx) setLite({ pace: (l.pace + (dx || side) + 4) % 4 }); else if (key === 'x' || key === 'left stick' || key === 'right stick') { setLite({ points: [0, 0], paused: false, rally: !l.rally }); apps?.gapball.serve(); } else if (!dy) info();
      return;
    case 'heroes':
      if (dx || side) heroBy(dx || side); else if (key === 'a' || key === 'plus') { go('kite'); if (me().page === 'home') info(); } else if (key === 'b') go('home'); else if (key === 'x') throwOut(); else info();
      return;
    case 'album':
      if (dx || side) leafTo(dx || side); else if (key === 'b') go('home'); else if (key === 'x') erase(); else info();
      return;
    case 'settings':
      if (dy) setLite({ row: (l.row + dy + 4) % 4 }); else if (key === 'b') go('home'); else if (key === 'x') change(0); else if (key === 'y') change(2); else change(l.row % 4, dx || side || 1);
  }
}
/** What the game hears for as long as a key is down. */
const hold = (id: string) => (is: boolean) => { if (is) down.add(id); else down.delete(id); };
/** A stick leans, and where nothing follows it smoothly, each lean counts as one press. */
function lean(which: 'left' | 'right', x: number, y: number) {
  const was = me()[which], far = (v: number) => (Math.abs(v) > 0.5 ? Math.sign(v) : 0), [wx, wy] = [far(was[0]), far(was[1])], [nx, ny] = [far(x), far(y)];
  if (!was[0] && !was[1] && (x || y)) sound(tick, 0.4, which === 'left' ? 0.58 : 0.64);
  setLite({ [which]: [x, y] });
  if (!me().on) return;
  const { page, drive, end } = me();
  if (page === 'kite' && which === 'left') { for (const [id, is] of [['left', nx < 0], ['right', nx > 0]] as const) if (is) down.add(id); else down.delete(id); if (nx && !drive && !end) setLite({ drive: true }); return; }
  if (page === 'ball') return;   // the paddle follows the stick itself
  if (page === 'keys') { if (nx || ny) setLite({ tried: `${which} stick`, tries: 1 }); return; }
  const act = (key: Key) => { const { keys } = me(); press(key); if (keys !== me().keys && page !== 'settings') setLite({ keys }); };
  if (nx && nx !== wx) act(which === 'left' ? (nx > 0 ? 'right' : 'left') : nx > 0 ? 'r' : 'l'); else if (ny && ny !== wy && !nx) act(which === 'left' ? (ny > 0 ? 'up' : 'down') : page === 'kite' ? 'zl' : ny > 0 ? 'up' : 'down');
}
/** Whoever puts it down lets go of everything, and the game goes on alone. */
const letGo = () => { down.clear(); if (me().drive) setLite({ drive: false }); };
let inHand = get().held;
subscribe(() => { const { held } = get(); if (held === inHand) return; inHand = held; if (held !== 'switch' && held !== '3ds') letGo(); });

// ---- the case, in millimetres ----

type Place = [number, number, number];
const UP: Place = [0, 0, 1], REAR: Place = [0, 0, -1], TOP: Place = [0, 1, 0], LOWER: Place = [0, -1, 0];
const X = (x: number) => (x - 416) / 4, Y = (y: number) => (182 - y) / 4;
const key = (id: Key, name: string, x: number, y: number, w: number, h = w): Control => ({ id, name, faces: UP, box: [X(x), Y(y), 15.4, w, h, 1.4], press: () => press(id), held: hold(id) });
const plug = (what: 'phones' | 'usb' | 'gameDoor' | 'sdDoor', make: () => Float32Array, pitch: number) => () => { setLite({ [what]: !me()[what] }); sound(make, 0.7, me()[what] ? pitch : pitch * 0.87); };
const louder = (by: number) => () => { setLite({ volume: within(me().volume + by, 0, 5), info: me().volume + by < 0 || me().volume + by > 5 ? !me().info : me().info }); sound(tick, 0.8, by > 0 ? 1.83 : 1.62); speak(beep, 0.25, 0.7); };
/** A place on the touchscreen, in its 640 by 360 dots. */
const touch = (page: LitePage, id: string, name: Control['name'], x: number, y: number, w: number, h: number, act: () => void, more: Partial<Control> = {}): Control => ({
  id: `${page}-${id}`, name, faces: UP, box: [-61.5 + ((x + w / 2) / 640) * 119, 33.5 - ((y + h / 2) / 360) * 67, 14.1, (w / 640) * 119, (h / 360) * 67, 0.2], press: act, ...more, when: (s) => powered(s) && s.lite.page === page && (more.when?.(s) ?? true),
});
const soft = (n: number, act: () => void) => () => { sound(tick, 0.7, 2.05 + n * 0.045); act(); };
const place = (i: number, s: DeskState) => { const n = doors(s).length - ROUND.length; return i < n ? { x: 40 + i * 144, y: 96, w: 134, h: 134 } : { x: 150 + (i - n) * 92, y: 256, w: 62, h: 62 }; };
/** The home screen looks different without its card, so there is a set of places for each. */
const places = [true, false].flatMap((game) => { const s = { lite: { game } } as DeskState; return doors(s).map(({ name }, i) => { const { x, y, w, h } = place(i, s); return touch('home', `${game ? '' : 'bare-'}${i}`, `open ${name}`, x, y, w, h, soft(i, () => enter(i)), { when: (now) => now.lite.game === game }); }); });
const steer = (id: 'left' | 'right' | 'a', name: string, x: number, y: number, w: number, h: number, n: number) => touch('kite', id === 'a' ? 'jump' : id, name, x, y, w, h, soft(n, () => { const l = me(); if (l.end && apps) { apps.kite.next(); setLite({ drive: true }); } else setLite({ drive: true, ...(l.paused && { paused: false }) }); }), { held: hold(id) });
const back = (page: LitePage, n: number) => touch(page, 'back', 'back to the home screen', 0, 324, 150, 36, soft(n, () => go('home')));
const foot = (page: LitePage, id: string, name: Control['name'], x: number, w: number, n: number, act: () => void) => touch(page, id, name, x, 324, w, 36, soft(n, act));
export const CONTROLS: Control[] = [
  { id: 'left-stick', name: 'left stick: tilt it, or press it in', faces: UP, box: [X(63), Y(105.5), 19, 16.4, 16.4, 3], press: () => press('left stick'), stick: (x, y) => lean('left', x, y) },
  { id: 'right-stick', name: 'right stick: tilt it, or press it in', faces: UP, box: [X(754), Y(227.5), 19, 16.4, 16.4, 3], press: () => press('right stick'), stick: (x, y) => lean('right', x, y) },
  key('up', 'up', 62, 188, 6.8, 7), key('down', 'down', 62, 248, 6.8, 7), key('left', 'left', 32, 218, 7, 6.8), key('right', 'right', 92, 218, 7, 6.8),
  key('a', 'A', 784, 108, 8.6), key('b', 'B', 752, 140, 8.6), key('x', 'X', 752, 78, 8.6), key('y', 'Y', 719, 108, 8.6),
  key('minus', 'minus: help', 106, 43.5, 8, 5), key('plus', 'plus', 712, 45, 7.4), key('capture', 'capture: a picture of the screen', 94.5, 301.5, 7.6), key('home', 'home', 714, 312, 9.6),
  { ...key('l', 'L', 0, 0, 1), faces: TOP, box: [X(56), 45, 8.3, 26, 2, 5] }, { ...key('r', 'R', 0, 0, 1), faces: TOP, box: [X(776), 45, 8.3, 26, 2, 5] },
  { ...key('zl', 'ZL', 0, 0, 1), faces: REAR, box: [-89, 38, -3, 24, 14, 5] }, { ...key('zr', 'ZR', 0, 0, 1), faces: REAR, box: [89, 38, -3, 24, 14, 5] },
  { id: 'power', name: 'power', faces: TOP, box: [X(158), 45.6, 7.2, 6, 1, 6], press: sleep, on: (s) => s.lite.on },
  { id: 'quieter', name: (s) => `volume down, now ${s.lite.volume}`, faces: TOP, box: [X(200), 45.6, 7.2, 8, 1, 6], press: louder(-1) }, { id: 'louder', name: (s) => `volume up, now ${s.lite.volume}`, faces: TOP, box: [X(232), 45.6, 7.2, 8, 1, 6], press: louder(1) },
  { id: 'phones', name: 'headphone jack', faces: TOP, box: [X(572), 45.6, 7, 7, 1, 7], press: plug('phones', plugClick, 1.12), on: (s) => s.lite.phones },
  { id: 'game-door', name: (s) => (s.lite.gameDoor ? 'shut the game card door' : 'open the game card door'), part: 'game-door', faces: TOP, box: [X(658), 45.4, 6.1, 25.6, 1, 7], press: plug('gameDoor', flick, 1), on: (s) => s.lite.gameDoor },
  { id: 'game', name: (s) => (s.lite.game ? 'take the game card out' : 'put the game card in'), faces: TOP, box: [X(658), 44.5, 6.1, 21, 1, 3.6], when: (s) => s.lite.gameDoor, press: () => { setLite({ game: !me().game, row: 0 }); sound(tray, 0.7, me().game ? 1.68 : 1.5); if (!me().game && me().page === 'kite') go('home'); }, on: (s) => s.lite.game },
  { id: 'usb', name: 'USB-C', faces: LOWER, box: [X(413), -45.5, 6.8, 11, 1, 6], press: plug('usb', plugClick, 1.55), on: (s) => s.lite.usb },
  { id: 'sd-door', name: (s) => (s.lite.sdDoor ? 'shut the microSD flap' : 'open the microSD flap'), part: 'sd-door', faces: LOWER, box: [X(732), -45.4, 5.7, 19.6, 1, 6.8], press: plug('sdDoor', flick, 1.3), on: (s) => s.lite.sdDoor },
  { id: 'sd', name: (s) => (s.lite.sd ? 'take the microSD card out' : 'put the microSD card in'), faces: LOWER, box: [X(732), -44.5, 5.8, 13, 1, 3], when: (s) => s.lite.sdDoor, press: () => { setLite({ sd: !me().sd }); sound(tray, 0.6, me().sd ? 2.45 : 2.2); }, on: (s) => s.lite.sd },
  // the touchscreen
  ...places,
  steer('left', 'walk to the left', 0, 40, 92, 320, 9), steer('right', 'walk to the right', 92, 40, 92, 320, 10), steer('a', 'jump, and hold to glide', 430, 40, 210, 320, 11),
  touch('kite', 'item', 'use the item in the pocket', 280, 0, 80, 40, soft(12, () => { if (!apps?.kite.use()) info(); })), touch('kite', 'pause', (s) => (s.lite.paused ? 'go on' : 'pause'), 184, 60, 246, 220, soft(13, pause)), touch('kite', 'far', 'see the whole level', 184, 290, 246, 70, soft(14, () => setLite({ far: !me().far }))),
  ...['low drums', 'snare and clap', 'light drums', 'melody'].map((name, lane) => touch('beat', `lane-${lane}`, `lane ${lane + 1}: ${name}`, 440, 43 + lane * 64, 200, 56, soft(15 + lane, () => (me().run ? apps?.steps.hit(lane) : startBeat())))), foot('beat', 'run', (s) => (s.lite.run ? 'stop' : 'start'), 200, 240, 19, () => press('plus')), back('beat', 20),
  touch('ball', 'up', 'paddle up', 0, 40, 200, 130, soft(21, () => setLite({ rally: !me().rally })), { held: hold('up') }), touch('ball', 'down', 'paddle down', 0, 180, 200, 130, soft(22, () => setLite({ rally: !me().rally })), { held: hold('down') }), touch('ball', 'pause', (s) => (s.lite.paused ? 'go on' : 'pause'), 210, 40, 220, 270, soft(23, pause)), back('ball', 24),
  ...Array.from({ length: 5 }, (_, i) => touch('heroes', `card-${i}`, (s) => `hero: ${heroes(s)[first(s) + i]}`, 26 + i * 120, 70, 108, 170, soft(25 + i, () => { const n = first() + i; if (n === me().hero) go('kite'); else setLite({ hero: n }); }), { when: (s) => i < heroes(s).length })), foot('heroes', 'walk', 'walk with this one', 200, 240, 30, () => go('kite')), foot('heroes', 'throw', 'throw this one away', 480, 160, 31, throwOut), back('heroes', 32),
  touch('album', 'photo', (s) => `picture ${s.lite.shots.length ? s.lite.at + 1 : 0} of ${s.lite.shots.length}: swipe for the next`, 80, 24, 480, 270, soft(33, () => leafTo(1)), { swipe: leafTo }), foot('album', 'erase', 'erase this picture', 480, 160, 34, erase), back('album', 35),
  ...SETTINGS.map((name, i) => touch('settings', `row-${i}`, name, 60, 66 + i * 58, 520, 50, soft(36 + i, () => { setLite({ row: i }); change(i); }))), back('settings', 40), back('keys', 41),
];
function first(s = get()) { return Math.max(0, Math.min(heroes(s).length - 5, s.lite.hero - 2)); }
export const PORTS: Port[] = [
  { on: (s) => s.lite.phones, shape: 'round', at: [X(572), 45.5, 7], out: [0, 1, 0] },
  { on: (s) => s.lite.usb, shape: 'flat', at: [X(413), -45.5, 6.8], out: [0, -1, 0], wide: 8 },
];
export const KEYS: Keys = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', Enter: 'a', Backspace: 'b' };
/** Something on its screen moves by itself. */
export const lively = (s: DeskState) => powered(s) && (s.lite.page === 'kite' || s.lite.page === 'beat' || s.lite.page === 'ball' || (s.held === 'switch' && (s.lite.page === 'home' || s.lite.page === 'heroes')) || performance.now() - snapped < 600);

// ---- the screen, 640 by 360 ----

type G = CanvasRenderingContext2D;
export const type = (g: G, t: string, x: number, y: number, size = 14, align: CanvasTextAlign = 'left', color = '#fff') => { g.font = `600 ${size * (me().large ? 1.15 : 1)}px Inter, sans-serif`; g.textAlign = align; g.textBaseline = 'middle'; g.fillStyle = color; g.fillText(t, x, y); };
const PAINT: Partial<Record<LitePage, (g: G, t: number) => void>> = {
  kite: (g, t) => {
    g.fillStyle = '#7cc6d6'; g.fillRect(0, 0, 134, 134); g.fillStyle = '#f7e08a'; g.beginPath(); g.arc(106, 30, 14, 0, 7); g.fill();
    g.fillStyle = '#4f9d69'; g.beginPath(); g.ellipse(34, 138, 80, 48, 0, 0, 7); g.fill(); g.fillStyle = '#357a52'; g.beginPath(); g.ellipse(120, 144, 70, 40, 0, 0, 7); g.fill();
    const y = 48 + Math.sin(t * 1.5) * 5; g.fillStyle = '#ef5d60'; g.beginPath(); g.moveTo(50, y - 22); g.lineTo(66, y); g.lineTo(50, y + 24); g.lineTo(34, y); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(50, y + 24); g.quadraticCurveTo(70, 92, 60, 104); g.stroke();
  },
  beat: (g) => { g.fillStyle = '#2b2d5b'; g.fillRect(0, 0, 134, 134); ['#ef5d60', '#ffd35c', '#5fc6b4', '#8fa8ff'].forEach((c, i) => { g.fillStyle = c; for (let j = 0; j < 4; j++) if ((i * 3 + j * 5) % 7 < 4) { g.beginPath(); g.roundRect(15 + j * 26, 17 + i * 26, 22, 20, 5); g.fill(); } }); g.fillStyle = '#fff'; g.fillRect(112, 12, 3, 110); },
  ball: (g, t) => { const x = 67 + Math.sin(t * 1.7) * 30; g.fillStyle = '#143c4a'; g.fillRect(0, 0, 62, 134); g.fillStyle = '#3a2352'; g.fillRect(72, 0, 62, 134); g.fillStyle = '#d8dadd'; g.fillRect(62, 0, 10, 134); g.fillStyle = '#5fe0c8'; g.beginPath(); g.roundRect(12, 42, 8, 44, 4); g.fill(); g.fillStyle = '#ffb03a'; g.beginPath(); g.roundRect(114, 58, 8, 44, 4); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(x, 66 + Math.sin(t * 2.6) * 24, 7, 0, 7); g.fill(); },
  heroes: (g) => { g.fillStyle = '#f1b24a'; g.fillRect(0, 0, 134, 134); g.fillStyle = '#fff6e2'; g.beginPath(); g.roundRect(22, 26, 90, 84, 6); g.fill(); g.fillStyle = '#d99a34'; g.fillRect(66, 26, 2.5, 84); CAST.slice(0, 2).forEach(([body, cap], i) => { const x = 45 + i * 45; g.fillStyle = body; g.beginPath(); g.ellipse(x, 72, 13, 15, 0, 0, 7); g.fill(); g.fillStyle = cap; g.beginPath(); g.ellipse(x, 64, 14, 9, 0, Math.PI, 0); g.fill(); g.fillStyle = '#34363a'; g.fillRect(x - 9, 86, 7, 5); g.fillRect(x + 3, 86, 7, 5); }); },
};
const SIGN: Record<string, (g: G) => void> = {
  album: (g) => { g.strokeRect(-12, -9, 24, 18); g.beginPath(); g.moveTo(-9, 6); g.lineTo(-2, -2); g.lineTo(3, 3); g.lineTo(6, 0); g.lineTo(10, 6); g.stroke(); },
  keys: (g) => { g.beginPath(); g.roundRect(-14, -8, 28, 16, 8); g.stroke(); g.fillRect(-9, -1, 7, 2); g.fillRect(-6.5, -3.5, 2, 7); g.beginPath(); g.arc(6, 0, 2.6, 0, 7); g.fill(); },
  settings: (g) => { for (const [y, x] of [[-7, 5], [0, -5], [7, 2]]) { g.fillRect(-12, y - 1, 24, 2); g.beginPath(); g.arc(x, y, 3.4, 0, 7); g.fill(); } },
  sleep: (g) => { g.beginPath(); g.arc(0, 1, 9, -0.9, 4.04); g.moveTo(0, -11); g.lineTo(0, -1); g.stroke(); },
};
const HELP: Record<LitePage, [string, string]> = {
  home: ['A: open     X: colour     Y: brightness     square key: picture of the screen', 'every tile and round sign opens something'],
  kite: ['D-pad or left stick: walk     A or B: jump, hold to glide     Y or ZR: run     X: use an item', 'tilt the Switch: the wind blows     L, R: other level     ZL: see it all     left stick in: start over'],
  beat: ['Y, B, X, A or the D-pad, as a note reaches its ring', 'a missed note is silent for one bar     L, R: other pattern     plus: stop'],
  ball: ['up and down, or the left stick: paddle     A: pause     L, R: speed     X: from zero', 'two at one keyboard: W and S here, I and K on the PSP'],
  heroes: ['left and right: choose     A: walk with this one', 'X: throw a photo hero away     B: back'],
  album: ['left and right: next picture     X: erase', 'the square key takes a picture of the screen     B: back'],
  keys: ['every key and both sticks', 'home: leave'], settings: ['up and down: choose     A: change', 'B: back'],
};
const LIGHTS = [0.45, 0.72, 1];
function home(g: G, s: DeskState, t: number) {
  const l = s.lite, [paper, soft_] = THEMES[l.theme], all = doors(s), top = all.length - ROUND.length, row = Math.min(l.row, all.length - 1), now = new Date(), dark = '#34363a';
  g.fillStyle = paper; g.fillRect(0, 0, 640, 360);
  type(g, `${now.getHours()}:${String(now.getMinutes()).padStart(2, '0')}`, 578, 32, 16, 'right', dark);
  g.strokeStyle = dark; g.lineWidth = 2; g.strokeRect(590, 25, 24, 13); g.fillStyle = l.usb ? '#2f9e6d' : dark; g.fillRect(593, 28, l.usb ? 18 : 13, 7); g.fillRect(615, 29, 3, 5);
  type(g, [l.phones && 'phones', !l.sd && 'no microSD', !l.game && 'no game card'].filter(Boolean).join('   '), 40, 32, 13, 'left', '#6b6e75');
  all.forEach(({ page, name }, i) => {
    const { x, y, w, h } = place(i, s), chosen = i === row, glow = `rgba(35,160,180,${0.7 + 0.3 * Math.sin(t * 4)})`;
    if (i < top) { g.save(); g.beginPath(); g.roundRect(x, y, w, h, 4); g.clip(); g.translate(x, y); PAINT[page as LitePage]!(g, t); g.restore(); if (chosen) { g.strokeStyle = glow; g.lineWidth = 5; g.beginPath(); g.roundRect(x - 5, y - 5, w + 10, h + 10, 7); g.stroke(); type(g, name, x, 74, 18, 'left', '#178a9c'); } return; }
    g.fillStyle = '#fff'; g.beginPath(); g.arc(x + 31, y + 31, 25, 0, 7); g.fill(); g.save(); g.translate(x + 31, y + 31); g.strokeStyle = g.fillStyle = ['#5fa39a', '#5b7fd1', '#7a7f88', '#7a7f88'][i - top]; g.lineWidth = 2.6; g.lineCap = g.lineJoin = 'round'; SIGN[page](g); g.restore();
    if (chosen) { g.strokeStyle = glow; g.lineWidth = 4; g.beginPath(); g.arc(x + 31, y + 31, 29, 0, 7); g.stroke(); type(g, name, 320, 331, 14, 'center', '#178a9c'); }
  });
  if (row < top) { g.fillStyle = soft_; g.fillRect(24, 338, 592, 1.5); type(g, s.pairs.some((name) => SHARED[name]) ? 'home: back to your partner' : 'A: open     minus: help', 612, 349, 12, 'right', '#6b6e75'); }
}
function settings(g: G, l: Lite) {
  const [paper, soft_, name] = THEMES[l.theme], value = [name, l.keys ? 'on' : 'off', ['low', 'middle', 'high'][l.bright], l.large ? 'large' : 'normal'];
  g.fillStyle = paper; g.fillRect(0, 0, 640, 360); type(g, 'settings', 60, 36, 20, 'left', '#34363a');
  SETTINGS.forEach((what, i) => { const y = 66 + i * 58; g.fillStyle = i === l.row % 4 ? soft_ : '#ffffffa0'; g.beginPath(); g.roundRect(60, y, 520, 50, 8); g.fill(); type(g, what, 80, y + 26, 16, 'left', '#34363a'); type(g, value[i], 560, y + 26, 16, 'right', '#178a9c'); });
}
/** The names of the touch keys along the lower edge. */
const FOOT: Partial<Record<LitePage, [string, number][]>> = { beat: [['home', 75], ['start or stop', 320]], ball: [['home', 75]], heroes: [['home', 75], ['walk with this one', 320], ['throw away', 560]], album: [['home', 75], ['erase', 560]], settings: [['home', 75]], keys: [['home', 75]] };
export function draw(g: G, s: DeskState, now: number) {
  const l = s.lite; glass = g.canvas ?? glass;
  g.globalAlpha = 1; g.fillStyle = '#000'; g.fillRect(0, 0, 640, 360);
  if (!powered(s)) return;
  g.lineJoin = 'round';
  if (l.page === 'home') home(g, s, now / 1000); else if (l.page === 'settings') settings(g, l); else if (apps) apps.draw(g, s, now); else type(g, 'loading', 320, 180, 15, 'center');
  const feet = FOOT[l.page]; if (feet) { const light = l.page !== 'beat' && l.page !== 'ball' && l.page !== 'album'; for (const [text, x] of feet) type(g, text, x, 344, 13, 'center', light ? '#34363a' : '#ffffffc0'); }
  if (l.info) { const [a, b] = HELP[l.page]; g.fillStyle = 'rgba(18,18,26,.86)'; g.fillRect(0, 262, 640, 62); type(g, a, 320, 281, 12.5, 'center'); type(g, b, 320, 304, 12.5, 'center', '#c9d3de'); }
  const flash = 1 - (now - snapped) / 400; if (flash > 0 && flash <= 1) { g.strokeStyle = `rgba(255,255,255,${flash})`; g.lineWidth = 24; g.strokeRect(0, 0, 640, 360); }
  if (l.bright < 2) { g.fillStyle = `rgba(0,0,0,${1 - LIGHTS[l.bright]})`; g.fillRect(0, 0, 640, 360); }
}
