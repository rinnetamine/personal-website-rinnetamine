import { CSSProperties, KeyboardEvent, PointerEvent, ReactNode, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { getState, playLamp, toggleMute, unlock, warmUp } from './engine';
import { inert } from './parts';
import { SAMPLER, SamplerBack, SamplerFront, samplerShape, useSampler } from './Sampler';
import { D20Back, D20Front, TRAY, trayShape } from './D20';
import './desk.css';

const DESK = { w: 1440, h: 900 };
const LAMP = { x: 344, y: 182 };
const EYE = 1500; // must match the perspective in desk.css
const LEAN = 11; // resting tilt of the desk, in degrees
const RAISED = 300;
const rad = Math.PI / 180;

const GADGETS = {
  sampler: { name: 'sampler', x: 566, y: 486, turn: -7, size: 0.72, thick: 6, ...SAMPLER, shape: samplerShape },
  d20: { name: 'electronic d20', x: 930, y: 632, turn: 9, size: 0.72, thick: 24, ...TRAY, shape: trayShape },
};
type GadgetId = keyof typeof GADGETS;

const strips = (points: [number, number][]) => points.map((p, i) => [p, points[(i + 1) % points.length]]);
/** Tape on the desk where a later gadget goes. */
function Tape({ x, y, turn, points, label }: { x: number; y: number; turn: number; points: [number, number][]; label: string }) {
  return (
    <svg className="tape mat" style={{ left: x, top: y, transform: `rotate(${turn}deg)` }} width="1" height="1" role="img" aria-label={`${label}, not here yet`}>
      {strips(points).map(([a, b], i) => {
        const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
        const [from, to] = [-9 - (i % 3) * 3, length + 8 + ((i * 5) % 7)];
        return (
          <g key={i} transform={`translate(${a}) rotate(${Math.atan2(b[1] - a[1], b[0] - a[0]) / rad + (i % 2 ? 0.5 : -0.4)})`}>
            <path d={`M${from} -6l2 3l-2 3l3 3l-1 3H${to}l-2-3l2-3l-3-3l2-3Z`} fill="#0002" transform="translate(1 1.500)" />
            <path d={`M${from} -6l2 3l-2 3l3 3l-1 3H${to}l-2-3l2-3l-3-3l2-3Z`} fill="#f4f5f5" fillOpacity=".92" />
            {i === 0 && <text className="tape-label" x="10" y="3.500">{label}</text>}
          </g>
        );
      })}
    </svg>
  );
}
const box = (w: number, h: number): [number, number][] => [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]];

/** From the base, over the desk, to the head. Every sheet has a real height, so the lamp leans as the view moves. */
function Lamp({ on, toggle }: { on: boolean; toggle: () => void }) {
  const base = { x: 112, y: 70 };
  const [dx, dy] = [LAMP.x - base.x, LAMP.y - base.y];
  const cone = Array.from({ length: 23 }, (_, i) => ({ z: 150 + i * 3, r: 98 - i * 1.5 - (i > 15 ? (i - 15) ** 2 * 0.5 : 0) }));
  return (
    <div className="lamp">
      <div className="disc mat lamp-foot-shadow" style={{ left: base.x, top: base.y, width: 176, height: 176 }} />
      {[2, 7, 12, 17].map((z) => <div key={z} className="disc mat lamp-foot" style={{ left: base.x, top: base.y, width: 150, height: 150, transform: `translate(-50%,-50%) translateZ(${z}px)` }} />)}
      {Array.from({ length: 13 }, (_, i) => <div key={i} className="disc mat lamp-post" style={{ left: base.x, top: base.y, transform: `translate(-50%,-50%) translateZ(${20 + i * 9}px)` }} />)}
      {/* The arm lies level: one slanted sheet makes Chrome cut up, and sometimes lose, the level ones. */}
      <div className="lamp-arm mat" style={{ left: base.x, top: base.y, width: Math.hypot(dx, dy), transform: `translateZ(134px) rotate(${Math.atan2(dy, dx) / rad}deg) translate(-12px,-9px)` }} />
      <button type="button" className="lamp-switch" style={{ left: LAMP.x, top: LAMP.y }} aria-label="lamp" aria-pressed={on} onClick={toggle}>
        {cone.map(({ z, r }, i) => <span key={z} className="disc mat shade" style={{ width: r * 2, height: r * 2, transform: `translate(-50%,-50%) translateZ(${z}px)`, '--step': i } as CSSProperties} />)}
        <span className="disc mat lamp-collar" style={{ transform: 'translate(-50%,-50%) translateZ(219px)' }} />
        {[222, 226, 230].map((z) => <span key={z} className="disc mat lamp-button" style={{ transform: `translate(-50%,-50%) translateZ(${on ? z - 6 : z}px)` }} />)}
      </button>
    </div>
  );
}

/** Materials shared by every drawing. */
const Defs = () => (
  <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden="true">
    <defs>
      <filter id="near" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="9" /></filter>
      <filter id="far" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="34" /></filter>
      <linearGradient id="metal" x1="0" y1="0" x2="1" y2="1"><stop stopColor="#e3e6e8" /><stop offset=".45" stopColor="#b9bec2" /><stop offset=".55" stopColor="#c9cdd0" /><stop offset="1" stopColor="#92989d" /></linearGradient>
      <linearGradient id="cell" x1="0" y1="0" x2="0" y2="1"><stop stopColor="#8d9398" /><stop offset=".25" stopColor="#f2f4f5" /><stop offset=".6" stopColor="#a4aaae" /><stop offset="1" stopColor="#565b5f" /></linearGradient>
      <linearGradient id="pcb" x1="0" y1="0" x2="1" y2="1"><stop stopColor="#2c51c9" /><stop offset="1" stopColor="#1f3da6" /></linearGradient>
      <radialGradient id="brass" cx=".36" cy=".3" r=".9"><stop stopColor="#f6e3ab" /><stop offset=".45" stopColor="#cfa856" /><stop offset="1" stopColor="#8d6a2c" /></radialGradient>
      <radialGradient id="ceramic" cx=".36" cy=".3" r=".9"><stop stopColor="#fbfaf5" /><stop offset="1" stopColor="#cfc9b9" /></radialGradient>
      <radialGradient id="solder" cx=".35" cy=".3" r=".8"><stop stopColor="#fff" /><stop offset=".5" stopColor="#b7bcc0" /><stop offset="1" stopColor="#6d7276" /></radialGradient>
      <radialGradient id="tray-shade" cx=".6" cy=".62" r=".62"><stop offset=".55" stopColor="#143c2e" stopOpacity="0" /><stop offset="1" stopColor="#143c2e" stopOpacity=".5" /></radialGradient>
      <pattern id="rubber" width="8" height="8" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r="1.100" fill="#86b3a2" /><circle cx="6" cy="6" r="1.100" fill="#86b3a2" /></pattern>
      <pattern id="brushed" width="200" height="3" patternUnits="userSpaceOnUse"><rect width="200" height="3" fill="#c4c9cc" /><rect width="200" height="1" fill="#d5d9db" /></pattern>
    </defs>
  </svg>
);

const useView = () => {
  const [view, setView] = useState({ w: window.innerWidth, h: window.innerHeight });
  useEffect(() => {
    const on = () => setView({ w: window.innerWidth, h: window.innerHeight });
    window.addEventListener('resize', on);
    return () => window.removeEventListener('resize', on);
  }, []);
  return view;
};
const useStill = () => {
  const [still, setStill] = useState(() => matchMedia('(prefers-reduced-motion: reduce)').matches);
  useEffect(() => {
    const query = matchMedia('(prefers-reduced-motion: reduce)');
    const on = () => setStill(query.matches);
    query.addEventListener('change', on);
    return () => query.removeEventListener('change', on);
  }, []);
  return still;
};

export default function Desk() {
  const s = useSampler();
  const view = useView();
  const still = useStill();
  const [on, setOn] = useState(true);
  const [held, setHeld] = useState<GadgetId | null>(null);
  const [flipped, setFlipped] = useState(false);
  const world = useRef<HTMLDivElement>(null);
  const cam = useRef({ x: view.w < 700 ? GADGETS.sampler.x + 30 : DESK.w / 2, y: view.w < 700 ? GADGETS.sampler.y : DESK.h / 2 });
  const look = useRef({ x: 0, y: 0, toX: 0, toY: 0 });
  const pan = useRef<{ x: number; y: number; cx: number; cy: number; moved: boolean; vx: number; vy: number; t: number } | null>(null);
  const glide = useRef({ x: 0, y: 0 });
  const frame = useRef(0);
  const dragged = useRef(false);
  const lifts = useRef<Partial<Record<GadgetId, HTMLButtonElement | null>>>({});

  const scale = Math.max(view.w / DESK.w, Math.min(view.h / DESK.h, 1.6)) * (view.w < 700 ? 0.86 : 1);

  const place = useCallback(() => {
    const room = (size: number, seen: number) => Math.max(0, (size - seen / scale) / 2);
    const c = cam.current;
    const [rx, ry] = [room(DESK.w, view.w), room(DESK.h, view.h)];
    c.x = Math.min(DESK.w / 2 + rx, Math.max(DESK.w / 2 - rx, c.x));
    c.y = Math.min(DESK.h / 2 + ry, Math.max(DESK.h / 2 - ry, c.y));
    const l = look.current;
    world.current!.style.transform = `translate(${view.w / 2}px,${view.h / 2}px) rotateX(${LEAN - l.y * (held ? 3 : 5)}deg) rotateY(${l.x * (held ? 3.5 : 6)}deg) scale3d(${scale},${scale},${scale}) translate3d(${-c.x}px,${-c.y}px,0)`;
    // The glass reflection slides against the view.
    world.current!.querySelector<SVGElement>('.gloss')!.style.transform = `translateX(${l.x * 26}px)`;
  }, [scale, view, held]);
  useLayoutEffect(place, [place]);

  /** Runs only while the view or the desk is still settling. */
  const animate = useCallback(() => {
    cancelAnimationFrame(frame.current);
    const loop = () => {
      const l = look.current;
      l.x += (l.toX - l.x) * 0.12;
      l.y += (l.toY - l.y) * 0.12;
      const g = glide.current;
      if (!pan.current) {
        cam.current.x -= g.x;
        cam.current.y -= g.y;
      }
      g.x *= 0.93;
      g.y *= 0.93;
      place();
      if (Math.abs(l.toX - l.x) + Math.abs(l.toY - l.y) > 0.002 || Math.hypot(g.x, g.y) > 0.05) frame.current = requestAnimationFrame(loop);
    };
    frame.current = requestAnimationFrame(loop);
  }, [place]);
  useEffect(() => {
    if (still) look.current = { x: 0, y: 0, toX: 0, toY: 0 };
    place();
    return () => cancelAnimationFrame(frame.current);
  }, [still, place]);
  useEffect(() => {
    // Off the first paint, but ready before the first press.
    const id = window.setTimeout(warmUp, 300);
    return () => window.clearTimeout(id);
  }, []);

  const putBack = useCallback(() => {
    setHeld((was) => {
      if (was) window.setTimeout(() => lifts.current[was]?.focus({ preventScroll: true }));
      return null;
    });
    setFlipped(false);
  }, []);
  const lift = (id: GadgetId) => {
    unlock();
    glide.current = { x: 0, y: 0 };
    setFlipped(false);
    setHeld(id);
  };
  useEffect(() => {
    const down = (e: globalThis.KeyboardEvent) => e.key === 'Escape' && putBack();
    window.addEventListener('keydown', down);
    return () => window.removeEventListener('keydown', down);
  }, [putBack]);
  const holder = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (held) holder.current?.focus({ preventScroll: true });
  }, [held]);

  const onPointerDown = (e: PointerEvent) => {
    dragged.current = false;
    if (held || e.button !== 0) return;
    glide.current = { x: 0, y: 0 };
    pan.current = { x: e.clientX, y: e.clientY, cx: cam.current.x, cy: cam.current.y, moved: false, vx: 0, vy: 0, t: e.timeStamp };
  };
  const onPointerMove = (e: PointerEvent) => {
    if (e.pointerType === 'mouse' && !still) {
      look.current.toX = (e.clientX / view.w) * 2 - 1;
      look.current.toY = (e.clientY / view.h) * 2 - 1;
      animate();
    }
    const p = pan.current;
    if (!p) return;
    if (!e.buttons) return void (pan.current = null);
    const [dx, dy] = [(e.clientX - p.x) / scale, (e.clientY - p.y) / scale];
    if (!p.moved && Math.hypot(e.clientX - p.x, e.clientY - p.y) < 6) return;
    p.moved = dragged.current = true;
    const next = { x: p.cx - dx, y: p.cy - dy };
    const frames = Math.max(1, (e.timeStamp - p.t) / 16.7);
    p.vx = (cam.current.x - next.x) / frames;
    p.vy = (cam.current.y - next.y) / frames;
    p.t = e.timeStamp;
    cam.current = next;
    place();
  };
  const onPointerUp = (e: PointerEvent) => {
    const p = pan.current;
    pan.current = null;
    if (p?.moved && !still && e.timeStamp - p.t < 60) {
      glide.current = { x: p.vx, y: p.vy };
      animate();
    }
  };
  const showFocused = (id: GadgetId) => (e: { currentTarget: Element }) => {
    if (held || !e.currentTarget.matches(':focus-visible')) return;
    cam.current = { x: GADGETS[id].x, y: GADGETS[id].y };
    place();
  };
  // Tab goes round the gadget in hand and its two controls, not the desk behind it.
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (!held || e.key !== 'Tab') return;
    const stops = [...e.currentTarget.querySelectorAll<HTMLElement>('button:not(:disabled):not([hidden]),[role=slider]')].filter((el) => !el.closest('[inert]') && el.tabIndex >= 0);
    const at = stops.indexOf(document.activeElement as HTMLElement);
    e.preventDefault();
    stops[(at + (e.shiftKey ? -1 : 1) + stops.length) % stops.length]?.focus({ preventScroll: true });
  };

  const pose = (id: GadgetId) => {
    const g = GADGETS[id];
    if (held !== id) {
      const away = 0.075 * (g.thick / 10 + 0.6);
      return {
        body: `translate3d(${g.x}px,${g.y}px,6px) rotateX(0deg) rotateZ(${g.turn}deg) rotateY(0deg) scale3d(${g.size},${g.size},${g.size})`,
        shadow: `translate(${g.x + (g.x - LAMP.x) * away * 0.35}px,${g.y + (g.y - LAMP.y) * away * 0.35}px) rotate(${g.turn}deg) scale(${g.size})`,
      };
    }
    const fit = Math.min(1.15, (view.w - 20) / g.w, (view.h - 150) / g.h);
    const size = (fit * (EYE - RAISED * scale)) / EYE / scale;
    const c = cam.current;
    return {
      body: `translate3d(${c.x}px,${c.y + RAISED * Math.tan(LEAN * rad) - 18 / scale}px,${RAISED}px) rotateX(${-LEAN}deg) rotateZ(0deg) rotateY(${flipped ? 180 : 0}deg) scale3d(${size},${size},${size})`,
      shadow: `translate(${c.x + (c.x - LAMP.x) * 0.42 + 40}px,${c.y + (c.y - LAMP.y) * 0.42 + 40}px) rotate(0deg) scale(${size * 1.18})`,
    };
  };

  const gadget = (id: GadgetId, front: ReactNode, back: ReactNode) => {
    const g = GADGETS[id];
    const p = pose(id);
    const mine = held === id;
    const size: CSSProperties = { width: g.w, height: g.h, marginLeft: -g.w / 2, marginTop: -g.h / 2 };
    return (
      <div key={id} className="spot" data-held={mine || undefined}>
        <svg className="shadow" viewBox={`0 0 ${g.w} ${g.h}`} style={{ ...size, transform: p.shadow, visibility: on ? undefined : 'hidden' }} aria-hidden="true">
          {/* Two drawn blurs that cross-fade: a live CSS blur is redone on every frame. */}
          <path d={g.shape} filter="url(#near)" opacity={mine ? 0 : 0.42} /><path d={g.shape} filter="url(#far)" opacity={mine ? 0.3 : 0} />
        </svg>
        <div className="gadget" role="group" aria-label={g.name} style={{ ...size, transform: p.body }} {...inert(held !== null && !mine)}>
          <button type="button" className="lift" ref={(el) => (lifts.current[id] = el)} aria-label={`pick up the ${g.name}`} hidden={mine} onFocus={showFocused(id)} onClick={() => !dragged.current && lift(id)} />
          {[-3, -1, 1, 3].map((z) => (
            <svg key={z} className="layer mat edge" width={g.w} height={g.h} style={{ transform: `translateZ(${z}px)` }} aria-hidden="true"><path d={g.shape} className={id} /></svg>
          ))}
          <div className="side" {...inert(mine && flipped)}>{front}</div>
          <div className="side back" aria-hidden={!(mine && flipped)}>{back}</div>
        </div>
      </div>
    );
  };

  return (
    <div className={on ? 'stage' : 'stage dark'} onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerUp} onPointerCancel={() => (pan.current = null)}
      onKeyDown={onKeyDown} onClick={(e) => held && !(e.target as Element).closest('[data-held] .gadget,.hand,.mute') && putBack()}>
      <h1 className="sr-only">Desk with gadgets you can pick up and play</h1>
      <Defs />
      <div className="world" ref={world}>
        <div className="top mat" style={{ '--lx': `${LAMP.x + 1200}px`, '--ly': `${LAMP.y + 1100}px` } as CSSProperties} />
        <Tape x={1196} y={262} turn={3} points={box(330, 158)} label="handheld" />
        <Tape x={866} y={214} turn={-5} points={box(168, 128)} label="camera" />
        <Tape x={1262} y={630} turn={-3} points={[[-110, -130], [110, -130], [110, 130], [-40, 130], [-40, 70], [-110, 70]]} label="patch box" />
        <Tape x={190} y={600} turn={4} points={box(196, 270)} label="desk phone" />
        {gadget('sampler', <SamplerFront held={held === 'sampler'} />, <SamplerBack />)}
        {gadget('d20', <D20Front held={held === 'd20'} still={still} lift={() => !dragged.current && lift('d20')} />, <D20Back />)}
        <div {...inert(held !== null)} className="side">
          <Lamp on={on} toggle={() => {
            if (dragged.current) return;
            playLamp(!on);
            setOn(!on);
          }} />
        </div>
      </div>
      {held && (
        <div className="hand">
          <button type="button" ref={holder} onClick={() => setFlipped(!flipped)} aria-pressed={flipped}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v18M9 6L3 9v6l6 3zM15 6l6 3v6l-6 3z" /></svg>turn over
          </button>
          <button type="button" onClick={putBack}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v11M7 10l5 5l5-5M4 20h16" /></svg>put back
          </button>
        </div>
      )}
      <button type="button" className="mute" role="switch" aria-checked={!s.muted} aria-label="desk sound" onClick={() => { unlock(); toggleMute(); }}>
        <span aria-hidden="true">{getState().muted ? 'sound off' : 'sound on'}</span><i aria-hidden="true"><b /></i>
      </button>
    </div>
  );
}
