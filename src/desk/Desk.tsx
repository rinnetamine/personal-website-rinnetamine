import { useEffect, useLayoutEffect, useReducer, useRef, type PointerEvent, type ReactNode } from 'react';
import './desk.css';
import { stopEverything, syncBeat, toggleMute, unlock } from './audio';
import { D20, D20Back, D20Front } from './D20';
import { Lamp } from './Lamp';
import { Defs, press, TurnOver, useDesk, vars } from './parts';
import { SAMPLER, SamplerBack, SamplerFront } from './Sampler';
import { get, set, type GadgetId } from './store';
import { cam, PERSPECTIVE, reduced, RISE, runFrame, shadowAt, TILT, WORLD } from './view';

const PLACES = {
  sampler: { x: 742, y: 520, scale: 0.78, ...SAMPLER },
  d20: { x: 1258, y: 548, scale: 0.6, ...D20 },
};
const TAPE = [
  { name: 'handheld', x: 110, y: 716, w: 376, h: 196 },
  { name: 'phone', x: 110, y: 372, w: 220, h: 280 },
  { name: 'patch box', x: 566, y: 70, w: 430, h: 128 },
  { name: 'camera', x: 1290, y: 176, w: 210, h: 150 },
];
const OBSTACLES = [{ x: PLACES.sampler.x, y: PLACES.sampler.y, w: SAMPLER.w * PLACES.sampler.scale, h: SAMPLER.h * PLACES.sampler.scale }];

const inert = (off: boolean) => (off ? { inert: '' } : {}) as object;
const rad = (deg: number) => (deg * Math.PI) / 180;

/** Where a gadget must sit inside the tilted desk to end up flat and centred in front of the viewer. */
function heldTransform(w: number, h: number) {
  const size = Math.min((cam.w - 12) / w, (cam.h - 128) / h, 1.2);
  const s = (size * (PERSPECTIVE - RISE)) / (PERSPECTIVE * cam.k);
  const y = (RISE * Math.sin(rad(TILT)) - cam.y) / cam.k;
  return `translate3d(${-cam.x / cam.k}px, ${y}px, ${(RISE * Math.cos(rad(TILT))) / cam.k}px) rotateX(${-TILT}deg) scale3d(${s}, ${s}, ${s})`;
}

function Gadget({ id, name, round, front, back, thick }: { id: GadgetId; name: string; round?: boolean; front: ReactNode; back: ReactNode; thick: number }) {
  const held = useDesk((s) => s.held === id);
  const flipped = useDesk((s) => s.held === id && s.flipped);
  const { x, y, w, h, scale } = PLACES[id];
  const box = useRef<HTMLDivElement>(null);
  const pick = useRef<HTMLButtonElement>(null);
  const wasHeld = useRef(false);
  const cast = shadowAt(x, y);

  useEffect(() => {
    if (held) box.current!.focus({ preventScroll: true });
    else if (wasHeld.current && (document.activeElement === document.body || box.current!.contains(document.activeElement))) pick.current!.focus({ preventScroll: true });
    wasHeld.current = held;
  }, [held]);

  const flip = () => {
    set({ flipped: !flipped });
    // Wait for React to make the other side reachable.
    requestAnimationFrame(() => box.current!.querySelector<HTMLElement>(`[data-turn=${flipped ? 'front' : 'back'}]`)?.focus({ preventScroll: true }));
  };

  const shade = { left: x - w / 2, top: y - h / 2, width: w, height: h, borderRadius: round ? '50%' : 18 };
  return (
    <>
      <i className="shadow contact" style={{ ...shade, transform: `translate3d(${cast.x * 5}px, ${cast.y * 5}px, .4px) scale(${scale})`, opacity: held ? 0 : undefined }} />
      <i className="shadow cast-far" style={{
        ...shade,
        transform: held
          ? `translate3d(${-cam.x / cam.k - x + cast.x * 110}px, ${-cam.y / cam.k - y + cast.y * 110}px, .5px) scale(${scale * 1.35})`
          : `translate3d(${cast.x * thick * scale}px, ${cast.y * thick * scale}px, .5px) scale(${scale})`,
        opacity: held ? 0.3 : undefined, filter: `blur(${held ? 44 : 9}px)`,
      }} />
      <div ref={box} className={`gadget ${held ? 'held' : ''}`} role="group" aria-label={name} tabIndex={-1}
        onPointerDown={(e) => { if (held) e.stopPropagation(); }}
        style={{
          left: -w / 2, top: -h / 2, width: w, height: h, ...vars({ '--cx': cast.x, '--cy': cast.y }),
          transform: held ? heldTransform(w, h) : `translate3d(${x}px, ${y}px, 1px) rotateX(0deg) scale3d(${scale}, ${scale}, ${scale})`,
        }}>
        <div className="flipper" style={{ transform: `rotateY(${flipped ? 180 : 0}deg)` }}>
          <div className="side" {...inert(!held && id !== 'd20' || flipped)}>
            {front}
            {held && <TurnOver x={round ? 253 : w - 104} y={round ? 348 : 2} z={round ? 25 : 8} onClick={flip} />}
          </div>
          <div className="side back" {...inert(!flipped)}>
            {back}
            {held && <TurnOver x={round ? 253 : w - 104} y={round ? 348 : 2} z={round ? 2 : 1} onClick={flip} back />}
          </div>
        </div>
        {!held && <button ref={pick} type="button" className={`pick ${round ? 'round' : ''}`} aria-label={`pick up the ${name}`} data-place={id}
          style={{ transform: `translateZ(${round ? 27 : 36}px)` }} onClick={() => set({ held: id, flipped: false })} />}
      </div>
    </>
  );
}

/** Torn strips of masking tape around the places that are still empty. */
function Tape() {
  const strip = (x: number, y: number, length: number, vertical: boolean, seed: number) => {
    const j = (n: number) => ((seed * 37 + n * 53) % 7) - 3;
    return (
      <g key={`${x} ${y} ${vertical}`} transform={`translate(${x} ${y}) ${vertical ? 'rotate(90)' : ''} rotate(${j(1) * 0.18})`}>
        <path className="tape-shadow" d={`M1 -7H${length + 1}V11H1Z`} />
        <path className="tape" d={`M${j(2) * 0.6} -9L${3 + j(3) * 0.5} -5 ${j(4) * 0.5} -1 ${3} 4 ${j(5) * 0.5} 9H${length + j(6) * 0.6}L${length - 3} 5 ${length + j(7) * 0.5} 0 ${length - 3} -4 ${length} -9Z`} />
        <path className="tape-fold" d={`M4 -5H${length - 5}M4 2.500H${length - 5}M4 6H${length - 5}`} />
      </g>
    );
  };
  return (
    <svg className="layer mat tape-sheet" width={WORLD.w} height={WORLD.h} viewBox={`0 0 ${WORLD.w} ${WORLD.h}`} style={{ transform: 'translateZ(.3px)' }} aria-hidden="true">
      {TAPE.map(({ name, x, y, w, h }, n) => (
        <g key={name}>
          {[[x, y, 1, 1], [x + w, y, -1, 1], [x, y + h, 1, -1], [x + w, y + h, -1, -1]].flatMap(([cx, cy, sx, sy], i) => [
            strip(sx > 0 ? cx - 9 : cx - 47, cy, 56, false, n * 8 + i),
            strip(cx, sy > 0 ? cy - 2 : cy - 48, 50, true, n * 8 + i + 4),
          ])}
          <g transform={`translate(${x + w / 2} ${y + h / 2})`}>
            {strip(-52, 0, 104, false, n + 60)}
            <text className="label" textAnchor="middle" y="4.500" fontSize="13" fill="#3c4144">{name}</text>
          </g>
        </g>
      ))}
    </svg>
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
  const scene = useRef<HTMLDivElement>(null);
  const world = useRef<HTMLDivElement>(null);
  const pointer = useRef({ x: 0, y: 0 });
  const drag = useRef<{ x: number; y: number; moved: boolean; vx: number; vy: number; t: number } | null>(null);
  const glide = useRef({ x: 0, y: 0 });
  const [, redraw] = useReducer((n: number) => n + 1, 0);

  const pan = (x: number, y: number) => {
    const roomX = Math.max(0, (WORLD.w * cam.k - cam.w) / 2), roomY = Math.max(0, (WORLD.h * cam.k - cam.h) / 2);
    // x and y place the world's top left corner relative to the middle of the screen.
    cam.x = Math.min(roomX, Math.max(-roomX, x + (WORLD.w * cam.k) / 2)) - (WORLD.w * cam.k) / 2;
    cam.y = Math.min(roomY, Math.max(-roomY, y + (WORLD.h * cam.k) / 2)) - (WORLD.h * cam.k) / 2;
    world.current!.style.transform = `translate3d(${cam.x}px, ${cam.y}px, 0) scale3d(${cam.k}, ${cam.k}, ${cam.k})`;
  };
  const centreOn = (x: number, y: number) => pan(-x * cam.k, -y * cam.k);

  useLayoutEffect(() => {
    const fit = () => {
      const first = !cam.w;
      const middle = { x: -cam.x / cam.k, y: -cam.y / cam.k };
      Object.assign(cam, { w: innerWidth, h: innerHeight, k: Math.max(innerWidth / WORLD.w, innerHeight / WORLD.h) });
      if (first) centreOn(PLACES.sampler.x + (cam.w > 700 ? 58 : 0), PLACES.sampler.y);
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
        scene.current!.style.transform = `translate(${-x * orbit}px, ${-y * orbit}px) rotateX(${TILT + cam.rx}deg) rotateY(${cam.ry}deg)`;
      }
      if (!drag.current && !get().held && Math.hypot(glide.current.x, glide.current.y) > 0.2) {
        glide.current.x *= 0.93;
        glide.current.y *= 0.93;
        pan(cam.x + glide.current.x, cam.y + glide.current.y);
      }
      runFrame(now);
    };
    id = requestAnimationFrame(loop);
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') set({ held: null, flipped: false }); };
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
    <main ref={root} className={`desk ${lamp ? '' : 'dark'} ${held ? 'holding' : ''}`}
      onPointerDown={(e) => { drag.current = { x: e.clientX, y: e.clientY, moved: false, vx: 0, vy: 0, t: 0 }; glide.current = { x: 0, y: 0 }; }}
      onPointerMove={onPointerMove} onPointerUp={onPointerUp} onPointerCancel={() => { drag.current = null; }}>
      <h1 className="sr">desk of small instruments</h1>
      <Defs />
      <div ref={scene} className="scene" style={{ transform: `rotateX(${TILT}deg) rotateY(0deg)` }}>
        <div ref={world} className="world"
          onFocus={(e) => {
            const place = PLACES[(e.target as HTMLElement).dataset.place as GadgetId];
            if (place && cam.w < WORLD.w * cam.k - 1 && e.target.matches(':focus-visible')) centreOn(place.x, place.y);
          }}>
          <div className="surface" onClick={() => { if (get().held) set({ held: null, flipped: false }); }}><i className="lit-top" /><i className="screen-spill" /></div>
          <Tape />
          <Lamp />
          <Gadget id="sampler" name="sampler" thick={26} front={<SamplerFront />} back={<SamplerBack />} />
          <Gadget id="d20" name="electronic d20" round thick={24} back={<D20Back />}
            front={<D20Front at={PLACES.d20} scale={PLACES.d20.scale} obstacles={OBSTACLES} />} />
        </div>
      </div>
      <Panel />
    </main>
  );
}
