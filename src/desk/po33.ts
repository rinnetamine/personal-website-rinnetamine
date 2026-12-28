/** What the PO-33's keys, knobs and parts do. */
import { useEffect, useState } from 'react';
import { arm, copySound, deleteSound, play, playKey, setVolume, snap, stop, tempo } from './audio';
import { clampTempo, TEMPO_MAX, TEMPO_MIN, TEMPO_PRESETS } from './pattern';
import { chainKey, clearPattern, FX, get, lockStep, PAGES, pastePattern, set, setTempo, setTone, show, toggle, toneAt, type DeskState, type Held, type Tone } from './store';

export const COLS = [37, 81, 124, 167, 210];
export const ROWS = [259, 307, 356, 404, 453];

const changeTempo = (bpm: number) => tempo(() => setTempo(bpm));
const CODES = ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'KeyQ', 'KeyW', 'KeyE', 'KeyR', 'KeyA', 'KeyS', 'KeyD', 'KeyF', 'KeyZ', 'KeyX', 'KeyC', 'KeyV'];

/** True while "write" is physically kept down, by a finger or by shift. */
let writeDown = false;
let writeUsed = false;

export function pressKey(i: number) {
  const s = get();
  if (!s.power) return;
  const n = String(i + 1);
  if (s.hold === 'sound') {
    if (s.write && !s.tabBroken) { copySound(s.slot, i); show(`c ${n}`); } else { set({ slot: i }); show(n); }
    set({ used: true });
    if (!s.playing) playKey(i, s.lastKey[i]);
  } else if (s.hold === 'pattern') {
    if (s.write && !s.tabBroken) { pastePattern(i); show(`c ${n}`); set({ used: true }); }
    else { chainKey(i); show(n); }
  } else if (s.hold === 'bpm') { setVolume((i + 1) / 16); show(n); set({ used: true }); }
  else if (s.hold === 'fx') {
    if (i === 15 && s.write && !s.tabBroken) set({ stepFx: Object.fromEntries(Object.entries(s.stepFx).filter(([key]) => !key.startsWith(`${s.pattern}.`))) });
    set({ fx: i === 15 || s.fx === i ? null : i, used: true });
  } else if (s.hold === 'rec') {
    if (!s.tabBroken) void arm(s.armed === i ? null : i);
    set({ used: true });
  } else if (writeDown && s.playing && !s.tabBroken) {
    writeUsed = true;
    set({ lastKey: s.lastKey.map((key, slot) => (slot === s.slot ? i : key)) });
    playKey(s.slot, i, true);
  } else if (s.write && !s.tabBroken) {
    toggle(s.slot, i);
    if (!s.playing) playKey(s.slot, s.lastKey[s.slot]);
  } else {
    set({ lastKey: s.lastKey.map((key, slot) => (slot === s.slot ? i : key)) });
    playKey(s.slot, i);
  }
}

/** One click holds a function key down, the next lets go. Letting go without having used it is the key's own action. */
function holdKey(name: Exclude<Held, null>) {
  const s = get();
  if (!s.power) return;
  if (s.hold === 'rec' && !s.tabBroken && name === 'pattern') { clearPattern(); show('clr'); set({ used: true }); return; }
  if (s.hold === 'rec' && !s.tabBroken && name === 'sound') { deleteSound(s.slot); show('del'); set({ used: true }); return; }
  if (s.hold === 'sound' && name === 'bpm') { show('bat 3'); set({ used: true }); return; }
  if (s.armed !== null) void arm(null);
  if (s.hold !== name) { set({ hold: name, used: false }); return; }
  if (name === 'bpm' && !s.used) changeTempo(TEMPO_PRESETS[(TEMPO_PRESETS.indexOf(s.bpm) + 1) % 3]);
  if (name === 'fx' && !s.used) { const page = (s.page + 1) % PAGES.length; set({ page }); show(PAGES[page]); }
  set({ hold: null, ...(name === 'fx' ? { fx: null } : {}) });
}

const togglePlay = () => { if (get().power) (get().playing ? stop : play)(); };
const toggleWrite = () => { if (get().power) set({ write: !get().write }); };

function turnTone(patch: Partial<Tone>, text: string) {
  const s = get();
  const live = (s.write || writeDown) && !s.tabBroken;
  if (live && s.playing) {
    // Lock the step that is heard now. While the knob keeps moving, the clock locks each step it reaches.
    writeUsed ||= writeDown;
    set({ tweak: { ...s.tweak, ...patch } });
    clearTimeout(tweakTimer);
    tweakTimer = setTimeout(() => set({ tweak: null }), 260);
    if (s.beat.hits.includes(s.slot)) lockStep(s.pattern, s.slot, s.beat.step, patch);
  } else setTone(patch);
  show(text);
}
let tweakTimer: ReturnType<typeof setTimeout> | undefined;

export interface Dial { label: string; value: number; min: number; max: number; step: number; text: string; turn: (v: number) => void }
const hundred = (v: number) => String(Math.round(v * 100));
export function dials(s: DeskState): [Dial, Dial] {
  const tone = { ...toneAt(s.slot, null), ...s.tweak };
  if (s.hold === 'bpm') return [
    { label: 'knob a, swing', value: s.swing, min: 0, max: 1, step: 0.05, text: `${hundred(s.swing)} percent`, turn: (swing) => { set({ swing, used: true }); show(hundred(swing)); } },
    { label: 'knob b, tempo', value: s.bpm, min: TEMPO_MIN, max: TEMPO_MAX, step: 1, text: `${s.bpm} bpm`, turn: (bpm) => { changeTempo(bpm); set({ used: true }); show(String(clampTempo(bpm))); } },
  ];
  const unit = (label: string, key: 'volume' | 'resonance' | 'start' | 'length' | 'filter', min = 0): Dial => ({
    label, value: tone[key], min, max: 1, step: 0.02, text: `${hundred(tone[key])} percent`, turn: (v) => turnTone({ [key]: v }, hundred(v)),
  });
  if (s.page === 1) return [unit('knob a, filter: low-pass to high-pass', 'filter', -1), unit('knob b, resonance', 'resonance')];
  if (s.page === 2) return [unit('knob a, start of the sound', 'start'), unit('knob b, length of the sound', 'length')];
  return [
    { label: 'knob a, pitch', value: tone.pitch, min: -5, max: 5, step: 1, text: `${tone.pitch} scale steps`, turn: (pitch) => turnTone({ pitch }, String(pitch)) },
    unit('knob b, volume', 'volume'),
  ];
}

export const KEYS: { label: string; x: number; y: number }[] = Array.from({ length: 16 }, (_, i) => ({ label: String(i + 1), x: COLS[i % 4], y: ROWS[1 + (i >> 2)] }));
export const FUNCTIONS: { name: string; x: number; y: number; act: () => void; on: (s: DeskState) => boolean; help: string }[] = [
  { name: 'sound', x: COLS[0], y: ROWS[0], act: () => holdKey('sound'), on: (s) => s.hold === 'sound', help: 'sound: hold, then a key picks the sound' },
  { name: 'pattern', x: COLS[1], y: ROWS[0], act: () => holdKey('pattern'), on: (s) => s.hold === 'pattern', help: 'pattern: hold, then keys pick or chain patterns' },
  { name: 'bpm', x: COLS[2], y: ROWS[0], act: () => holdKey('bpm'), on: (s) => s.hold === 'bpm', help: 'bpm: hold for swing, tempo and volume, let go for the next preset' },
  { name: 'record', x: COLS[4], y: ROWS[1], act: () => holdKey('rec'), on: (s) => s.hold === 'rec', help: 'record: hold, then a key, then make a sound' },
  { name: 'fx', x: COLS[4], y: ROWS[2], act: () => holdKey('fx'), on: (s) => s.hold === 'fx', help: 'fx: hold, then a key for an effect, let go for the next knob page' },
  { name: 'play', x: COLS[4], y: ROWS[3], act: togglePlay, on: (s) => s.playing, help: 'play' },
  { name: 'write', x: COLS[4], y: ROWS[4], act: toggleWrite, on: (s) => s.write, help: 'write: keys become steps' },
];

export function meaning(s: DeskState, i: number): { lit: boolean; name: string; pressed?: boolean } {
  const n = i + 1;
  if (s.hold === 'sound') return { lit: s.slot === i || s.beat.hits.includes(i), name: `sound ${n}${s.recorded.includes(i) ? ', recorded' : ''}` };
  if (s.hold === 'pattern') return { lit: s.pattern === i, name: `pattern ${n}`, pressed: s.chain.includes(i) };
  if (s.hold === 'bpm') return { lit: s.volume * 16 >= n, name: `volume ${n}`, pressed: Math.round(s.volume * 16) === n };
  if (s.hold === 'fx') return { lit: s.fx === i, name: `effect ${FX[i]}`, pressed: s.fx === i };
  if (s.hold === 'rec') return { lit: s.armed === i, name: `record into sound ${n}`, pressed: s.armed === i };
  if (s.write) { const set = s.patterns[s.pattern][s.slot][i] !== null; return { lit: set !== (s.beat.step === i), name: `step ${n}`, pressed: set }; }
  return { lit: s.beat.hits.includes(i), name: `key ${n}` };
}

/** A finger on "write": held while turning a knob or playing it works like shift, a short press toggles the mode. */
export const writeKey = {
  press() { writeDown = true; writeUsed = false; },
  release() { if (writeDown && !writeUsed) toggleWrite(); writeDown = false; },
  cancel() { writeDown = false; },
};

export const toggleTab = () => { set({ tabBroken: !get().tabBroken }); if (get().armed !== null) void arm(null); snap(); };
export const toggleCells = () => { if (get().playing) stop(); set({ power: !get().power, hold: null, write: false, fx: null }); snap(); };
export const toggleStand = () => { set({ stand: !get().stand }); snap(); };

/** The computer's keys play the pads while `active`. Returns the pad that is down. */
export function usePads(active: boolean) {
  const [down, setDown] = useState<number | null>(null);
  useEffect(() => {
    if (!active) return;
    const onDown = (e: KeyboardEvent) => {
      if (e.key === 'Shift') writeKey.press();
      const i = CODES.indexOf(e.code);
      if (i < 0 || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
      setDown(i);
      pressKey(i);
    };
    const onUp = (e: KeyboardEvent) => { if (e.key === 'Shift') writeKey.cancel(); setDown(null); };
    addEventListener('keydown', onDown);
    addEventListener('keyup', onUp);
    return () => { removeEventListener('keydown', onDown); removeEventListener('keyup', onUp); writeKey.cancel(); setDown(null); };
  }, [active]);
  return [down, setDown] as const;
}
