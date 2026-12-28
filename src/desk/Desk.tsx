import { useEffect, useLayoutEffect, useReducer, useRef, type PointerEvent, type ReactNode } from 'react';
import './desk.css';
import { stopEverything, syncBeat, toggleMute, unlock } from './audio';
import { D20, D20Back, D20Front } from './D20';
import { camcorder } from './devices/camcorder';
import { cybershot } from './devices/cybershot';
import { ds3 } from './devices/ds3';
import { flipper } from './devices/flipper';
import { po33 } from './devices/po33';
import { psp } from './devices/psp';
import { switchlite } from './devices/switchlite';
import { Lamp } from './Lamp';
import { Defs, useDesk, vars } from './parts';
import { aim, DESK_SCALE, heldTransform, Solid, SolidShadow, type Device } from './solidbody';
import { get, set, type GadgetId, type View } from './store';
import { cam, reduced, RISE, runFrame, shadowAt, TILT, WORLD } from './view';

/** Centres on the desk, at 3 units per millimetre. */
const DEVICES: { device: Device; x: number; y: number }[] = [
  { device: ds3, x: 745, y: 318 },
  { device: po33, x: 1125, y: 300 },
  { device: camcorder, x: 1600, y: 368 },
  { device: cybershot, x: 262, y: 545 },
  { device: flipper, x: 985, y: 650 },
  { device: switchlite, x: 440, y: 900 },
  { device: psp, x: 1080, y: 925 },
];
const DIE = { x: 1640, y: 850, scale: 0.6 };
const OBSTACLES = DEVICES.map(({ device, x, y }) => ({ x, y, w: device.w * DESK_SCALE, h: device.h * DESK_SCALE }));
const placeOf = (id: GadgetId) => (id === 'd20' ? DIE : DEVICES.find(({ device }) => device.id === id)!);
const PALETTES = ['powder', 'sage', 'lilac'];
// shortcut: the address picks the colours (?palette=lilac) so that all three can be compared; keep one once Artjoms has chosen.
const palette = PALETTES.find((name) => location.search.includes(name)) ?? 'powder';

const LEVEL = { transform: `rotateX(${TILT}deg) rotateY(0deg)` };

const putBack = () => set({ held: null, view: 'front', zoom: 1, look: null });
const inert = (off: boolean) => (off ? { inert: '' } : {}) as object;
const rad = (deg: number) => (deg * Math.PI) / 180;

function CradleShadow() {
  const held = useDesk((s) => s.held === 'd20');
  const { x, y, scale } = DIE;
  const { w, h } = D20;
  const cast = shadowAt(x, y);
  const shade = { left: x - w / 2, top: y - h / 2, width: w, height: h, borderRadius: '50%', background: 'var(--shadow)' };
  return (
    <>
      <i className="shadow contact" style={{ ...shade, filter: 'blur(3px)', transform: `translate3d(${cast.x * 5}px, ${cast.y * 5}px, .4px) scale(${scale})`, opacity: held ? 0 : undefined }} />
      <i className="shadow cast-far" style={{
        ...shade, filter: `blur(${held ? 44 : 9}px)`, opacity: held ? 0.26 : undefined,
        transform: held
          ? `translate3d(${-cam.x / cam.k - x + cast.x * 110}px, ${-cam.y / cam.k - y + cast.y * 110}px, .5px) scale(${scale * 1.35})`
          : `translate3d(${cast.x * 14}px, ${cast.y * 14}px, .5px) scale(${scale})`,
      }} />
    </>
  );
}

/** The die's cradle. Unlike the devices it can be used without picking it up. */
function Cradle() {
  const held = useDesk((s) => s.held === 'd20');
  const flipped = useDesk((s) => s.held === 'd20' && s.view === 'back');
  const { x, y, scale } = DIE;
  const { w, h } = D20;
  const box = useRef<HTMLDivElement>(null);
  const pick = useRef<HTMLButtonElement>(null);
  const wasHeld = useRef(false);
  const cast = shadowAt(x, y);

  useEffect(() => {
    if (held) box.current!.focus({ preventScroll: true });
    else if (wasHeld.current && (document.activeElement === document.body || box.current!.contains(document.activeElement))) pick.current!.focus({ preventScroll: true });
    wasHeld.current = held;
  }, [held]);

  return (
    <div ref={box} className={`gadget ${held ? 'held' : ''}`} role="group" aria-label="electronic d20" tabIndex={-1} data-device="d20"
      onPointerDown={(e) => { if (held) e.stopPropagation(); }}
      style={{
        left: -w / 2, top: -h / 2, width: w, height: h, ...vars({ '--cx': cast.x, '--cy': cast.y }),
        transform: held ? heldTransform(w, h, 1, { x: 0, y: 0 }, 1.2) : `translate3d(${x}px, ${y}px, 1px) rotateX(0deg) scale3d(${scale}, ${scale}, ${scale})`,
      }}>
      <div className="flipper" style={{ transform: `rotateY(${flipped ? 180 : 0}deg)` }}>
        <div className="side" {...inert(flipped)}><D20Front at={DIE} scale={scale} obstacles={OBSTACLES} /></div>
        {held && <div className="side back" {...inert(!flipped)}><D20Back /></div>}
      </div>
      {!held && <button ref={pick} type="button" className="pick round" aria-label="pick up the electronic d20" data-place="d20"
        style={{ transform: 'translateZ(27px)' }} onClick={() => set({ held: 'd20', view: 'front', zoom: 1, look: null })} />}
    </div>
  );
}

/** A scene of its own for one device, moved together with the desk's. */
function Own({ id, children }: { id: GadgetId; children: ReactNode }) {
  const held = useDesk((s) => s.held === id);
  return <div className={`scene own ${held ? 'up' : ''}`} style={LEVEL}><div className="world">{children}</div></div>;
}

const GLYPHS: Record<View, string> = {
  front: 'M5 6H19V18H5Z', back: 'M5 6H19V18H5ZM9 6L5 10M13 6L5 14M17 6L7 16M19 8L9 18M19 12L13 18',
  top: 'M5 9H19V18H5ZM4 5.500H20', bottom: 'M5 6H19V15H5ZM4 18.500H20', left: 'M9 6H19V18H9ZM5.500 5V19', right: 'M5 6H15V18H5ZM18.500 5V19',
};
/** Turns, magnifies and puts back whatever is in hand. */
function ViewBar({ held }: { held: GadgetId }) {
  const view = useDesk((s) => s.view);
  const zoom = useDesk((s) => s.zoom);
  const views = held === 'd20' ? { front: 'front', back: 'guide' } : DEVICES.find(({ device }) => device.id === held)!.device.views;
  return (
    <div className="viewbar" role="group" aria-label="turn it over" onPointerDown={(e) => e.stopPropagation()}>
      {(Object.entries(views) as [View, string][]).map(([side, name]) => (
        <button key={side} type="button" data-view={side} aria-pressed={view === side} aria-label={`${side}: ${name}`}
          onClick={() => { set({ view: side, look: null }); if (view === side) aim(side); }}>
          <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d={GLYPHS[side]} fillRule="evenodd" className={side === 'front' ? 'full' : ''} /></svg><span>{name}</span>
        </button>
      ))}
      {held !== 'd20' && <button type="button" data-zoom={zoom} aria-label={`magnify, now ${zoom} times`} onClick={() => set({ zoom: zoom === 4 ? 1 : zoom * 2, look: null })}>
        <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M10 4a6 6 0 1 0 .010 0M14.500 14.500L20 20M7.500 10H12.500M10 7.500V12.500" /></svg><span>{zoom}x</span>
      </button>}
      <button type="button" data-putback="" aria-label="put it back" onClick={putBack}>
        <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M12 4V15M7 10.500L12 15.500 17 10.500M4 19.500H20" /></svg><span>put back</span>
      </button>
    </div>
  );
}

function Panel() {
  const muted = useDesk((s) => s.muted);
  return (
    <div className="panel" role="group" aria-label="desk sound" onPointerDown={(e) => e.stopPropagation()}>
      <button type="button" role="switch" aria-checked={muted} aria-label="mute" onClick={toggleMute} className={muted ? 'on' : ''}><i /><span>mute</span></button>
      <button type="button" aria-label="stop everything" onClick={stopEverything} className="halt"><i /><span>stop all</span></button>
    </div>
  );
}

export default function Desk() {
  const lamp = useDesk((s) => s.lamp);
  const held = useDesk((s) => s.held);
  const root = useRef<HTMLDivElement>(null);
  const move = (part: '.scene' | '.world', transform: string) => root.current!.querySelectorAll<HTMLElement>(part).forEach((el) => { el.style.transform = transform; });
  const pointer = useRef({ x: 0, y: 0 });
  const drag = useRef<{ x: number; y: number; moved: boolean; vx: number; vy: number; t: number } | null>(null);
  const glide = useRef({ x: 0, y: 0 });
  const [, redraw] = useReducer((n: number) => n + 1, 0);

  const pan = (x: number, y: number) => {
    const roomX = Math.max(0, (WORLD.w * cam.k - cam.w) / 2), roomY = Math.max(0, (WORLD.h * cam.k - cam.h) / 2);
    // x and y place the world's top left corner relative to the middle of the screen.
    cam.x = Math.min(roomX, Math.max(-roomX, x + (WORLD.w * cam.k) / 2)) - (WORLD.w * cam.k) / 2;
    cam.y = Math.min(roomY, Math.max(-roomY, y + (WORLD.h * cam.k) / 2)) - (WORLD.h * cam.k) / 2;
    move('.world', `translate3d(${cam.x}px, ${cam.y}px, 0) scale3d(${cam.k}, ${cam.k}, ${cam.k})`);
  };
  const centreOn = (x: number, y: number) => pan(-x * cam.k, -y * cam.k);

  useLayoutEffect(() => {
    const fit = () => {
      const first = !cam.w;
      const middle = { x: -cam.x / cam.k, y: -cam.y / cam.k };
      Object.assign(cam, { w: innerWidth, h: innerHeight, k: Math.max(innerWidth / WORLD.w, innerHeight / WORLD.h) });
      if (first) centreOn(cam.w > 700 ? WORLD.w / 2 : placeOf('po33').x, cam.w > 700 ? WORLD.h / 2 : placeOf('po33').y);
      else centreOn(middle.x, middle.y);
      redraw();
    };
    fit();
    addEventListener('resize', fit);
    return () => removeEventListener('resize', fit);
  }, []);

  useEffect(() => {
    let id = 0;
    let orbit = 0;
    const loop = (now: number) => {
      id = requestAnimationFrame(loop);
      syncBeat();
      const wantX = reduced.matches ? 0 : -pointer.current.y * 4, wantY = reduced.matches ? 0 : pointer.current.x * 5;
      const wantOrbit = get().held ? 1 : 0;
      if (Math.abs(wantX - cam.rx) + Math.abs(wantY - cam.ry) + Math.abs(wantOrbit - orbit) > 0.004) {
        cam.rx += (wantX - cam.rx) * 0.09;
        cam.ry += (wantY - cam.ry) * 0.09;
        orbit += (wantOrbit - orbit) * 0.12;
        // With a gadget in hand the camera turns around the gadget, so it stays in the middle and the desk slides under it.
        const deep = Math.cos(rad(TILT)) * RISE, tilt = rad(TILT + cam.rx);
        const x = deep * Math.sin(rad(cam.ry));
        const y = Math.sin(rad(TILT)) * RISE * Math.cos(tilt) - deep * Math.cos(rad(cam.ry)) * Math.sin(tilt);
        move('.scene', `translate(${-x * orbit}px, ${-y * orbit}px) rotateX(${TILT + cam.rx}deg) rotateY(${cam.ry}deg)`);
      }
      if (!drag.current && !get().held && Math.hypot(glide.current.x, glide.current.y) > 0.2) {
        glide.current.x *= 0.93;
        glide.current.y *= 0.93;
        pan(cam.x + glide.current.x, cam.y + glide.current.y);
      }
      runFrame(now);
    };
    id = requestAnimationFrame(loop);
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') putBack(); };
    addEventListener('keydown', onKey);
    addEventListener('pointerup', unlock);
    return () => { cancelAnimationFrame(id); removeEventListener('keydown', onKey); removeEventListener('pointerup', unlock); };
  }, []);

  const onPointerMove = (e: PointerEvent) => {
    if (e.pointerType === 'mouse') pointer.current = { x: (e.clientX / cam.w) * 2 - 1, y: (e.clientY / cam.h) * 2 - 1 };
    const d = drag.current;
    if (!d || get().held) return;
    const dx = e.clientX - d.x, dy = e.clientY - d.y;
    if (!d.moved && Math.hypot(dx, dy) < 7) return;
    if (!d.moved) root.current!.setPointerCapture(e.pointerId); // from here on it is a drag, so no gadget gets the click
    drag.current = { x: e.clientX, y: e.clientY, moved: true, vx: dx, vy: dy, t: e.timeStamp };
    pan(cam.x + dx, cam.y + dy);
  };
  const onPointerUp = (e: PointerEvent) => {
    const d = drag.current;
    drag.current = null;
    if (d?.moved && e.timeStamp - d.t < 60 && !reduced.matches) glide.current = { x: d.vx, y: d.vy };
  };

  return (
    <main ref={root} data-palette={palette} className={`desk ${lamp ? '' : 'dark'} ${held ? 'holding' : ''}`}
      onPointerDown={(e) => { drag.current = { x: e.clientX, y: e.clientY, moved: false, vx: 0, vy: 0, t: 0 }; glide.current = { x: 0, y: 0 }; }}
      onPointerMove={onPointerMove} onPointerUp={onPointerUp} onPointerCancel={() => { drag.current = null; }}
      onFocus={(e) => {
        const id = (e.target as HTMLElement).dataset.place as GadgetId | undefined;
        if (id && cam.w < WORLD.w * cam.k - 1 && e.target.matches(':focus-visible')) { const place = placeOf(id); centreOn(place.x, place.y); }
      }}>
      <h1 className="sr">desk of gadgets that play together</h1>
      <Defs />
      <div className="scene" style={LEVEL}>
        <div className="world">
          <div className="surface" onClick={() => { if (get().held) putBack(); }}><i className="lit-top" /><i className="screen-spill" /></div>
          {DEVICES.map((place) => <SolidShadow key={place.device.id} {...place} />)}
          <CradleShadow />
          <Lamp />
        </div>
      </div>
      {DEVICES.map((place) => <Own key={place.device.id} id={place.device.id}><Solid {...place} /></Own>)}
      <Own id="d20"><Cradle /></Own>
      <Panel />
      {held && <ViewBar held={held} />}
    </main>
  );
}
