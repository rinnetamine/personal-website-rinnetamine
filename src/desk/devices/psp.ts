/** The PSP: what its keys and doors do, its icon bar, music, film and the way into the racing game. */
import { deviceSound, playSong, playTape, songLevel, songSeconds, spectrum, stopSong, stopTape } from '../audio';
import { on } from '../bus';
import { between, cover, reels } from '../film';
import { gap } from '../place';
import { SONGS, type Song } from '../songs';
import { get, set, setLite, setPsp, subscribe, type DeskState, type GadgetId, type PspApp } from '../store';
import { chime, clunk, deny, flick, horn, leaf, pin, plugClick, ratchet, spinUp, tick, tray, whirr } from '../sounds';
import type { Control, Keys, Port } from './control';
import type * as Ball from './gapball';
import type * as Race from './race';

const me = () => get().psp;
export const powered = (s = get()) => s.psp.on && (s.psp.battery || s.psp.dc);
const doorOpen = (s: DeskState) => !!s.open.psp;
const sound = (make: () => Float32Array, level = 1, rate = 1) => deviceSound(make, level, rate);
const loud = (p = me()) => (p.mute ? 0 : (p.volume / 5) * (p.phones ? 0.3 : 1));
/** A small sound of its own on every key, unless that is switched off. */
const click = (pitch: number) => { sound(tick, 0.6, 0.7 + pitch * 0.07); if (powered() && me().keys) sound(pin, 0.35 * loud(), 0.5 + pitch * 0.06); };

// ---- the game, which is only fetched when someone opens it ----

let race: typeof Race | null = null;
export const loadRace = () => import('./race').then((made) => { race = made; });

let ball: typeof Ball | null = null;
export const loadBall = () => import('./gapball').then((made) => { ball = made; });

/** Flipper's buzzer played something, and the microphone heard it. */
export const hearTune = (name: string, notes: (number | null)[]) => void loadRace().then(() => race!.heard(name, notes));

// ---- music and film ----

type Item = { name: string; side: string; app?: PspApp; song?: string; act?: () => void };
const songOf = (id: string, s = get()): Song | null => (id === 'mine' ? s.psp.written && { name: 'sampler song', ...s.psp.written } : SONGS[id as keyof typeof SONGS]);
const songs = (s: DeskState): string[] => [...(s.psp.disc ? [...(s.psp.written ? ['mine'] : []), 'desk', 'tram'] : []), ...(s.psp.stick ? ['harbour'] : [])];
let paused = 0;
/** Which moment the film is at while its sound does not run. */
let film = 0;
function start(id: string, from = 0) {
  const song = songOf(id);
  if (!song) return;
  paused = 0;
  songLevel(loud());
  void playSong(song.bars, song.bpm, from);
  setPsp({ song: id, playing: true });
}
function pause() { if (!me().playing) return; paused = stopSong(); film = paused; setPsp({ playing: false }); }
const toggle = () => { const { playing, song } = me(); if (playing) pause(); else start(song ?? songs(get())[0], paused); };
function skip(by: number) {
  const all = songs(get()), at = all.indexOf(me().song ?? '');
  if (!all.length) { sound(deny, 0.6, 1.4); return; }
  start(all[(at + by + all.length) % all.length]);
}
const TILT = 0.5;
/** Every way to leave an app ends its sound, but music goes on behind the icon bar. */
function leave() {
  if (me().app === 'video' || me().app === 'race') pause();
  stopTape();
  setPsp({ app: null, drive: false, paused: false, radio: false, nub: TILT });
}
on('hush', () => { if (me().playing) pause(); if (me().app === 'clips' || me().app === 'race') setPsp({ paused: true }); stopTape(); });
/** Whatever changes how loud it is, or takes the disc or the current away, is heard at once. */
let was = me();
subscribe(() => {
  const now = me();
  if (now === was) return;
  const before = was;
  was = now;
  if (loud(before) !== loud(now)) songLevel(loud(now));
  if (now.playing && (!powered() || (!now.disc && now.song !== 'harbour' && now.song !== 'road') || (!now.stick && now.song === 'harbour'))) pause();
});

// ---- the camcorder's clips, from its memory card ----

/** The card of a camera that sits in the slot. */
export const guest = (s = get()) => (s.cards.video.in === 'psp' ? 'video' : s.cards.duo.in === 'psp' ? 'duo' : null);
const clips = (s = get()) => (guest(s) === 'video' ? s.camcorder.clips : []);
export const SPEEDS = [1, 0.5, 0.25, 0.125];
/** The moment that it shows, in seconds, when it was last drawn, and whether its sound runs. */
const watch = { at: 0, seen: 0, sounds: false };
/** Its sound starts again from here, as slow as the picture. */
function resound() {
  const p = me(), clip = clips()[p.row];
  stopTape(); watch.sounds = false;
  if (!clip || p.paused || p.app !== 'clips' || !powered()) return;
  playTape(reels.get(clip.id)?.sounds ?? [], loud(), watch.at, SPEEDS[p.slow]); watch.sounds = true;
}
/** A card was pushed in: its newest clip plays. */
export function showClips() { watch.at = 0; open('clips', Math.max(0, clips().length - 1)); setPsp({ slow: 0 }); resound(); }
function clipKey(key: Key) {
  const p = me(), n = clips().length, by = key === 'left' || key === 'l' || key === 'down' ? -1 : 1;
  if (key === 'triangle' || key === 'select' || !n) { setPsp({ info: !p.info }); return; }
  if (key === 'l' || key === 'r') { watch.at = 0; setPsp({ row: (p.row + by + n) % n }); }
  else if (key === 'left' || key === 'right') scrub(by * 0.2);
  else if (key === 'up' || key === 'down') setPsp({ slow: Math.max(0, Math.min(SPEEDS.length - 1, p.slow - by)) });
  else if (key === 'square') { watch.at = 0; setPsp({ paused: false, info: false }); } else setPsp({ paused: !p.paused });
  resound();
}
function scrub(by: number) {
  const clip = clips()[me().row];
  if (!clip) return;
  watch.at = Math.max(0, Math.min(clip.seconds - 0.01, watch.at + by));
  if (watch.sounds) { stopTape(); watch.sounds = false; }
}
function drawClips(g: G, s: DeskState, now: number) {
  const p = s.psp, all = clips(s), clip = all[p.row], dt = Math.min(0.2, (now - watch.seen) / 1000);
  watch.seen = now;
  g.fillStyle = '#fff';
  if (!clip) {
    const { in: place } = s.cards.video;
    type(g, place === 'psp' ? 'no clips on this card' : 'push the camcorder\'s memory card in', 240, 128, 16, 'center');
    type(g, place === 'psp' ? 'put it back and film something' : 'drag it here, or click it', 240, 152, 12, 'center', 0.7);
    // the card on its way into the slot
    if (place !== 'psp') { const x = 170 + 24 * Math.abs(((now / 900) % 2) - 1); g.strokeStyle = '#fff'; g.lineWidth = 2; g.strokeRect(214, 176, 60, 26); g.fillRect(x, 181, 30, 16); }
    return;
  }
  const held = (down.has('right') ? 1 : 0) - (down.has('left') ? 1 : 0) + (p.nub - TILT) * 4;
  if (held) scrub(held * dt * 1.6);
  else if (!p.paused) {
    if (!watch.sounds) resound();
    watch.at += dt * SPEEDS[p.slow];
    if (watch.at >= clip.seconds) { watch.at = 0; resound(); }
  }
  const two = between(clip.id, watch.at);
  if (two) { cover(g, two[0], 0, 0, 480, 272); if (two[2] > 0 && p.slow) { g.globalAlpha = two[2]; cover(g, two[1], 0, 0, 480, 272); g.globalAlpha = 1; } }
  const { at } = watch, x = (t: number) => 24 + (432 * t) / clip.seconds;
  g.fillStyle = 'rgba(8,14,22,.72)'; g.fillRect(0, 226, 480, 46); g.fillStyle = '#fff';
  g.globalAlpha = 0.35; g.fillRect(24, 238, 432, 4); g.globalAlpha = 1; g.fillRect(24, 238, x(at) - 24, 4);
  g.fillStyle = '#ffb03a'; clip.cuts.forEach((cut) => g.fillRect(x(cut) - 1, 234, 3, 12)); g.fillStyle = '#fff'; g.beginPath(); g.arc(x(at), 240, 6, 0, 7); g.fill();
  type(g, `clip ${p.row + 1} of ${all.length}   ${at.toFixed(2)} / ${clip.seconds.toFixed(1)} s`, 24, 262, 12);
  type(g, `${p.paused ? 'paused   ' : ''}speed ${['1', '1/2', '1/4', '1/8'][p.slow]}`, 456, 262, 12, 'right');
  if (p.info) { g.fillStyle = 'rgba(8,14,22,.78)'; g.fillRect(0, 0, 480, 34); g.fillStyle = '#fff'; type(g, 'left, right: scrub     up, down: speed     L, R: other clip     cross: pause', 240, 22, 12, 'center'); }
}

// ---- the icon bar ----

const SECTIONS = ['settings', 'photo', 'music', 'video', 'game', 'network'];
const THEMES: [string, string, string, string][] = [['#16324f', '#2f6f8f', '#0d2136', 'blue'], ['#3f1d2c', '#a4506a', '#270f1b', 'rose'], ['#173a2c', '#4a8f6b', '#0b2219', 'green'], ['#3a2a12', '#a97a35', '#231704', 'amber']];
const LIGHTS = [0.45, 0.72, 1];
const PICTURES = [2, 9, 16];
export function items(s = get()): Item[] {
  const p = s.psp, song = (id: string, where: string): Item => ({ name: songOf(id, s)!.name, side: where, app: 'music', song: id });
  switch (SECTIONS[p.section]) {
    case 'settings': return [
      { name: 'colour', side: THEMES[p.theme][3], act: () => setPsp({ theme: (me().theme + 1) % THEMES.length }) },
      { name: 'key sounds', side: p.keys ? 'on' : 'off', act: () => setPsp({ keys: !me().keys }) },
      { name: 'brightness', side: String(p.bright + 1), act: () => setPsp({ bright: (me().bright + 1) % 3 }) },
    ];
    case 'photo': return guest(s) === 'duo' ? [{ name: 'car paint', side: 'in night road', app: 'race' }] : p.stick ? PICTURES.map((_, i) => ({ name: `picture ${i + 1}`, side: 'memory stick', app: 'photo' as const })) : [];
    case 'music': return songs(s).map((id) => song(id, id === 'harbour' ? 'memory stick' : 'disc'));
    case 'video': return [...clips(s).map((clip, i): Item => ({ name: `clip ${i + 1}`, side: `${clip.seconds.toFixed(1)} s, camcorder`, app: 'clips' })), ...(p.disc ? [{ name: 'last tram', side: 'disc / 24 seconds', app: 'video' as const }] : [])];
    case 'game': return [{ name: 'night road', side: 'racing game', app: 'race' }, ...(s.pairs.includes('gap ball') ? [{ name: 'gap ball', side: 'with the Switch', app: 'ball' as const }] : [])];
    default: return [{ name: 'who is near', side: p.wlan ? 'wlan on' : 'wlan off', app: 'near' }];
  }
}
export function open(app: PspApp, row = me().row) {
  if (app === 'music') { const item = items()[row]; if (item?.song && (item.song !== me().song || !me().playing)) start(item.song); }
  if (app === 'video') { film = 0; start('tram'); }
  if (app === 'race') { pause(); void loadRace(); }
  if (app === 'ball') void loadBall();
  if (app === 'clips') { pause(); watch.at = 0; }
  setPsp({ app, row, drive: false, paused: false, info: false });
}

// ---- keys ----

type Key = 'up' | 'down' | 'left' | 'right' | 'cross' | 'circle' | 'square' | 'triangle' | 'l' | 'r' | 'start' | 'select' | 'home';
const PITCH: Record<Key, number> = { up: 9, down: 5, left: 6, right: 8, cross: 12, circle: 3, square: 7, triangle: 11, l: 2, r: 4, start: 13, select: 10, home: 1 };
export const down = new Set<string>();
export const GARAGE = { track: ['city', 'coast', 'frost'], weather: ['dusk', 'storm'], car: ['hatch', 'comet'] } as const;
/** What each part of the garage has to choose from, and whether it is unlocked. */
export const has = (name: string, s = get()) => ['city', 'dusk', 'hatch'].includes(name) || s.psp.unlocked.includes(name);
const ROWS = ['track', 'weather', 'car'] as const;
export function press(key: Key) {
  click(PITCH[key]);
  if (!powered()) return;
  const p = me(), by = key === 'left' || key === 'up' || key === 'l' ? -1 : 1, flat = key === 'left' || key === 'right', tall = key === 'up' || key === 'down';
  if (key === 'home') { if (p.app) leave(); else setPsp({ section: p.section === 2 ? 0 : 2, row: 0 }); return; }
  if (key === 'circle' && p.app !== 'race') { if (p.app) leave(); else setPsp({ info: !p.info }); return; }
  switch (p.app) {
    case null: {
      const all = items();
      if (flat || key === 'l' || key === 'r') setPsp({ section: (p.section + by + SECTIONS.length) % SECTIONS.length, row: 0 });
      else if (tall) { if (all.length > 1) setPsp({ row: (p.row + by + all.length) % all.length }); else setPsp({ info: !p.info }); }
      else if (key === 'cross') { const item = all[p.row]; if (!item) { sound(deny, 0.7, 1.4); setPsp({ info: true }); } else if (item.act) item.act(); else open(item.app!); }
      else if (key === 'square' || key === 'start') { if (songs(get()).length) toggle(); else sound(deny, 0.7, 1.4); } else if (key === 'triangle') setPsp({ info: !p.info }); else setPsp({ theme: (p.theme + 1) % THEMES.length });
      return;
    }
    case 'music':
      if (flat || key === 'l' || key === 'r') skip(by); else if (key === 'cross' || key === 'start') toggle(); else if (key === 'square') { start(p.song ?? 'desk'); setPsp({ info: !p.info }); }
      else if (tall) setPsp({ volume: Math.max(0, Math.min(5, p.volume - by)) }); else setPsp({ look: (p.look + 1) % 3 });
      return;
    case 'video':
      if (flat || key === 'l' || key === 'r') { const to = (p.playing ? songSeconds() : film) + by * (flat ? 3 : 8); film = ((to % FILM) + FILM) % FILM; if (p.playing) start('tram', film); else { paused = film; setPsp({ info: !p.info }); } }
      else if (key === 'cross' || key === 'start') toggle(); else if (tall) setPsp({ volume: Math.max(0, Math.min(5, p.volume - by)) }); else setPsp({ info: !p.info });
      return;
    case 'photo': {
      const n = PICTURES.length;
      if (key === 'triangle' || key === 'select' || key === 'square') setPsp({ info: !p.info }); else setPsp({ row: (p.row + by + n) % n });
      return;
    }
    case 'clips': clipKey(key); return;
    case 'near': if (key === 'cross' || key === 'start') wlan(); else setPsp({ info: !p.info }); return;
    case 'ball':
      if (key === 'cross' || key === 'start') setLite({ paused: !get().lite.paused }); else if (tall) setPsp({ info: false }); else if (key === 'square') setPsp({ info: !p.info }); else setLite({ pace: (get().lite.pace + by + 4) % 4 });
      return;
    case 'race': {
      if (!p.drive) {
        if (tall) setPsp({ row: (p.row + by + 3) % 3 });
        else if (flat || key === 'l' || key === 'r') {
          const row = ROWS[p.row % 3], all = GARAGE[row], free = all.map((name, i) => (has(name) ? i : -1)).filter((i) => i >= 0), next = free[(free.indexOf(p[row]) + by + free.length) % free.length];
          if (free.length < 2) { sound(deny, 0.6, 1.4); setPsp({ info: !p.info }); } else setPsp({ [row]: next });
        } else if (key === 'square' && guest() === 'duo') setPsp({ skin: (p.skin + 1) % Math.max(1, get().cybershot.photos.length) }); else if (key === 'circle') leave(); else if (key === 'cross' || key === 'start') { race?.reset(); sound(horn, 0.5 * loud(), 1.3); setPsp({ drive: true, paused: false }); } else setPsp({ view: (p.view + 1) % 2 });
        return;
      }
      if (key === 'start') setPsp({ paused: !p.paused }); else if (key === 'circle') setPsp({ drive: false, paused: false }); else if (key === 'triangle') setPsp({ view: (p.view + 1) % 2 });
      else if (key === 'select') { if (p.radio) pause(); else start('road'); setPsp({ radio: !p.radio }); }
      else if (key === 'l') sound(horn, 0.8 * loud()); else if (key === 'r') { race?.boost(); sound(whirr, 0.8 * loud(), 0.6); }
    }
  }
}
const wlan = () => { setPsp({ wlan: !me().wlan }); sound(flick, 0.7, me().wlan ? 1.5 : 1.2); };
/** The disc door. Opening it lifts the disc's cover, shutting it loads the disc. */
export function door(wide = !doorOpen(get())) {
  set({ open: { ...get().open, psp: wide } });
  sound(wide ? ratchet : clunk, 0.7, wide ? 1.4 : 1.2);
  if (!wide && me().disc && powered()) { loaded = performance.now(); sound(spinUp, 0.7); }
}
let loaded = -1e9;
const holdKey = (id: string) => (on_: boolean) => { if (on_) down.add(id); else down.delete(id); };

// ---- the case, in millimetres ----

type Place = [number, number, number];
const FRONT: Place = [0, 0, 1], REAR: Place = [0, 0, -1], TOP: Place = [0, 1, 0], LOWER: Place = [0, -1, 0], LEFT: Place = [-1, 0, 0], RIGHT: Place = [1, 0, 0];
const X = (x: number) => (x - 339) / 4, Y = (y: number) => (143 - y) / 4;
const key = (id: Key, name: string, x: number, y: number, w: number, h: number): Control => ({ id, name, faces: FRONT, box: [X(x), Y(y), 19, w, h, 2], press: () => press(id), held: holdKey(id) });
const pill = (id: string, name: Control['name'], x: number, w: number, act: () => void, more: Partial<Control> = {}): Control => ({ id, name, faces: FRONT, box: [X(x), Y(256), 18.8, w / 4 + 1.5, 6, 1], press: act, ...more });
const plug = (what: 'usb' | 'phones' | 'dc' | 'cord', make: () => Float32Array, pitch: number) => () => { setPsp({ [what]: !me()[what] }); sound(make, 0.7, me()[what] ? pitch : pitch * 0.85); };
const louder = (by: number) => () => { setPsp({ volume: Math.max(0, Math.min(5, me().volume + by)), mute: false }); sound(tick, 0.8, by > 0 ? 1.7 : 1.5); };
export const CONTROLS: Control[] = [
  key('up', 'up', 70, 100, 7.4, 8), key('down', 'down', 70, 144, 7.4, 8), key('left', 'left', 48, 122, 8, 7.4), key('right', 'right', 92, 122, 8, 7.4),
  key('triangle', 'triangle', 608, 80, 9, 9), key('circle', 'circle', 651, 119, 9, 9), key('cross', 'cross', 615, 158, 9, 9), key('square', 'square', 571, 119, 9, 9),
  { id: 'nub', name: 'analog nub: left and right', faces: FRONT, box: [X(74), Y(216), 20.5, 14, 14, 3], value: (s) => s.psp.nub, spring: 0.5, slide(nub) {
    const p = me(), far = Math.abs(nub - 0.5) > 0.24, was_ = Math.abs(p.nub - 0.5) > 0.24;
    if (p.nub === 0.5) sound(tick, 0.4, 0.7);
    setPsp({ nub });
    if (!powered() || p.drive || !far || was_) return;
    press(nub > 0.5 ? 'right' : 'left');
  } },
  pill('home', 'HOME', 148, 38, () => press('home')),
  pill('quieter', (s) => `volume down, now ${s.psp.volume}`, 204, 22, louder(-1)), pill('louder', (s) => `volume up, now ${s.psp.volume}`, 252, 22, louder(1)),
  pill('display', 'screen brightness', 428, 22, () => { setPsp({ bright: (me().bright + 1) % 3 }); sound(tick, 0.8, 1.3); }), pill('note', 'sound off', 460, 22, () => { setPsp({ mute: !me().mute }); sound(tick, 0.8, me().mute ? 0.65 : 1.9); }, { on: (s) => s.psp.mute }),
  pill('select', 'SELECT', 504, 42, () => press('select')), pill('start', 'START', 550, 34, () => press('start')),
  { id: 'mic', name: (s) => (s.psp.mic ? 'microphone: the picture follows the whole desk' : 'microphone: listen to the desk'), faces: FRONT, box: [X(300), Y(256), 18.6, 13, 6, 1], press: () => { setPsp({ mic: !me().mic }); sound(pin, 0.6, me().mic ? 1.5 : 1.1); }, on: (s) => s.psp.mic },
  { ...key('l', 'L', 60, 24, 20, 7), faces: TOP, box: [-66, 33, 9.3, 24, 3, 7] }, { ...key('r', 'R', 618, 24, 20, 7), faces: TOP, box: [66, 33, 9.3, 24, 3, 7] },
  { id: 'wlan', name: 'WLAN switch', faces: TOP, box: [X(201), 34.6, 9.4, 11, 1, 5.4], press: wlan, on: (s) => s.psp.wlan },
  { id: 'usb', name: 'USB', faces: TOP, box: [X(360), 34.6, 9.6, 13, 1, 5], press: plug('usb', plugClick, 1.3), on: (s) => s.psp.usb },
  { id: 'power', name: 'power', faces: RIGHT, box: [82.4, -14.3, 9.3, 2, 14, 5.4], press: () => { const { on: lit, battery, dc } = me(); if (!battery && !dc) { sound(tick, 0.4); setPsp({ on: !lit }); return; } if (lit) { pause(); leave(); } setPsp({ on: !lit }); sound(chime, 0.6, lit ? 0.55 : 1.15); }, on: (s) => powered(s) },
  { id: 'stick-door', name: (s) => (s.psp.stickDoor ? 'shut the Memory Stick door' : 'open the Memory Stick door'), part: 'stick-door', faces: LEFT, box: [-82, 9.4, 9.3, 5, 26, 6], press: () => { setPsp({ stickDoor: !me().stickDoor }); sound(me().stickDoor ? flick : clunk, 0.6, 1.7); }, on: (s) => s.psp.stickDoor },
  { id: 'stick', name: (s) => (guest(s) ? 'take the camera\'s card out' : s.psp.stick ? 'take the Memory Stick out' : 'put the Memory Stick in'), faces: LEFT, box: [-79, 9, 9.3, 2, 20, 4], when: (s) => s.psp.stickDoor, press: () => { setPsp({ stick: !me().stick, row: 0 }); sound(tray, 0.6, me().stick ? 1.9 : 1.75); }, on: (s) => s.psp.stick || !!guest(s) },
  { id: 'phones', name: 'headphones', faces: LOWER, box: [X(116), -35.7, 3.6, 7, 1, 5], press: plug('phones', plugClick, 1), on: (s) => s.psp.phones },
  { id: 'dc', name: 'DC IN', faces: LOWER, box: [X(604), -34, 13.6, 7, 3, 7], press: plug('dc', plugClick, 0.8), on: (s) => s.psp.dc },
  { id: 'cord', name: 'strap hole', faces: LOWER, box: [-70, -33, 9.3, 14, 5, 6], press: plug('cord', leaf, 1.1), on: (s) => s.psp.cord },
  { id: 'door', name: (s) => (doorOpen(s) ? 'shut the disc door' : 'open the disc door'), part: 'door-pivot', faces: REAR, box: [-1.6, -4, 1, 70, 56, 2], press: () => door(), on: doorOpen },
  { id: 'disc', name: (s) => (s.psp.disc ? 'take the disc out' : 'put the disc in'), faces: REAR, box: [1.75, 0, 3, 58, 58, 1], when: doorOpen, press: () => { setPsp({ disc: !me().disc, row: 0 }); sound(tray, 0.8, me().disc ? 1.3 : 1.15); }, on: (s) => s.psp.disc },
  { id: 'cover', name: (s) => (s.psp.cover ? 'slide the battery cover off' : 'slide the battery cover on'), faces: REAR, box: [59.5, 0, 0.5, 46, 60, 1], press: () => { setPsp({ cover: !me().cover }); sound(me().cover ? clunk : flick, 0.6, 1); }, on: (s) => !s.psp.cover },
  { id: 'battery', name: (s) => (s.psp.battery ? 'take the battery out' : 'put the battery in'), faces: REAR, box: [55, 0, 3, 33, 52, 1], when: (s) => !s.psp.cover, press: () => { setPsp({ battery: !me().battery }); sound(tray, 0.9, me().battery ? 0.95 : 0.8); }, on: (s) => s.psp.battery },
];
export const PORTS: Port[] = [
  { on: (s) => s.psp.usb, shape: 'flat', at: [X(360), 34.6, 9.6], out: [0, 1, 0], wide: 8.5 },
  { on: (s) => s.psp.phones, shape: 'round', at: [X(110), -35.7, 3.6], out: [0, -1, 0] },
  { on: (s) => s.psp.dc, shape: 'round', at: [X(604), -35.7, 13.6], out: [0, -1, 0] },
  { on: (s) => s.psp.cord, shape: 'cord', at: [-68, -33.5, 9.3], out: [-0.4, -0.9, 0] },
];
export const KEYS: Keys = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', Enter: 'cross', Backspace: 'circle' };
/** How fast the disc turns, in turns a second: with the music, one turn each beat. Without any it idles. */
export function turning(s: DeskState) {
  if (!s.psp.disc || !powered(s)) return 0;
  if (s.psp.writing !== null || (s.playing && s.pairs.includes('song to disc'))) return s.bpm / 60;
  const song = s.psp.playing && s.psp.song !== 'harbour' && s.psp.song !== 'road' && songOf(s.psp.song!, s);
  return song ? song.bpm / 60 : 0.35;
}
export const lively = (s: DeskState) => powered(s) && (s.psp.app !== null || s.psp.writing !== null || performance.now() - loaded < 1200);

// ---- the screen, 480 by 272 ----

type G = CanvasRenderingContext2D;
const ICON: ((g: G) => void)[] = [
  (g) => { g.beginPath(); g.arc(0, 0, 7, 0, 7); g.stroke(); for (let i = 0; i < 8; i++) { g.save(); g.rotate((i * Math.PI) / 4); g.strokeRect(-1.5, -12, 3, 4); g.restore(); } },
  (g) => { g.strokeRect(-11, -7, 22, 15); g.beginPath(); g.arc(0, 1, 4.5, 0, 7); g.stroke(); g.strokeRect(-4, -11, 8, 4); },
  (g) => { g.beginPath(); g.moveTo(-4, 8); g.lineTo(-4, -9); g.lineTo(8, -11); g.lineTo(8, 5); g.stroke(); g.beginPath(); g.arc(-7, 8, 3.2, 0, 7); g.arc(5, 5, 3.2, 0, 7); g.fill(); },
  (g) => { g.strokeRect(-11, -8, 22, 16); for (const y of [-8, 5]) for (let i = 0; i < 4; i++) g.fillRect(-9 + i * 5.4, y + 0.8, 2.6, 1.8); },
  (g) => { g.beginPath(); g.roundRect(-12, -6, 24, 13, 6); g.stroke(); g.fillRect(-8, -0.5, 6, 1.6); g.fillRect(-5.8, -2.7, 1.6, 6); g.beginPath(); g.arc(5, -1, 1.3, 0, 7); g.arc(8, 2, 1.3, 0, 7); g.fill(); },
  (g) => { g.beginPath(); g.arc(0, 0, 10, 0, 7); g.moveTo(-10, 0); g.lineTo(10, 0); g.ellipse(0, 0, 4.5, 10, 0, 0, 7); g.stroke(); },
];
const type = (g: G, t: string, x: number, y: number, size = 13, align: CanvasTextAlign = 'left', alpha = 1) => { g.globalAlpha = alpha; g.font = `600 ${size}px Inter, sans-serif`; g.textAlign = align; g.fillText(t, x, y); g.globalAlpha = 1; };
const time = (seconds: number) => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;
let seen = -1, slideFrom = 0, slidAt = 0;

export function draw(g: G, s: DeskState, now: number) {
  const p = s.psp, t = now / 1000;
  g.globalAlpha = 1; g.fillStyle = '#000'; g.fillRect(0, 0, 480, 272);
  if (!powered(s)) return;
  g.textBaseline = 'alphabetic'; g.lineJoin = 'round';
  if (p.app === 'race') { if (race) race.draw(g, s, now, down); else { g.fillStyle = '#fff'; type(g, 'loading', 240, 140, 14, 'center'); } }
  else if (p.app === 'ball') { if (ball) { ball.tick(s, now); ball.draw(g, 480, 272, 1, s); } if (p.info) { g.fillStyle = '#fff'; type(g, 'up and down: paddle     cross: pause     left and right: speed', 240, 226, 12, 'center'); } }
  else if (p.app === 'music') music(g, s, t);
  else if (p.app === 'video') { const at = p.playing ? songSeconds() % FILM : film; tram(g, at); if (!p.playing || p.info) bar(g, at / FILM, `last tram   ${time(at)} / ${time(FILM)}`, !p.playing); }
  else if (p.app === 'photo') { tram(g, PICTURES[p.row % PICTURES.length]); if (p.info) bar(g, (p.row + 1) / PICTURES.length, `picture ${p.row + 1} of ${PICTURES.length}`, false); }
  else if (p.app === 'clips') drawClips(g, s, now);
  else if (p.app === 'near') near(g, s, t);
  else menu(g, s, t, now);
  if (p.app === null && p.playing && p.song) { g.fillStyle = '#fff'; type(g, songOf(p.song, s)?.name ?? '', 20, 258, 11, 'left', 0.7); bars(g, spectrum(p.mic), 118, 260, 60, 14, 10); }
  if (p.bright < 2) { g.fillStyle = `rgba(0,0,0,${1 - LIGHTS[p.bright]})`; g.fillRect(0, 0, 480, 272); }
}
const backdrop = (g: G, s: DeskState, t: number) => {
  const sky = g.createLinearGradient(0, 0, 480, 272), [a, b, c] = THEMES[s.psp.theme];
  sky.addColorStop(0, a); sky.addColorStop(0.55, b); sky.addColorStop(1, c);
  g.fillStyle = sky; g.fillRect(0, 0, 480, 272);
  for (let k = 0; k < 3; k++) {
    g.beginPath(); g.moveTo(0, 272);
    for (let x = 0; x <= 480; x += 8) g.lineTo(x, 168 + k * 13 + Math.sin(x / (92 + k * 21) + t * (0.35 + k * 0.1) + k * 1.7) * (20 - k * 4));
    g.lineTo(480, 272); g.fillStyle = `rgba(230,240,248,${0.09 + k * 0.03})`; g.fill();
  }
  g.fillStyle = g.strokeStyle = '#fff'; g.lineWidth = 1.7;
};
function menu(g: G, s: DeskState, t: number, now: number) {
  const p = s.psp;
  backdrop(g, s, t);
  if (seen !== p.section) { slideFrom = seen < 0 ? 0 : p.section - seen; seen = p.section; slidAt = now; }
  const left = slideFrom * 66 * Math.max(0, 1 - (now - slidAt) / 160) ** 2;
  ICON.forEach((icon, i) => {
    const chosen = i === p.section, x = 64 + i * 66;
    g.save(); g.translate(x, 88); g.scale(chosen ? 1.6 : 1.15, chosen ? 1.6 : 1.15); g.globalAlpha = chosen ? 1 : 0.55; icon(g); g.restore();
    if (chosen) type(g, SECTIONS[i], x, 124, 13, 'center');
  });
  const all = items(s), x = Math.min(300, 52 + p.section * 66 + left);
  const loading = now - loaded < 1200;
  if (!all.length) type(g, p.section === 3 ? 'no disc' : 'no disc, no memory stick', x, 156, 14);
  all.slice(Math.max(0, p.row - 1), Math.max(0, p.row - 1) + 4).forEach((item, i) => {
    const n = Math.max(0, p.row - 1) + i, chosen = n === p.row, y = 156 + i * 28;
    if (chosen) { g.globalAlpha = 0.2; g.beginPath(); g.roundRect(x - 10, y - 16, 178, 25, 5); g.fill(); g.globalAlpha = 1; }
    type(g, item.name, x, y, chosen ? 14 : 13, 'left', chosen ? 1 : 0.6);
    type(g, item.side, x + 160, y, 11, 'right', chosen ? 0.8 : 0.45);
  });
  const clock = new Date();
  type(g, `${clock.getDate()}/${clock.getMonth() + 1}  ${clock.getHours()}:${String(clock.getMinutes()).padStart(2, '0')}`, 436, 22, 12, 'right');
  g.strokeRect(444, 12, 22, 10); if (p.battery) g.fillRect(446, 14, p.dc ? 18 : 14, 6); g.fillRect(467, 15, 2, 4);
  if (loading) type(g, 'reading the disc', 20, 22, 12, 'left', 0.5 + 0.5 * Math.sin(t * 9)); else type(g, [p.wlan && 'wlan', p.usb && 'usb', p.mute && 'sound off', p.phones && 'phones'].filter(Boolean).join('   '), 20, 22, 11, 'left', 0.75);
  if (p.info) { g.fillStyle = 'rgba(8,14,22,.78)'; g.fillRect(0, 228, 480, 44); g.fillStyle = '#fff'; type(g, 'cross: open     circle: back     square: play or pause     select: colour', 240, 254, 12, 'center'); }
}
/** How loud a pitch is, from the lowest (0) to the highest (1). High ones are always weaker, so they count for more. */
const loudAt = (heights: Uint8Array, f: number) => Math.min(1, (heights[Math.floor(2 * 90 ** f)] / 255) * (0.55 + 0.8 * f));
/** Bars, one for each group of pitches. */
function bars(g: G, heights: Uint8Array, x: number, y: number, w: number, h: number, n: number) {
  for (let i = 0; i < n; i++) { const v = loudAt(heights, i / n); g.fillRect(x + (i * w) / n, y - v * h - 1, w / n - 2, v * h + 1); }
}
function music(g: G, s: DeskState, t: number) {
  const p = s.psp, live = s.pairs.includes('song to disc'), song = live ? null : songOf(p.song ?? 'desk', s), heights = spectrum(p.mic || live);
  backdrop(g, s, t);
  g.fillStyle = 'rgba(6,10,18,.62)'; g.fillRect(0, 0, 480, 272); g.fillStyle = g.strokeStyle = '#fff';
  const glow = THEMES[p.theme][1];
  if (p.look === 0) { g.fillStyle = glow; bars(g, heights, 34, 176, 412, 112, 32); g.fillStyle = 'rgba(255,255,255,.85)'; for (let i = 0; i < 32; i++) { const v = loudAt(heights, i / 32); g.fillRect(34 + i * 12.9, 173 - v * 112, 10.9, 2); } }
  else if (p.look === 1) { for (let r = 0; r < 3; r++) { g.strokeStyle = r ? glow : '#fff'; g.globalAlpha = 1 - r * 0.28; g.lineWidth = 2; g.beginPath(); for (let i = 0; i <= 64; i++) { const v = loudAt(heights, (i <= 32 ? i : 64 - i) / 32), a = (i / 64) * Math.PI * 2 + t * 0.3 * (r + 1), d = 40 + r * 12 + v * 46; g.lineTo(240 + Math.cos(a) * d, 116 + Math.sin(a) * d); } g.closePath(); g.stroke(); } g.globalAlpha = 1; }
  else for (let k = 0; k < 7; k++) { g.globalAlpha = 1 - k * 0.11; g.strokeStyle = k % 2 ? glow : '#fff'; g.lineWidth = 1.6; g.beginPath(); for (let x = 0; x <= 48; x++) { const v = loudAt(heights, ((x * 3 + k * 5) % 60) / 60); g.lineTo(24 + x * 9, 50 + k * 20 - v * 30 * Math.sin((x / 48) * Math.PI) - Math.sin(x / 5 + t * 2 + k) * 3); } g.stroke(); }
  g.globalAlpha = 1; g.fillStyle = g.strokeStyle = '#fff'; g.lineWidth = 1.7;
  if (live) { strip(g, s); type(g, 'the sampler plays', 24, 26, 12, 'left', 0.75); return; }
  if (!song) { type(g, 'no music here', 240, 214, 15, 'center'); return; }
  const length = song.bars.length * 960 / song.bpm / 4, at = (p.playing ? songSeconds() : paused) % length;
  type(g, song.name, 34, 212, 18); type(g, p.song === 'harbour' ? 'memory stick' : 'disc', 446, 212, 12, 'right', 0.7);
  g.globalAlpha = 0.3; g.fillRect(34, 226, 412, 4); g.globalAlpha = 1; g.fillRect(34, 226, (412 * at) / length, 4);
  type(g, `${time(at)} / ${time(length)}`, 34, 250, 12, 'left', 0.8);
  if (p.playing) { g.fillRect(232, 240, 4, 12); g.fillRect(240, 240, 4, 12); } else { g.beginPath(); g.moveTo(233, 239); g.lineTo(245, 246); g.lineTo(233, 253); g.fill(); }
  type(g, p.mute ? 'sound off' : `volume ${p.volume}`, 446, 250, 12, 'right', 0.8);
  if (p.info) type(g, `${song.bpm} bpm, ${song.bars.length} bars`, 24, 26, 12, 'left', 0.75);
  if (p.mic) type(g, 'microphone on', 456, 26, 12, 'right', 0.75);
}
/** The chain of patterns that is being written to the disc. */
function strip(g: G, s: DeskState) {
  const { writing } = s.psp, n = s.chain.length, w = Math.min(38, 412 / n);
  g.fillStyle = 'rgba(6,10,18,.78)'; g.fillRect(0, 194, 480, 78);
  s.chain.forEach((bar, i) => {
    const x = 34 + i * w;
    g.fillStyle = i === s.chainAt && s.playing ? '#ffb03a' : 'rgba(255,255,255,.22)'; g.beginPath(); g.roundRect(x, 204, w - 4, 22, 4); g.fill();
    g.fillStyle = i === s.chainAt && s.playing ? '#1a1206' : '#fff'; if (w > 14) type(g, String(bar + 1), x + (w - 4) / 2, 220, 12, 'center');
  });
  g.fillStyle = '#fff'; g.globalAlpha = 0.3; g.fillRect(34, 236, 412, 5); g.globalAlpha = 1; g.fillRect(34, 236, 412 * (writing ?? 1), 5);
  type(g, writing === null ? 'on the disc: sampler song' : `writing to disc ${Math.round(writing * 100)}%`, 34, 260, 12); type(g, `${n} ${n === 1 ? 'bar' : 'bars'}, ${s.bpm} bpm`, 446, 260, 12, 'right', 0.8);
}
function bar(g: G, at: number, text: string, still: boolean) {
  g.fillStyle = 'rgba(8,14,22,.72)'; g.fillRect(0, 232, 480, 40); g.fillStyle = '#fff';
  g.globalAlpha = 0.35; g.fillRect(24, 242, 432, 4); g.globalAlpha = 1; g.fillRect(24, 242, 432 * at, 4); type(g, text, 24, 262, 12);
  if (still) type(g, 'paused', 456, 262, 12, 'right');
}
const NAMES: Record<GadgetId, string> = { po33: 'pocket operator', flipper: 'flipper zero', switch: 'switch lite', '3ds': '3ds', psp: 'psp', camcorder: 'camcorder', cybershot: 'cyber-shot' };
function near(g: G, s: DeskState, t: number) {
  backdrop(g, s, t);
  if (!s.psp.wlan) { type(g, 'the WLAN switch on the top edge is off', 240, 136, 15, 'center'); type(g, 'cross: switch it on', 240, 160, 12, 'center', 0.7); return; }
  g.save(); g.translate(120, 136);
  for (let i = 0; i < 4; i++) { const r = ((t * 0.35 + i / 4) % 1) * 104; g.globalAlpha = 1 - r / 104; g.beginPath(); g.arc(0, 0, r, 0, 7); g.stroke(); }
  g.restore(); g.globalAlpha = 1; g.beginPath(); g.arc(120, 136, 5, 0, 7); g.fill();
  const [x, y] = s.at.psp, all = (Object.keys(NAMES) as GadgetId[]).filter((id) => id !== 'psp').map((id) => ({ id, mm: Math.hypot(s.at[id][0] - x, s.at[id][1] - y) / 3 })).sort((a, b) => a.mm - b.mm);
  all.forEach(({ id, mm }, i) => {
    const a = Math.atan2(s.at[id][1] - y, s.at[id][0] - x), r = Math.min(98, mm / 3);
    g.fillStyle = gap('psp', id, s) < 30 ? '#ffb03a' : '#fff'; g.beginPath(); g.arc(120 + Math.cos(a) * r, 136 + Math.sin(a) * r, 4, 0, 7); g.fill();
    type(g, NAMES[id], 254, 70 + i * 28, 14); type(g, `${Math.round(mm / 10)} cm`, 456, 70 + i * 28, 12, 'right', 0.75);
  });
  g.fillStyle = '#fff'; type(g, 'near you', 254, 40, 12, 'left', 0.7);
}

// ---- the film: the last tram of the night, drawn frame by frame ----

export const FILM = 24;
function tram(g: G, at: number) {
  const night = Math.min(1, at / 14), mix = (a: number[], b: number[]) => `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * night))})`;
  const sky = g.createLinearGradient(0, 0, 0, 200);
  sky.addColorStop(0, mix([58, 70, 120], [10, 14, 34])); sky.addColorStop(1, mix([240, 150, 110], [44, 40, 78]));
  g.fillStyle = sky; g.fillRect(0, 0, 480, 272);
  if (night > 0.4) { g.fillStyle = '#fff'; for (let i = 0; i < 40; i++) { g.globalAlpha = (night - 0.4) * (0.4 + 0.6 * Math.abs(Math.sin(at + i))); g.fillRect((i * 137) % 480, (i * 53) % 110, 1.6, 1.6); } g.globalAlpha = 1; }
  g.fillStyle = mix([255, 226, 170], [236, 236, 246]); g.beginPath(); g.arc(376, 60 + 60 * Math.cos(night * 3.1) * (night < 0.5 ? 1 : -0.2), 20, 0, 7); g.fill();
  // the town slides by, the far rows slower
  for (const [k, speed, base, tall, a, b] of [[0, 6, 176, 60, [120, 86, 118], [24, 24, 52]], [1, 16, 190, 78, [78, 54, 88], [15, 16, 38]]] as [number, number, number, number, number[], number[]][]) {
    const off = at * speed;
    for (let i = -1; i < 14; i++) {
      const n = i + Math.floor(off / 44), x = i * 44 - (off % 44), h = tall * (0.45 + 0.55 * Math.abs(Math.sin(n * 2.7 + k)));
      g.fillStyle = mix(a, b); g.fillRect(x, base - h, 40, h + 20); if (n % 3 === 0) { g.beginPath(); g.moveTo(x, base - h); g.lineTo(x + 20, base - h - 14); g.lineTo(x + 40, base - h); g.fill(); }
      for (let w = 0; w < 6; w++) if ((n * 7 + w * 5) % 11 < 11 * night * 0.7) { g.fillStyle = '#ffd27a'; g.fillRect(x + 7 + (w % 2) * 17, base - h + 9 + Math.floor(w / 2) * 15, 8, 8); }
    }
  }
  g.fillStyle = mix([70, 56, 70], [16, 16, 28]); g.fillRect(0, 196, 480, 76); g.fillStyle = mix([150, 130, 140], [70, 70, 96]); g.fillRect(0, 238, 480, 2); g.fillRect(0, 250, 480, 2);
  // the tram comes, stops for someone with an umbrella, and leaves
  const stop = 170, x = at < 8 ? stop + 420 * (1 - at / 8) ** 2 : at < 15 ? stop : stop - 34 * (at - 15) ** 1.6, bob = at < 8 || at > 15 ? Math.sin(at * 16) * 0.8 : 0;
  g.save(); g.translate(x, 158 + bob);
  g.strokeStyle = '#1a1c28'; g.lineWidth = 2; g.beginPath(); g.moveTo(92, 0); g.lineTo(110, -22); g.lineTo(92, -34); g.moveTo(-600, -35); g.lineTo(900, -35); g.stroke();
  g.fillStyle = '#b8402f'; g.beginPath(); g.roundRect(0, 0, 196, 80, 12); g.fill(); g.fillStyle = '#f0e4cc'; g.fillRect(0, 44, 196, 9);
  const doors = at > 9 && at < 14;
  for (let i = 0; i < 5; i++) { g.fillStyle = night > 0.35 ? '#ffdf94' : '#cfe0e6'; g.beginPath(); g.roundRect(12 + i * 36, 11, 28, 28, 3); g.fill(); }
  g.fillStyle = doors ? '#ffe9b4' : '#8f3124'; g.fillRect(84, 12, 28, 66);
  if (at > 12) { g.fillStyle = '#28242f'; g.beginPath(); g.arc(134, 25, 6, 0, 7); g.fill(); g.fillRect(127, 31, 14, 8); }
  g.fillStyle = '#17151d'; for (const w of [34, 62, 136, 164]) { g.beginPath(); g.arc(w, 82, 9, 0, 7); g.fill(); }
  g.fillStyle = '#fff3c4'; g.beginPath(); g.arc(5, 62, 4, 0, 7); g.fill(); g.globalAlpha = 0.18 + 0.12 * night; g.beginPath(); g.moveTo(3, 60); g.lineTo(-90, 92); g.lineTo(-90, 52); g.fill(); g.globalAlpha = 1;
  g.restore();
  if (at < 12) { const px = at < 9.5 ? 300 : 300 - ((at - 9.5) / 2.5) * 32; g.fillStyle = '#1d1a26'; g.beginPath(); g.arc(px, 200, 6, 0, 7); g.fill(); g.fillRect(px - 6, 206, 12, 22); g.fillRect(px - 5, 228, 4, 10); g.fillRect(px + 1, 228, 4, 10); if (at < 9.5) { g.fillStyle = '#e8b53e'; g.beginPath(); g.arc(px, 192, 20, Math.PI, 0); g.fill(); g.fillStyle = '#1d1a26'; g.fillRect(px + 8, 192, 1.6, 22); } }
  g.fillStyle = 'rgba(210,220,240,.35)'; for (let i = 0; i < 46; i++) g.fillRect((i * 97 + at * 40) % 480, (i * 61 + at * 330) % 272, 1, 9);
  const edge = Math.max(0, 1 - at) + Math.max(0, at - FILM + 2) / 2;
  if (edge > 0) { g.fillStyle = `rgba(0,0,0,${Math.min(1, edge)})`; g.fillRect(0, 0, 480, 272); }
}
