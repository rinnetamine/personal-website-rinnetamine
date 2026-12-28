import type { ReactNode } from 'react';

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
/** The wide slab-serif maker's name on three of the devices. */
export const Sony = ({ x, y, s, fill, a = 'start', o }: { x: number; y: number; s: number; fill: string; a?: 'start' | 'middle' | 'end'; o?: number }) => (
  <T x={x} y={y} s={s} f="slab" sx={1.42} fill={fill} a={a} o={o}>SONY</T>
);
