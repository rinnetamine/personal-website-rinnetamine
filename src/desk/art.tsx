import { useEffect, useRef, type ReactNode } from 'react';
import { useDesk } from './parts';
import { onFrame, reduced } from './view';

/** Printed text. Fonts: inter for small print, varela for round lettering, slab for wide serifs, mono for the rest. */
export const T = ({ x, y, s, f = 'inter', fill, a = 'start', ls = 0, sx = 1, r = 0, o, stroke, sw, children }: {
  x: number; y: number; s: number; f?: 'inter' | 'varela' | 'slab' | 'mono'; fill?: string; a?: 'start' | 'middle' | 'end'; ls?: number; sx?: number; r?: number; o?: number; stroke?: string; sw?: number; children: ReactNode;
}) => (
  <text className={`t-${f}`} transform={`translate(${x} ${y}) rotate(${r}) scale(${sx} 1)`} fontSize={s} fill={fill} textAnchor={a} letterSpacing={ls} opacity={o} stroke={stroke} strokeWidth={sw}>{children}</text>
);

/** Conformity marks, drawn to fit a 14 unit high line. */
export const Ce = ({ x, y, k = 1, c }: { x: number; y: number; k?: number; c: string }) => (
  <g transform={`translate(${x} ${y}) scale(${k})`} fill="none" stroke={c} strokeWidth="2"><path d="M11 1A6 6 0 1 0 11 13M27 1A6 6 0 1 0 27 13M21 7H26" /></g>
);
export const Eac = ({ x, y, k = 1, c }: { x: number; y: number; k?: number; c: string }) => (
  <g transform={`translate(${x} ${y}) scale(${k})`} fill="none" stroke={c} strokeWidth="1.8"><path d="M6 1H1V13H6M1 7H5.500M9 13V1H15V13M9 8H15M23 1H18V13H23" /></g>
);
export const Bin = ({ x, y, k = 1, c, bar }: { x: number; y: number; k?: number; c: string; bar?: boolean }) => (
  <g transform={`translate(${x} ${y}) scale(${k})`} fill="none" stroke={c} strokeWidth="1"><path d="M2 3.500H12M3.200 3.500L4.500 12.500H9.500L10.800 3.500M5 1.800H9M0 0L14 14M14 0L0 14" /><circle cx="9.800" cy="12.300" r="1.300" />{bar && <path d="M2 16.500H12" strokeWidth="2.200" />}</g>
);
export const Hole = ({ x, y, r }: { x: number; y: number; r: number }) => (
  <g><circle cx={x} cy={y} r={r} fill="#0a0a0b" /><path d={`M${x - r} ${y}a${r} ${r} 0 0 0 ${2 * r} 0`} fill="none" stroke="#fff" strokeOpacity=".28" strokeWidth=".8" /></g>
);
export const Phillips = ({ x, y, r = 4, c = '#2b2d2f' }: { x: number; y: number; r?: number; c?: string }) => (
  <g transform={`translate(${x} ${y})`}><circle r={r + 1} fill="#000" opacity=".35" /><circle r={r} fill={c} /><circle r={r} fill="none" stroke="#fff" strokeOpacity=".22" strokeWidth=".6" /><path d={`M${-r * 0.55} 0H${r * 0.55}M0 ${-r * 0.55}V${r * 0.55}`} stroke="#000" strokeOpacity=".75" strokeWidth={r * 0.28} /></g>
);
export const UsbC = ({ x, y, w = 36, h = 13 }: { x: number; y: number; w?: number; h?: number }) => (
  <g transform={`translate(${x - w / 2} ${y - h / 2})`}><rect x="-1.500" y="-1.500" width={w + 3} height={h + 3} rx={h / 2 + 1.500} fill="#fff" opacity=".22" /><rect width={w} height={h} rx={h / 2} fill="#0b0b0c" /><rect x="6" y={h / 2 - 1.300} width={w - 12} height="2.600" rx="1" fill="#5c5f62" /></g>
);
/** The wide slab-serif maker's name on three of the devices. */
export const Sony = ({ x, y, s, fill, a = 'start', o }: { x: number; y: number; s: number; fill: string; a?: 'start' | 'middle' | 'end'; o?: number }) => (
  <T x={x} y={y} s={s} f="slab" sx={1.42} fill={fill} a={a} o={o}>SONY</T>
);

/** A moving screen. It draws once on the desk, and keeps moving only while its device is in hand. */
export function Screen({ x, y, z, w, h, pw, ph, device, draw, fps = 20, radius = 0 }: {
  x: number; y: number; z: number; w: number; h: number; pw: number; ph: number; device: string; fps?: number; radius?: number;
  draw: (g: CanvasRenderingContext2D, t: number) => void;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const held = useDesk((s) => s.held === device);
  useEffect(() => {
    const g = canvas.current!.getContext('2d')!;
    const paint = (t: number) => { g.save(); draw(g, t); g.restore(); };
    paint(0);
    let live = true;
    void document.fonts.ready.then(() => live && paint(0));
    if (!held || reduced.matches) return () => { live = false; };
    let last = 0;
    const stop = onFrame((now) => { if (now - last > 1000 / fps) { last = now; paint(now / 1000); } });
    return () => { live = false; stop(); };
  }, [held, draw, fps]);
  return <canvas ref={canvas} className="layer screen" width={pw} height={ph} style={{ left: x, top: y, width: w, height: h, borderRadius: radius, transform: `translateZ(${z}px)` }} />;
}
