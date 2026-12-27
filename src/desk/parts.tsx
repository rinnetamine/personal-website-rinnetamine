import { useSyncExternalStore, type CSSProperties, type ReactNode } from 'react';
import { get, subscribe, type DeskState } from './store';

export const useDesk = <T,>(pick: (state: DeskState) => T) => useSyncExternalStore(subscribe, () => pick(get()));

/** One sheet of artwork at height z. `glow` sheets keep their light when the lamp is off. */
export function Layer({ z, w, h, x = 0, y = 0, glow, className = '', children }: {
  z: number; w: number; h: number; x?: number; y?: number; glow?: boolean; className?: string; children: ReactNode;
}) {
  return (
    <svg className={`layer ${glow ? '' : 'mat'} ${className}`} viewBox={`${x} ${y} ${w} ${h}`} width={w} height={h}
      style={{ left: x, top: y, transform: `translateZ(${z}px)` }} aria-hidden="true">
      {children}
    </svg>
  );
}

/** Stacks copies of one outline to give it real side walls. */
export function Slab({ from, to, gap = 4, children, ...box }: {
  from: number; to: number; gap?: number; w: number; h: number; x?: number; y?: number; children: ReactNode;
}) {
  const count = Math.max(1, Math.ceil((to - from) / gap));
  return <>{Array.from({ length: count }, (_, i) => <Layer key={i} z={from + (i * (to - from)) / count} {...box}>{children}</Layer>)}</>;
}

export const Screw = ({ x, y, r = 6, turn = 20 }: { x: number; y: number; r?: number; turn?: number }) => (
  <g transform={`translate(${x} ${y})`}>
    <circle r={r + 1.6} fill="#000" opacity=".35" />
    <circle r={r} fill="url(#steel)" stroke="#5d6266" strokeWidth=".5" />
    <circle r={r * 0.72} fill="none" stroke="#fff" strokeOpacity=".5" strokeWidth=".5" />
    <path d="M0 -.55 L.476 -.275 .476 .275 0 .55 -.476 .275 -.476 -.275Z" transform={`rotate(${turn}) scale(${r * 0.85})`} fill="#2a2d30" />
  </g>
);

export const Smd = ({ x, y, code, vertical, kind = 'r' }: { x: number; y: number; code?: string; vertical?: boolean; kind?: 'r' | 'c' }) => (
  <g transform={`translate(${x} ${y}) ${vertical ? 'rotate(90)' : ''}`}>
    <rect x="-9.5" y="-4" width="19" height="8" rx="1" fill="#b9bcbd" />
    <path d="M-9.5 -3.2h19" stroke="#fff" strokeOpacity=".7" strokeWidth=".8" />
    <rect x="-6" y="-4" width="12" height="8" fill={kind === 'r' ? '#17191a' : '#b59a78'} />
    <path d="M-6 -3.6h12" stroke="#fff" strokeOpacity=".25" strokeWidth=".6" />
    {code && <text className="label" y="1.7" fontSize="4.6" textAnchor="middle" fill="#d9dcdd">{code}</text>}
  </g>
);

const SEGMENTS: Record<string, string> = {
  a: 'M3 0H25L20 5H8Z', b: 'M28 3V24L25.5 26 23 23V8Z', c: 'M28 49V28L25.5 26 23 29V44Z',
  d: 'M3 52H25L20 47H8Z', e: 'M0 49V28L2.5 26 5 29V44Z', f: 'M0 3V24L2.5 26 5 23V8Z', g: 'M4 26L7 23.5H21L24 26 21 28.5H7Z',
};
const DIGITS: Record<string, string> = {
  0: 'abcdef', 1: 'bc', 2: 'abged', 3: 'abgcd', 4: 'fgbc', 5: 'afgcd', 6: 'afgedc', 7: 'abc', 8: 'abcdefg', 9: 'abcdfg', '-': 'g', ' ': '',
};
/** 28 by 52 seven-segment digit. Unlit segments stay faintly visible. */
export const Digit = ({ char, x = 0, y = 0, scale = 1 }: { char: string; x?: number; y?: number; scale?: number }) => (
  <g transform={`translate(${x} ${y}) scale(${scale}) skewX(-5)`}>
    {Object.entries(SEGMENTS).map(([name, d]) => <path key={name} d={d} className={`seg ${DIGITS[char].includes(name) ? 'on' : ''}`} />)}
  </g>
);

export const Defs = () => (
  <svg width="0" height="0" className="defs" aria-hidden="true">
    <defs>
      <linearGradient id="steel" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor="#f3f4f4" /><stop offset=".45" stopColor="#a9adb0" /><stop offset="1" stopColor="#6f7478" />
      </linearGradient>
      <linearGradient id="brushed" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#dfe2e3" /><stop offset=".5" stopColor="#c0c4c6" /><stop offset="1" stopColor="#a2a7aa" />
      </linearGradient>
      <radialGradient id="puck" cx=".35" cy=".3" r=".85">
        <stop offset="0" stopColor="#fbfbfa" /><stop offset=".6" stopColor="#e9eaea" /><stop offset="1" stopColor="#cdd0d1" />
      </radialGradient>
      <radialGradient id="well" cx=".6" cy=".65" r=".7">
        <stop offset="0" stopColor="#3a3e41" /><stop offset="1" stopColor="#121415" />
      </radialGradient>
      <linearGradient id="board" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor="#24282a" /><stop offset="1" stopColor="#17191b" />
      </linearGradient>
    </defs>
  </svg>
);

const Turn = () => (
  <svg viewBox="0 0 24 24" width="17" height="17" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8">
    <path d="M4 9.5C5.5 6 9 4.5 12 4.5c4 0 7 2.200 8 5.500" /><path d="M20.500 4.500V10.500H14.500" />
    <path d="M4 14.500h16v4H4z" />
  </svg>
);
export const TurnOver = ({ x, y, z, onClick, back }: { x: number; y: number; z: number; onClick: () => void; back?: boolean }) => (
  <button type="button" className="turn mat" style={{ left: x, top: y, transform: `translateZ(${z}px)` }} onClick={onClick}
    aria-label={back ? 'turn back to the front' : 'turn over to read the guide'} data-turn={back ? 'back' : 'front'}>
    <Turn />
  </button>
);

export const vars = (values: Record<string, string | number>) => values as CSSProperties;

/** Fires on press for a pointer, on activation for keyboards and screen readers. */
export const press = (fn: () => void) => ({
  onPointerDown: (e: React.PointerEvent) => { if (e.button === 0) fn(); },
  onClick: (e: React.MouseEvent) => { if (e.detail === 0) fn(); },
});
