import { Suspense, useEffect, useReducer, useRef, useState, type ButtonHTMLAttributes, type PointerEvent } from 'react';
import { Canvas } from '@react-three/fiber';
import { useProgress } from '@react-three/drei';
import * as THREE from 'three';
import '../desk.css';
import './real.css';
import { lampClick, plug, plugHeadphones, plugLineIn, unlock } from '../audio';
import { LcdArt } from '../lcd';
import { useDesk } from '../parts';
import { dials, FUNCTIONS, KEYS, meaning, pressKey, toggleCells, toggleStand, toggleTab, usePads, writeKey, type Dial } from '../po33';
import { get, set, type GadgetId, type View } from '../store';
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
function Card() {
  const [open] = useState(cam.w > 900);
  return (
    <details className="card" open={open} onPointerDown={(e) => e.stopPropagation()}>
      <summary>how to play</summary>
      <p>Click a function key to hold it, click again to let go.</p>
      <p>Pattern + keys: chain patterns.</p>
      <p>FX + keys: 16 effects.</p>
      <p>Write, play, turn a knob: lock it to the steps.</p>
    </details>
  );
}

// ---- camcorder ----

/** Opening also turns the camera so that the picture faces you. */
const swing = () => { const lid = get().lid ? 0 : 1; set(lid ? { lid, lidTurn: 0, view: 'front', look: null } : { lid }); };
/** A press on the lid opens or closes it, a drag that starts on it still turns the camera. */
function CamcorderControls() {
  const lid = useDesk((s) => s.lid);
  return <Hit device="camcorder" part="turn" box={[-27, 43.5, 30.7, 9, 87, 53]} className="hit pass" aria-pressed={lid > 0} aria-label={lid ? 'close the screen' : 'swing the screen out'} onClick={swing} />;
}
function CamcorderBar() {
  const lid = useDesk((s) => s.lid), turned = useDesk((s) => s.lidTurn);
  return (
    <div className="viewbar extra" role="group" aria-label="screen" onPointerDown={(e) => e.stopPropagation()}>
      <button type="button" aria-pressed={lid > 0} onClick={swing}>{lid ? 'close screen' : 'open screen'}</button>
      {lid > 0 && <button type="button" onClick={() => set({ lidTurn: turned === 180 ? -90 : turned + 90 })}>turn screen</button>}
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
      <button type="button" aria-pressed={open} onClick={() => set({ open: { ...get().open, [id]: !open }, ...(!open && { view, look: null }) })}>{open ? 'close' : 'open'} {what}</button>
    </div>
  );
}

// ---- the desk ----

const CONTROLS: Partial<Record<GadgetId, () => JSX.Element>> = { po33: Po33Controls, camcorder: CamcorderControls };
const flick = () => { const lamp = !get().lamp; set({ lamp }); lampClick(lamp); };
const centreOn = (x: number, y: number) => panTo(-x * cam.k, -y * cam.k);

/** The held device's HTML side: its name, the arrow keys that tilt it, and its controls. */
function InHand({ id }: { id: GadgetId }) {
  const model = MODELS.find((m) => m.id === id)!;
  const box = useRef<HTMLDivElement>(null);
  const Controls = CONTROLS[id];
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
      onKeyDown={(e) => {
        if (e.target !== box.current) return;
        const by = { ArrowLeft: [0, -12], ArrowRight: [0, 12], ArrowUp: [12, 0], ArrowDown: [-12, 0] }[e.key];
        if (!by) return;
        e.preventDefault();
        tilt(by[1], by[0]);
      }}>{Controls && <Controls />}</div>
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

export default function RealDesk() {
  const held = useDesk((s) => s.held);
  const lamp = useDesk((s) => s.lamp);
  const root = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x: number; y: number; moved: boolean; vx: number; vy: number; t: number } | null>(null);
  const glide = useRef({ x: 0, y: 0 });
  const [works] = useState(webgl);
  const model = MODELS.find((m) => m.id === held);

  useEffect(() => {
    const fit = () => {
      const first = !cam.w, x = -cam.x / cam.k, y = -cam.y / cam.k;
      fitScreen();
      if (first) centreOn(cam.w > 700 ? WORLD.w / 2 : MODELS[0].x, cam.w > 700 ? WORLD.h / 2 : MODELS[0].y); else centreOn(x, y);
    };
    fit();
    addEventListener('resize', fit);
    const stop = onFrame(() => {
      if (drag.current || get().held || Math.hypot(glide.current.x, glide.current.y) < 0.2) return;
      glide.current.x *= 0.93; glide.current.y *= 0.93;
      panTo(cam.x + glide.current.x, cam.y + glide.current.y);
    });
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') putBack(); };
    addEventListener('keydown', onKey);
    addEventListener('pointerup', unlock);
    return () => { stop(); removeEventListener('resize', fit); removeEventListener('keydown', onKey); removeEventListener('pointerup', unlock); };
  }, []);

  if (!works) return <main className="desk"><p className="loading">This desk needs WebGL, and this browser has it turned off or does not have it.</p></main>;

  const onPointerMove = (e: PointerEvent) => {
    if (e.pointerType === 'mouse') Object.assign(pointer, { x: (e.clientX / cam.w) * 2 - 1, y: (e.clientY / cam.h) * 2 - 1 });
    const d = drag.current;
    if (!d) return;
    const dx = e.clientX - d.x, dy = e.clientY - d.y;
    if (!d.moved && Math.hypot(dx, dy) < 7) return;
    if (!d.moved) root.current!.setPointerCapture(e.pointerId); // from here on it is a drag, so nothing below gets the click
    drag.current = { x: e.clientX, y: e.clientY, moved: true, vx: dx, vy: dy, t: e.timeStamp };
    const s = get();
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
    if (d?.moved && !get().held && e.timeStamp - d.t < 60 && !reduced.matches) glide.current = { x: d.vx, y: d.vy };
    if (d && !d.moved && get().held && !(e.target as HTMLElement).closest('button') && !rig.onDevice(e.clientX, e.clientY)) putBack();
  };

  return (
    <main ref={root} className={`desk real ${lamp ? '' : 'dark'}`}
      onPointerDown={(e) => { if (e.button === 0) { drag.current = { x: e.clientX, y: e.clientY, moved: false, vx: 0, vy: 0, t: 0 }; glide.current = { x: 0, y: 0 }; } }}
      onPointerMove={onPointerMove} onPointerUp={onPointerUp} onPointerCancel={() => { drag.current = null; }}
      onFocus={(e) => {
        const place = MODELS.find((m) => m.id === (e.target as HTMLElement).dataset.place);
        if (place && cam.w < WORLD.w * cam.k - 1 && e.target.matches(':focus-visible')) centreOn(place.x, place.y);
      }}>
      <h1 className="sr">desk of gadgets that play together</h1>
      <Canvas className="stage" frameloop="never" shadows dpr={[1, 2]} gl={{ antialias: true, toneMapping: THREE.NeutralToneMapping, powerPreference: 'high-performance' }} aria-hidden="true">
        <Suspense fallback={null}><Stage /></Suspense>
      </Canvas>
      <svg id="lcd-source" viewBox="0 0 204 83" width="204" height="83" aria-hidden="true"><g transform="translate(1 1.500)"><LcdArt /></g></svg>
      <div className="hits">
        {MODELS.map(({ id, name, middle: [x, y, z], size, shift }) => {
          const [dx, dy] = shift?.(get()) ?? [0, 0];
          return <Hit key={id} device={id} box={[x + dx, y + dy, z, ...size(get())]} className="hit pick" aria-label={`pick up the ${name}`} data-place={id} onClick={() => set({ held: id, view: 'front', zoom: 1, look: null })} />;
        })}
        <Hit device="lamp" box={[0, -7.9, 8, 18, 24, 4]} className="hit" role="switch" aria-checked={lamp} aria-label="desk lamp" onClick={flick} />
        <Hit device="lamp" box={[74.7, -7.3, 72, 58, 58, 30]} className="hit pass" tabIndex={-1} aria-hidden="true" onClick={flick} />
        {held && model && <InHand key={held} id={held} />}
      </div>
      <Panel />
      {held === 'po33' && <Card />}
      {held === 'camcorder' && <CamcorderBar />}
      {held && OPENS[held] && <OpenBar key={held} id={held} />}
      {model && <ViewBar views={model.views} />}
      <Loading />
    </main>
  );
}
