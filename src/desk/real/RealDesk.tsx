import { Suspense, useEffect, useReducer, useRef, useState, type ButtonHTMLAttributes, type PointerEvent } from 'react';
import { Canvas } from '@react-three/fiber';
import { useProgress } from '@react-three/drei';
import * as THREE from 'three';
import '../desk.css';
import './real.css';
import { deviceSound, knock, lampClick, plug, plugHeadphones, plugLineIn, unlock } from '../audio';
import { CARDS, isLoose, letGo, spot, step as stepCard, swap } from '../cards';
import * as camcorder from '../devices/camcorder';
import type { Control } from '../devices/control';
import * as cybershot from '../devices/cybershot';
import { lid } from '../devices/ds3';
import { DEVICES } from '../devices';
import { jolt } from '../devices/flipper';
import { door } from '../devices/psp';
import { LcdArt } from '../lcd';
import { useDesk } from '../parts';
import { PAIRS, running, shown, watchPairs, type Pair } from '../pairs';
import { covers, drop, gap, keepFree, move, nudge } from '../place';
import { dials, FUNCTIONS, KEYS, meaning, pressKey, toggleCells, toggleStand, toggleTab, usePads, writeKey, type Dial } from '../po33';
import { ratchet } from '../sounds';
import { get, set, type CardId, type GadgetId, type View } from '../store';
import { Panel, putBack, ViewBar } from '../ui';
import { cam, fitScreen, onFrame, panTo, pose, reduced, WORLD } from '../view';
import { MODELS, pressed, X, Y } from './models';
import { rig, type Box } from './rig';
import { pointer, Stage } from './Stage';

/** Ties an HTML control to a place on a 3D part. The scene keeps it there, and hides it while that side faces away. */
function useHit(device: string, box: Box, faces?: [number, number, number], part?: string) {
  const ref = useRef<HTMLElement>(null);
  const key = [device, box, faces, part].join();
  useEffect(() => {
    const hit = { el: ref.current!, device, box, faces, part };
    rig.hits.add(hit);
    rig.dirty = true;
    return () => void rig.hits.delete(hit);
  }, [key]);
  return ref;
}
const UP: [number, number, number] = [0, 0, 1], DOWN: [number, number, number] = [0, 0, -1];

function Hit({ device, box, faces, part, ...rest }: { device: string; box: Box; faces?: [number, number, number]; part?: string } & ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button ref={useHit(device, box, faces, part) as React.RefObject<HTMLButtonElement>} type="button" {...rest} />;
}

// ---- PO-33 ----

const PAD: [number, number, number] = [10.6, 10.4, 5];
const press = (i: number, down: boolean) => { if (down) pressed.add(i); else pressed.delete(i); rig.dirty = true; };

function Knob({ x, dial }: { x: number; dial: Dial }) {
  const { label, value, min, max, step, text, turn } = dial;
  const drag = useRef<{ x: number; y: number; value: number } | null>(null);
  const clamp = (v: number) => Math.min(max, Math.max(min, Math.round(v / step) * step));
  return (
    <div ref={useHit('po33', [X(x), Y(259), 20, 10.4, 10.4, 13.6], UP) as React.RefObject<HTMLDivElement>} className="hit" role="slider" tabIndex={0} aria-label={label} aria-valuemin={min} aria-valuemax={max} aria-valuenow={value} aria-valuetext={text}
      onPointerDown={(e) => { e.stopPropagation(); e.currentTarget.setPointerCapture(e.pointerId); drag.current = { x: e.clientX, y: e.clientY, value }; }}
      onPointerMove={(e) => { const from = drag.current; if (from && get().power) turn(clamp(from.value + ((from.y - e.clientY + e.clientX - from.x) / 170) * (max - min))); }}
      onPointerUp={() => { drag.current = null; }} onPointerCancel={() => { drag.current = null; }}
      onWheel={(e) => { if (get().power) turn(clamp(value - Math.sign(e.deltaY) * step)); }}
      onKeyDown={(e) => {
        const by = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1, PageUp: 10, PageDown: -10 }[e.key];
        if (!get().power || !(by || e.key === 'Home' || e.key === 'End')) return;
        turn(e.key === 'Home' ? min : e.key === 'End' ? max : clamp(value + by! * step));
        e.preventDefault();
      }} />
  );
}

function Po33Controls() {
  const s = useDesk((state) => state);
  const [down] = usePads(s.held === 'po33' && s.view === 'front');
  const last = useRef<number | null>(null);
  useEffect(() => {
    if (last.current !== null) press(last.current, false);
    if (down !== null) press(down, true);
    last.current = down;
  }, [down]);
  const [a, b] = dials(s);
  const stop = (e: PointerEvent) => e.stopPropagation();
  return (
    <>
      {KEYS.map(({ label, x, y }, i) => {
        const { name, pressed: on } = meaning(s, i);
        return <Hit key={label} device="po33" box={[X(x), Y(y), 16, ...PAD]} faces={UP} className="hit" aria-label={name} aria-pressed={on}
          onPointerDown={(e) => { stop(e); if (e.button === 0) { press(i, true); pressKey(i); } }} onPointerUp={() => press(i, false)} onPointerLeave={() => press(i, false)} onPointerCancel={() => press(i, false)}
          onClick={(e) => { if (e.detail === 0) pressKey(i); }} />;
      })}
      {FUNCTIONS.map(({ name, x, y, act, on, help }, n) => (
        <Hit key={name} device="po33" box={[X(x), Y(y), 16, ...PAD]} faces={UP} className="hit" aria-label={help} aria-pressed={on(s)}
          onPointerDown={(e) => {
            stop(e);
            if (e.button !== 0) return;
            press(16 + n, true);
            if (name === 'write') { writeKey.press(); e.currentTarget.setPointerCapture(e.pointerId); } else act();
          }}
          onPointerUp={() => { press(16 + n, false); if (name === 'write') writeKey.release(); }}
          onPointerLeave={() => press(16 + n, false)}
          onPointerCancel={() => { press(16 + n, false); if (name === 'write') writeKey.cancel(); }}
          onClick={(e) => { if (e.detail === 0) act(); }} />
      ))}
      <Knob x={171} dial={a} /><Knob x={214} dial={b} />
      <Hit device="po33" box={[X(8.5), Y(148.5), 12, 4.4, 7.4, 2]} faces={UP} className="hit" aria-pressed={s.tabBroken} aria-label={s.tabBroken ? 'lock tab broken off: solder it back to unlock' : 'break the lock tab: freezes patterns and sounds'} onPointerDown={stop} onClick={toggleTab} />
      <Hit device="po33" box={[21, Y(95), 8, 15, 8.6, 6]} faces={DOWN} className="hit" aria-pressed={s.headphones} aria-label="headphone output" onPointerDown={stop} onClick={() => { plugHeadphones(!get().headphones); plug(); }} />
      <Hit device="po33" box={[-21, Y(95), 8, 15, 8.6, 6]} faces={DOWN} className="hit" aria-pressed={s.lineIn} aria-label="line input: record the sampler itself" onPointerDown={stop} onClick={() => { plugLineIn(!get().lineIn); plug(); }} />
      <Hit device="po33" box={[-4, Y(161.5), 5.4, 46, 21, 10]} faces={DOWN} className="hit" aria-pressed={s.power} aria-label={s.power ? 'take the batteries out' : 'put the batteries in'} onPointerDown={stop} onClick={toggleCells} />
      <Hit device="po33" box={[26.5, 20, 6, 8, 24, 10]} faces={DOWN} className="hit" aria-pressed={s.stand} aria-label="wire stand" onPointerDown={stop} onClick={toggleStand} />
    </>
  );
}

/** Help that is not printed on the real one, on a card of its own. */
const HELP: Partial<Record<GadgetId, string[]>> = {
  po33: ['Click a function key to hold it, click again to let go.', 'Pattern + keys: chain patterns.', 'FX + keys: 16 effects.', 'Write, play, turn a knob: lock it to the steps.'],
  camcorder: ['Swing the screen out to switch it on.', 'START/STOP records up to 6 seconds, the play key shows the clips.', 'Its other keys and jacks are behind the screen.', 'Beside the sampler, the beat cuts your clips. Beside Flipper, it films a light that the eye cannot see. Beside the PSP, its memory card can be pulled out and pushed in there.'],
  cybershot: ['Slide the cover down, then turn it over to see its screen.', 'Point it by turning it.', 'Swipe through the album.', 'Beside the sampler, a photo becomes a sound. Beside Flipper, the dolphin moves into your photos. Beside the PSP, its Memory Stick turns them into car paint and billboards.'],
  flipper: ['Your arrow keys, Enter and Backspace press its buttons too. Hold Shift to turn it instead.', 'Feed and pet the dolphin, or it gets bored.', 'Everything that it catches is pretend, and plays on the buzzer.', 'Beside the sampler, it learns your beat. Beside the PSP, its tunes open parts of the racing game. Beside the cameras, it hides messages in the light and lives in photos.'],
  '3ds': ['Draw on the lower screen under sketch tune: every line is a melody. The stylus in the rear edge draws finer.', 'The 3D slider on the right edge of the lid sets the depth. Turn the device to look around in it.', 'Your arrow keys, Enter (A) and Backspace (B) press its buttons too. Hold Shift to turn it instead. SELECT shows help.', 'Closing the lid puts it to sleep. Beside each of the others it opens something new.'],
  psp: ['Your arrow keys, Enter (cross) and Backspace (circle) press its buttons too. Hold Shift to turn it instead.', 'Night road is under game: hold left and right to steer, cross for speed, R for nitro.', 'The disc, battery and memory stick come out.', 'Beside the sampler, your chain of patterns becomes a song on the disc. Beside a camera, push its memory card in: left and right scrub a clip, up and down slow it.'],
  switch: ['Your arrow keys, Enter (A) and Backspace (B) press its buttons too. Hold Shift to turn it instead. Minus shows help.', 'Kite hill: hold A in the air to open the kite. Tilt the Switch, and the wind blows.', 'Drag a stick to tilt it, click it to press it in.', 'Beside each of the others it plays something new. Beside the Cyber-shot, the first photo becomes a hero, the next one an item.'],
};
const title = (id: GadgetId) => MODELS.find((m) => m.id === id)!.name, list = (all: string[]) => all.join(', ').replace(/, ([^,]*)$/, ' and $1');
function Card({ id }: { id: GadgetId }) {
  useDesk((s) => s.pairs);
  // Every device in these pairs has one screen for them, except the sampler, which only gives the beat.
  const pairs = running(id), screens = [...new Set([id, ...pairs.flatMap(({ of }) => of)])].filter((d) => d !== 'po33');
  const [open] = useState(cam.w > 900 && id === 'po33');
  return (
    <details className={id === 'po33' ? 'card beside' : 'card'} open={open} onPointerDown={(e) => e.stopPropagation()}>
      <summary>how to play</summary>
      {pairs.length > 0 && <p>{pairs.length > 1 ? `${pairs.length} things run at once: ` : 'Running now: '}{list(pairs.map(({ name, of }) => `${name} with the ${title(of[0] === id ? of[1] : of[0])}`))}.</p>}
      {pairs.length > 1 && <p>{screens.map((d) => `The ${title(d)} shows ${shown(d)}`).join('. ')}.</p>}
      {HELP[id]!.map((line) => <p key={line}>{line}</p>)}
    </details>
  );
}

// ---- the cameras, Flipper, the PSP and the 3DS ----

/** Every key, slide, cover, jack and touch key of a device, from the list in its own file. A drag that starts on one still turns the device. */
function DeviceControls({ device, controls }: { device: GadgetId; controls: Control[] }) {
  const s = useDesk((state) => state);
  return <>{controls.filter((c) => !c.when || c.when(s)).map((c) => (c.pen ? <Paper key={c.id} device={device} control={c} /> : c.stick ? <Stick key={c.id} device={device} control={c} /> : c.slide ? <Slide key={c.id} device={device} control={c} value={c.value!(s)} /> : <DeviceKey key={c.id} device={device} control={c} name={typeof c.name === 'string' ? c.name : c.name(s)} on={c.on?.(s)} />))}</>;
}
function DeviceKey({ device, control: { id, box, faces, part, press: act, swipe, held }, name, on }: { device: GadgetId; control: Control; name: string; on?: boolean }) {
  const key = `${device}.${id}`, from = useRef<number | null>(null);
  const push = (down: boolean) => { if (down === pressed.has(key)) return; if (down) pressed.add(key); else pressed.delete(key); held?.(down); rig.dirty = true; };
  useEffect(() => () => { pressed.delete(key); held?.(false); }, [key]);
  return <Hit device={device} part={part} box={box} faces={faces} className="hit" data-control={id} aria-label={name} aria-pressed={on}
    onPointerDown={(e) => { if (e.button) return; push(true); if (held) e.stopPropagation(); if (swipe) { e.stopPropagation(); e.currentTarget.setPointerCapture(e.pointerId); from.current = e.clientX; } }}
    onPointerUp={(e) => {
      push(false);
      const by = from.current === null ? 0 : e.clientX - from.current;
      from.current = Math.abs(by) > 24 ? NaN : null;
      if (swipe && Math.abs(by) > 24) swipe(by < 0 ? 1 : -1);
    }}
    onPointerLeave={() => push(false)} onPointerCancel={() => push(false)} onBlur={() => push(false)}
    onKeyUp={() => push(false)}
    onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') push(true); if (swipe && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) { e.preventDefault(); swipe(e.key === 'ArrowLeft' ? -1 : 1); } }}
    onClick={() => { const swiped = Number.isNaN(from.current); from.current = null; if (!swiped) act!(); }} />;
}
/** A screen that is drawn on. The scene says which spot lies under the finger, however the device is turned. */
function Paper({ device, control: { id, name, box, faces, pen } }: { device: GadgetId; control: Control }) {
  const draw = (e: PointerEvent, how: 'down' | 'move' | 'up') => { const at = rig.touch(e.clientX, e.clientY, pen!.part); if (at) pen!.at(...at, how); else if (how === 'up') pen!.at(0, 0, how); };
  return <Hit device={device} box={box} faces={faces} className="hit paper" data-control={id} aria-label={`${name as string}. Arrow keys move the pen, Enter puts it down or lifts it.`}
    onPointerDown={(e) => { if (e.button) return; e.stopPropagation(); e.currentTarget.setPointerCapture(e.pointerId); draw(e, 'down'); }}
    onPointerMove={(e) => { if (e.currentTarget.hasPointerCapture(e.pointerId)) draw(e, 'move'); }}
    onPointerUp={(e) => draw(e, 'up')} onPointerCancel={(e) => draw(e, 'up')}
    onKeyDown={(e) => {
      const by = { ArrowLeft: [-8, 0], ArrowRight: [8, 0], ArrowUp: [0, -8], ArrowDown: [0, 8] }[e.key];
      if (by) pen!.step(by[0], by[1]); else if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) pen!.tap(); else return;
      e.preventDefault();
    }} />;
}
function Slide({ device, control: { id, name, box, faces, part, slide, spring }, value }: { device: GadgetId; control: Control; value: number }) {
  const from = useRef<{ x: number; y: number; value: number } | null>(null);
  const to = (v: number) => { const next = Math.round(Math.min(1, Math.max(0, v)) * 20) / 20; if (next !== value) slide!(next); };
  const back = () => { from.current = null; if (spring !== undefined && value !== spring) slide!(spring); };
  return <div ref={useHit(device, box, faces, part) as React.RefObject<HTMLDivElement>} className="hit" role="slider" tabIndex={0} data-control={id} aria-label={name as string} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(value * 100)}
    onPointerDown={(e) => { e.stopPropagation(); e.currentTarget.setPointerCapture(e.pointerId); from.current = { x: e.clientX, y: e.clientY, value }; }}
    onPointerMove={(e) => { if (from.current) to(from.current.value + (e.clientX - from.current.x + from.current.y - e.clientY) / 110); }}
    onPointerUp={back} onPointerCancel={back} onKeyUp={back} onBlur={back}
    onWheel={(e) => spring === undefined && to(value - Math.sign(e.deltaY) * 0.1)}
    onKeyDown={(e) => { const by = { ArrowUp: 0.1, ArrowRight: 0.1, ArrowDown: -0.1, ArrowLeft: -0.1, Home: -1, End: 1 }[e.key]; if (by) { e.preventDefault(); to(value + (spring === undefined ? by : by * 4)); } }} />;
}
/** A stick: a drag tilts it, a click or Enter presses it in, and the arrow keys tilt it for as long as they are down. */
function Stick({ device, control: { id, name, box, faces, stick, press: act } }: { device: GadgetId; control: Control }) {
  const from = useRef<{ x: number; y: number; moved: boolean } | null>(null), dragged = useRef(false), keys = useRef(new Set<string>()), key = `${device}.${id}`;
  const sink = (is: boolean) => { if (is) pressed.add(key); else pressed.delete(key); rig.dirty = true; };
  const back = () => { sink(false); if (from.current?.moved || keys.current.size) stick!(0, 0); keys.current.clear(); };
  const typed = () => { const k = keys.current, on = (a: string) => (k.has(a) ? 1 : 0); stick!(on('ArrowRight') - on('ArrowLeft'), on('ArrowUp') - on('ArrowDown')); };
  useEffect(() => back, []);
  return <Hit device={device} box={box} faces={faces} className="hit" data-control={id} aria-label={name as string}
    onPointerDown={(e) => { if (e.button) return; e.stopPropagation(); e.currentTarget.setPointerCapture(e.pointerId); from.current = { x: e.clientX, y: e.clientY, moved: false }; dragged.current = false; sink(true); }}
    onPointerMove={(e) => {
      const f = from.current; if (!f) return;
      const x = (e.clientX - f.x) / 30, y = (f.y - e.clientY) / 30, far = Math.max(1, Math.hypot(x, y));
      if (!f.moved && Math.hypot(x, y) < 0.2) return;
      f.moved = true; sink(false); stick!(x / far, y / far);
    }}
    onPointerUp={() => { dragged.current = !!from.current?.moved; back(); from.current = null; }} onPointerCancel={() => { back(); from.current = null; }}
    onClick={() => { if (!dragged.current) act!(); dragged.current = false; }}
    onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') sink(true); if (!e.key.startsWith('Arrow')) return; e.preventDefault(); if (!keys.current.has(e.key)) { keys.current.add(e.key); typed(); } }}
    onKeyUp={(e) => { sink(false); if (keys.current.delete(e.key)) typed(); }} onBlur={back} />;
}
function CamcorderBar() {
  const lid = useDesk((s) => s.lid), turned = useDesk((s) => s.lidTurn);
  return (
    <div className="viewbar extra" role="group" aria-label="screen" onPointerDown={(e) => e.stopPropagation()}>
      <button type="button" aria-pressed={lid > 0} onClick={() => camcorder.swing()}>{lid ? 'close screen' : 'open screen'}</button>
      {lid > 0 && <button type="button" onClick={() => { set({ lidTurn: turned === 180 ? -90 : turned + 90 }); deviceSound(ratchet, 0.5, 1.2); }}>turn screen</button>}
    </div>
  );
}

// ---- covers, doors and lids ----

const OPENS: Partial<Record<GadgetId, [string, View]>> = { cybershot: ['cover', 'front'], psp: ['disc door', 'back'], '3ds': ['lid', 'front'] };
/** Opening also turns the device so that you see what was behind it. */
function OpenBar({ id }: { id: GadgetId }) {
  const open = useDesk((s) => !!s.open[id]), [what, view] = OPENS[id]!;
  return (
    <div className="viewbar extra" role="group" aria-label={what} onPointerDown={(e) => e.stopPropagation()}>
      <button type="button" aria-pressed={open} onClick={() => { if (id === 'cybershot') cybershot.slide(!open); else if (id === 'psp') door(!open); else lid(!open); if (!open) set({ view, look: null }); }}>{open ? 'close' : 'open'} {what}</button>
    </div>
  );
}

// ---- the cameras' memory cards ----

/** A card on the desk. A drag carries it, a click or Enter sends it into the PSP or home again, and the arrow keys move it. */
function MemoryCard({ id }: { id: CardId }) {
  const place = useDesk((s) => s.cards[id].in), from = useRef<{ x: number; y: number; cx: number; cy: number; moved: boolean } | null>(null), dragged = useRef(false);
  const { name, of, size: [w, l, thick] } = CARDS[id], camera = MODELS.find((m) => m.id === of)!.name;
  const move = (e: PointerEvent) => { const f = from.current!; return [f.cx + (e.clientX - f.x) / cam.k, f.cy + (e.clientY - f.y) / cam.k] as [number, number]; };
  return <Hit device={id} box={[0, 0, thick / 2, w, l, thick]} className="hit" data-card={id} aria-describedby="card-help"
    aria-label={place === 'psp' ? `${name}, in the PSP: put it back into the ${camera}` : `${name}, ${place === 'home' ? `in the ${camera}` : 'on the desk'}: push it into the PSP`}
    onPointerDown={(e) => { if (e.button) return; e.stopPropagation(); e.currentTarget.setPointerCapture(e.pointerId); const { x, y } = spot(id); from.current = { x: e.clientX, y: e.clientY, cx: x, cy: y, moved: false }; dragged.current = false; }}
    onPointerMove={(e) => {
      const f = from.current;
      if (!f || (!f.moved && Math.hypot(e.clientX - f.x, e.clientY - f.y) < 7)) return;
      if (!f.moved) { f.moved = dragged.current = true; set({ carried: id }); }
      const { cards } = get();
      set({ cards: { ...cards, [id]: { in: 'desk', at: move(e) } } });
    }}
    onPointerUp={(e) => { if (from.current?.moved) letGo(id, ...move(e)); from.current = null; }}
    onPointerCancel={(e) => { if (from.current?.moved) letGo(id, ...move(e)); from.current = null; }}
    onClick={() => { if (!dragged.current) swap(id); dragged.current = false; }}
    onKeyDown={(e) => {
      const by = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
      if (!by) return;
      e.preventDefault();
      const far = e.shiftKey ? 60 : 15;
      stepCard(id, by[0] * far, by[1] * far);
    }} />;
}

// ---- the desk ----

const flick = () => { const lamp = !get().lamp; set({ lamp }); lampClick(lamp); };
const centreOn = (x: number, y: number) => panTo(-x * cam.k, -y * cam.k);

/** The held device's HTML side: its name, the arrow keys that tilt it, and its controls. */
function InHand({ id }: { id: GadgetId }) {
  const model = MODELS.find((m) => m.id === id)!;
  const box = useRef<HTMLDivElement>(null);
  const device = DEVICES[id], holding = useRef(new Set<string>());
  /** The computer's keys press the device's own, for as long as they are down. */
  const stand = (e: React.KeyboardEvent, down: boolean) => {
    const name = !e.shiftKey && device?.KEYS?.[e.key], control = name && device?.CONTROLS.find((c) => c.id === name);
    if (!control || (down && e.target !== box.current)) return false;
    e.preventDefault();
    if (down === holding.current.has(name)) return true;
    if (down) { holding.current.add(name); pressed.add(`${id}.${name}`); control.held?.(true); control.press!(); } else { holding.current.delete(name); pressed.delete(`${id}.${name}`); control.held?.(false); }
    rig.dirty = true;
    return true;
  };
  useEffect(() => {
    box.current!.focus({ preventScroll: true });
    // Focus goes back to its place on the desk, as soon as that can be pressed again.
    return () => {
      const stop = onFrame(() => {
        const el = document.querySelector<HTMLElement>(`[data-place="${id}"]`);
        if (el && !get().held && el.style.display === 'none') return;
        stop();
        if (!get().held && document.activeElement === document.body) el?.focus({ preventScroll: true });
      });
    };
  }, [id]);
  return (
    <div ref={box} role="group" aria-label={model.name} tabIndex={-1} data-device={id} className="in-hand"
      onKeyUp={(e) => void stand(e, false)}
      onKeyDown={(e) => {
        if (e.target !== box.current || stand(e, true)) return;
        const by = { ArrowLeft: [0, -12], ArrowRight: [0, 12], ArrowUp: [12, 0], ArrowDown: [-12, 0] }[e.key];
        if (!by) return;
        e.preventDefault();
        tilt(by[1], by[0]);
      }}>{id === 'po33' ? <Po33Controls /> : device && <DeviceControls device={id} controls={device.CONTROLS} />}</div>
  );
}
const tilt = (yaw: number, pitch: number) => { pose.pitch = Math.max(-90, Math.min(90, pose.pitch + pitch)); pose.yaw += yaw; rig.dirty = true; };

const webgl = () => { try { return !!document.createElement('canvas').getContext('webgl2'); } catch { return false; } };

function Loading() {
  const progress = useProgress((p) => p.progress);
  const [ready, done] = useReducer(() => true, false);
  useEffect(() => { addEventListener('desk-ready', done); return () => removeEventListener('desk-ready', done); }, []);
  return <p className={`loading ${ready ? 'gone' : ''}`} role="status">{ready ? '' : `loading ${Math.round(progress)}%`}</p>;
}

/** Once in a visit, when the desk has been left alone for a while, one device leans towards one that it can work with. */
let hinted = false;
const QUIET = 6000;
function useHint() {
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const seen = (id: GadgetId) => { const [l, t, r, b] = covers(id), at = (v: number, size: number, off: number) => size / 2 + off + v * cam.k; return at(l, cam.w, cam.x) > 0 && at(r, cam.w, cam.x) < cam.w && at(t, cam.h, cam.y) > 0 && at(b, cam.h, cam.y) < cam.h; };
    const lean = () => {
      const s = get();
      if (hinted || reduced.matches) return;
      if (!rig.ready || s.held || s.dragging || s.pairs.length || document.hidden) { wait(); return; }
      // The nearest two, of which at least the one that moves is in view.
      const way = PAIRS.flatMap(({ of: [a, b] }) => [[a, b], [b, a]] as [GadgetId, GadgetId][]).filter(([a]) => seen(a))
        .map(([a, b]) => { const p = s.at[a], q = s.at[b]; return { a, b, far: Math.hypot(q[0] - p[0], q[1] - p[1]) + (seen(b) ? 0 : 2000), dx: q[0] - p[0], dy: q[1] - p[1] }; }).sort((m, n) => m.far - n.far)[0];
      if (!way) { wait(); return; }
      hinted = true;
      const length = Math.hypot(way.dx, way.dy), mm = Math.min(14, Math.max(4, gap(way.a, way.b) - 4));
      rig.hint = { id: way.a, x: (way.dx / length) * mm, z: (way.dy / length) * mm, from: performance.now() };
    };
    const wait = () => { clearTimeout(timer); if (!hinted) timer = setTimeout(lean, QUIET); };
    wait();
    const signs = ['pointerdown', 'pointermove', 'keydown', 'wheel', 'desk-ready'];
    signs.forEach((sign) => addEventListener(sign, wait));
    return () => { clearTimeout(timer); signs.forEach((sign) => removeEventListener(sign, wait)); };
  }, []);
}

/** The name of a pair, for a moment, between the two devices that just started it. */
function PairName({ of: [a, b], name }: Pair) {
  const [gone, leave] = useReducer(() => true, false);
  const [at] = useState(() => {
    const { [a]: p, [b]: q } = get().at, on = (from: number, size: number) => Math.min(size - 90, Math.max(90, from));
    return { left: on(cam.w / 2 + cam.x + ((p[0] + q[0]) / 2) * cam.k, cam.w), top: on(cam.h / 2 + cam.y + ((p[1] + q[1]) / 2) * cam.k, cam.h) };
  });
  useEffect(() => { const id = setTimeout(leave, 2600); return () => clearTimeout(id); }, []);
  return <p className={`pair-name ${gone ? 'gone' : ''}`} style={at} aria-hidden="true">{name}</p>;
}

export default function RealDesk() {
  const held = useDesk((s) => s.held);
  const lamp = useDesk((s) => s.lamp);
  const pairs = useDesk((s) => s.pairs);
  const dragging = useDesk((s) => s.dragging);
  const carried = useDesk((s) => s.carried);
  const [keyed, setKeyed] = useState<GadgetId | null>(null);   // moved with the arrow keys
  const moving = dragging ?? keyed;
  useDesk((s) => s.open); useDesk((s) => s.lid);   // both change how big a device is
  const root = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x: number; y: number; moved: boolean; vx: number; vy: number; t: number; id?: GadgetId } | null>(null);
  const glide = useRef({ x: 0, y: 0 });
  const [works] = useState(webgl);
  const model = MODELS.find((m) => m.id === held);
  useHint();

  useEffect(() => {
    const fit = () => {
      const first = !cam.w, x = -cam.x / cam.k, y = -cam.y / cam.k;
      fitScreen();
      if (first) centreOn(cam.w > 700 ? WORLD.w / 2 : get().at.po33[0], cam.w > 700 ? WORLD.h / 2 : get().at.po33[1]); else centreOn(x, y);
    };
    fit();
    addEventListener('resize', fit);
    // The sound buttons stay in their corner while the desk moves below them.
    const panel = root.current!.querySelector('.panel')!, free = () => {
      const { left, bottom } = panel.getBoundingClientRect(), pan = Math.max(0, (WORLD.w * cam.k - cam.w) / 2);
      if (cam.k) keepFree([(left - cam.w / 2 - pan) / cam.k + WORLD.w / 2, -4000, 9000, (bottom + 6 - cam.h / 2) / cam.k + WORLD.h / 2]);
    };
    const watch = new ResizeObserver(free);
    watch.observe(panel); watch.observe(root.current!);
    const stop = onFrame(() => {
      // A device that is held against the edge of the screen takes the view along.
      const d = drag.current;
      if (d?.id && d.moved) {
        const edge = (at: number, size: number) => (at < 44 ? 7 : at > size - 44 ? -7 : 0), { x, y } = cam;
        panTo(x + edge(d.x, cam.w), y + edge(d.y, cam.h));
        if (x !== cam.x || y !== cam.y) { const [ax, ay] = get().at[d.id]; move(d.id, ax + (x - cam.x) / cam.k, ay + (y - cam.y) / cam.k); }
      }
      if (drag.current || get().held || Math.hypot(glide.current.x, glide.current.y) < 0.2) return;
      glide.current.x *= 0.93; glide.current.y *= 0.93;
      panTo(cam.x + glide.current.x, cam.y + glide.current.y);
    });
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') putBack(); };
    addEventListener('keydown', onKey);
    addEventListener('pointerup', unlock);
    const apart = watchPairs();
    return () => { stop(); apart(); watch.disconnect(); removeEventListener('resize', fit); removeEventListener('keydown', onKey); removeEventListener('pointerup', unlock); };
  }, []);

  if (!works) return <main className="desk"><p className="loading">This desk needs WebGL, and this browser has it turned off or does not have it.</p></main>;

  const onPointerMove = (e: PointerEvent) => {
    if (e.pointerType === 'mouse') Object.assign(pointer, { x: (e.clientX / cam.w) * 2 - 1, y: (e.clientY / cam.h) * 2 - 1 });
    const d = drag.current;
    if (!d) return;
    const dx = e.clientX - d.x, dy = e.clientY - d.y;
    if (!d.moved && Math.hypot(dx, dy) < 7) return;
    if (!d.moved) root.current!.setPointerCapture(e.pointerId); // from here on it is a drag, so nothing below gets the click
    drag.current = { x: e.clientX, y: e.clientY, moved: true, vx: dx, vy: dy, t: e.timeStamp, id: d.id };
    const s = get();
    if (!s.held && d.id) { if (!d.moved) set({ dragging: d.id }); const [ax, ay] = s.at[d.id]; move(d.id, ax + dx / cam.k, ay + dy / cam.k); return; }
    if (!s.held) { panTo(cam.x + dx, cam.y + dy); return; }
    if (s.zoom > 1) {
      const [w, h] = model!.size(s), most = Math.max(w, h) * (s.zoom - 1) / s.zoom / 2;
      const mm = Math.min((cam.w - 24) / w, (cam.h - 150) / h, 7) * s.zoom, at = s.look ?? { x: 0, y: 0 };
      set({ look: { x: Math.max(-most, Math.min(most, at.x + dx / mm)), y: Math.max(-most, Math.min(most, at.y + dy / mm)) } });
      return;
    }
    // Seen through the extra turn, a sideways drag still turns it sideways.
    const c = Math.cos((pose.roll * Math.PI) / 180), n = Math.sin((pose.roll * Math.PI) / 180);
    tilt((dx * c + dy * n) * 0.45, -(dy * c - dx * n) * 0.45);
  };
  const onPointerUp = (e: PointerEvent) => {
    const d = drag.current;
    drag.current = null;
    if (d?.id && d.moved) { drop(d.id); knock(0.4); if (d.id === 'flipper') jolt(); return; }
    if (d?.moved && !get().held && e.timeStamp - d.t < 60 && !reduced.matches) glide.current = { x: d.vx, y: d.vy };
    if (d && !d.moved && get().held && !(e.target as HTMLElement).closest('button') && !rig.onDevice(e.clientX, e.clientY)) putBack();
  };

  return (
    <main ref={root} className={`desk real ${lamp ? '' : 'dark'}`}
      onPointerDown={(e) => { if (e.button === 0) { drag.current = { x: e.clientX, y: e.clientY, moved: false, vx: 0, vy: 0, t: 0, id: get().held ? undefined : (e.target as HTMLElement).closest<HTMLElement>('.pick')?.dataset.place as GadgetId | undefined }; glide.current = { x: 0, y: 0 }; } }}
      onPointerMove={onPointerMove} onPointerUp={onPointerUp} onPointerCancel={() => { const d = drag.current; drag.current = null; if (d?.id && d.moved) drop(d.id); }}
      onFocus={(e) => {
        const place = MODELS.find((m) => m.id === (e.target as HTMLElement).dataset.place);
        if (place && cam.w < WORLD.w * cam.k - 1 && e.target.matches(':focus-visible')) centreOn(...get().at[place.id]);
        if (place) rig.detail(place.id);
      }}>
      <h1 className="sr">desk of gadgets that play together</h1>
      <Canvas className="stage" frameloop="never" shadows dpr={[1, 2]} gl={{ antialias: true, toneMapping: THREE.NeutralToneMapping, powerPreference: 'high-performance' }} aria-hidden="true">
        <Suspense fallback={null}><Stage /></Suspense>
      </Canvas>
      <svg id="lcd-source" viewBox="0 0 204 83" width="204" height="83" aria-hidden="true"><g transform="translate(1 1.500)"><LcdArt /></g></svg>
      <div className="hits">
        {MODELS.map(({ id, name, middle: [x, y, z], size, shift }) => {
          const [dx, dy] = shift?.(get()) ?? [0, 0];
          const pair = PAIRS.find(({ of }) => id !== moving && of.includes(id) && of.includes(moving!));
          return <Hit key={id} data-pair={pair?.name ?? (carried && id === 'psp' ? 'push it in' : carried && id === CARDS[carried].of ? 'put it back' : undefined)} onBlur={() => setKeyed(null)} device={id} box={[x + dx, y + dy, z, ...size(get())]} className="hit pick" aria-label={`pick up the ${name}`} data-place={id} aria-describedby="move-help" onPointerEnter={(e) => { if (e.pointerType === 'mouse') rig.detail(id); }}
            onKeyDown={(e) => {
              const by = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
              if (!by) return;
              e.preventDefault();
              setKeyed(id);
              const far = e.shiftKey ? 60 : 15;
              nudge(id, by[0] * far, by[1] * far);
              if (cam.w < WORLD.w * cam.k - 1) centreOn(...get().at[id]);
            }}
            onClick={() => set({ held: id, view: 'front', zoom: 1, look: null })} />;
        })}
        {(Object.keys(CARDS) as CardId[]).filter(isLoose).map((id) => <MemoryCard key={id} id={id} />)}
        <Hit device="lamp" box={[0, -7.9, 8, 18, 24, 4]} className="hit" role="switch" aria-checked={lamp} aria-label="desk lamp" onClick={flick} />
        <Hit device="lamp" box={[74.7, -7.3, 72, 58, 58, 30]} className="hit pass" tabIndex={-1} aria-hidden="true" onClick={flick} />
        {held && model && <InHand key={held} id={held} />}
      </div>
      <p id="move-help" className="sr">Drag it, or use the arrow keys, to move it. Side by side, every two of the seven work together.</p>
      <p id="card-help" className="sr">Drag it, or use the arrow keys, to move it. It is safe: moving the camera away or pressing stop all brings it home.</p>
      <p className="sr" role="status">{PAIRS.filter((p) => pairs.includes(p.name)).map((p) => p.does).join(' ')}</p>
      {PAIRS.filter((p) => pairs.includes(p.name)).map((p) => <PairName key={p.name} {...p} />)}
      <Panel />
      {held && HELP[held] && <Card key={`help-${held}`} id={held} />}
      {held === 'camcorder' && <CamcorderBar />}
      {held && OPENS[held] && <OpenBar key={held} id={held} />}
      {model && <ViewBar views={model.views} />}
      <Loading />
    </main>
  );
}
