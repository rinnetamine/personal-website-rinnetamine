import { createContext, useContext, useLayoutEffect, useRef, type CSSProperties, type ReactNode } from 'react';
import type { Engine } from './engine';

/** The lamp head's place over the desk; every shadow is worked out from it. */
export const Lamp = createContext({ x: 0, y: 0 });
export const EngineRef = createContext<Engine>(null!);

export const circle = (x: number, y: number, r: number) => `M${x - r},${y}a${r},${r} 0 1 1 ${r * 2},0a${r},${r} 0 1 1 ${-r * 2},0Z`;
export const box = (x: number, y: number, w: number, h: number, r: number) =>
  `M${x + r},${y}h${w - 2 * r}a${r},${r} 0 0 1 ${r},${r}v${h - 2 * r}a${r},${r} 0 0 1 ${-r},${r}h${2 * r - w}a${r},${r} 0 0 1 ${-r},${-r}v${2 * r - h}a${r},${r} 0 0 1 ${r},${-r}Z`;

const at = (z: number): CSSProperties => ({ transform: `translateZ(${z}px)` });

/** One flat drawing at a height. `glow` parts keep their light when the lamp is off. */
export function Layer({ z, w, h, glow, children }: { z: number; w: number; h: number; glow?: boolean; children: ReactNode }) {
  return <svg className={glow ? 'layer glow' : 'layer m'} width={w} height={h} style={at(z)} aria-hidden="true">{children}</svg>;
}

/** A solid with visible sides: the same outline stacked from z0 up to the cap at z1. */
export function Slab({ d, w, h, z0 = 0, z1, side, cap, edge = 'rgba(255,255,255,.7)', step = 3 }:
  { d: string; w: number; h: number; z0?: number; z1: number; side: string; cap: string; edge?: string; step?: number }) {
  const n = Math.max(1, Math.round((z1 - z0) / step));
  return (
    <>
      {Array.from({ length: n }, (_, i) => (
        <Layer key={i} z={z0 + ((z1 - z0) * i) / n} w={w} h={h}><path d={d} fill={side} fillRule="evenodd" /></Layer>
      ))}
      <Layer z={z1} w={w} h={h}><path d={d} fill={cap} fillRule="evenodd" stroke={edge} strokeWidth=".8" /></Layer>
    </>
  );
}

/** Shadow of an outline `tall` px high, swept away from the lamp. */
export function shadowOf(d: string, tall: number, cx: number, cy: number, lamp: { x: number; y: number }) {
  const vx = ((cx - lamp.x) * tall) / 460; const vy = ((cy - lamp.y) * tall) / 460;
  const n = Math.max(2, Math.ceil(Math.hypot(vx, vy) / 5));
  const sweep = (reach: number) => Array.from({ length: n + 1 }, (_, i) => (
    <path key={i} d={d} transform={`translate(${(vx * reach * i) / n} ${(vy * reach * i) / n})`} />
  ));
  return (
    <>
      <g className="cast">{sweep(1)}</g>
      <g className="near">{sweep(0.35)}</g>
    </>
  );
}

/** A thing on the desk that can be picked up. */
export function Obj({ id, x, y, w, h, tall, outline, className = '', children }:
  { id: string; x: number; y: number; w: number; h: number; tall: number; outline: string; className?: string; children: ReactNode }) {
  const lamp = useContext(Lamp);
  const engine = useContext(EngineRef);
  const el = useRef<HTMLDivElement>(null);
  const shadow = useRef<SVGSVGElement>(null);
  useLayoutEffect(() => {
    engine.add(id, el.current!, shadow.current, x, y, w, h);
    return () => engine.remove(id);
  }, [engine, id, x, y, w, h]);
  return (
    <>
      <svg ref={shadow} className="shadow" width={w} height={h} aria-hidden="true">{shadowOf(outline, tall, x + w / 2, y + h / 2, lamp)}</svg>
      <div ref={el} id={`obj-${id}`} className={`obj ${className}`} style={{ width: w, height: h }}>{children}</div>
    </>
  );
}

export function Screw({ x, y, r = 6, turn = 20 }: { x: number; y: number; r?: number; turn?: number }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <circle r={r + 1.2} fill="#0003" />
      <circle r={r} fill="url(#steel)" stroke="#6d757c" strokeWidth=".6" />
      <circle r={r * 0.52} fill="#4a5157" />
      <path transform={`rotate(${turn})`} d={Array.from({ length: 6 }, (_, i) => {
        const a = (i * Math.PI) / 3;
        return `${i ? 'L' : 'M'}${Math.cos(a) * r * 0.5},${Math.sin(a) * r * 0.5}`;
      }).join('') + 'Z'} fill="#1c2024" />
    </g>
  );
}

/** Gradients shared by all the drawings. */
export function Defs() {
  return (
    <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden="true">
      <defs>
        <linearGradient id="steel" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#f6f8f9" /><stop offset=".45" stopColor="#b4bcc2" /><stop offset=".6" stopColor="#dfe4e7" /><stop offset="1" stopColor="#8d969d" />
        </linearGradient>
        <linearGradient id="gold" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fbeab0" /><stop offset=".45" stopColor="#c79a3b" /><stop offset=".6" stopColor="#f0d385" /><stop offset="1" stopColor="#94691d" />
        </linearGradient>
        <linearGradient id="bronze" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#f3c7a4" /><stop offset=".45" stopColor="#a8673c" /><stop offset=".6" stopColor="#dc9f74" /><stop offset="1" stopColor="#74401f" />
        </linearGradient>
        <linearGradient id="roll" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#8f979d" /><stop offset=".3" stopColor="#f7f8f8" /><stop offset=".55" stopColor="#fff" /><stop offset="1" stopColor="#7e868c" />
        </linearGradient>
        <radialGradient id="press" cx=".4" cy=".32" r=".8">
          <stop offset="0" stopColor="#ff7d47" /><stop offset=".6" stopColor="#ff5a1f" /><stop offset="1" stopColor="#e34a12" />
        </radialGradient>
        <linearGradient id="glass" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity=".5" /><stop offset=".3" stopColor="#fff" stopOpacity=".08" /><stop offset=".55" stopColor="#fff" stopOpacity=".02" /><stop offset=".56" stopColor="#fff" stopOpacity=".2" /><stop offset="1" stopColor="#fff" stopOpacity=".05" />
        </linearGradient>
      </defs>
    </svg>
  );
}
