import { createContext, useContext, type CSSProperties, type ReactNode } from 'react';

/** Unit vector on the desk from the object towards the lamp. Side walls are shaded by it. */
export const Light = createContext({ x: 0, y: -1 });

/**
 * Every layer carries its own full 3D transform (see .leaf in desk.css) and layers paint in DOM order, lowest first.
 * A shared preserve-3d scene looks simpler, but the browser cuts layers up to depth-sort them and leaves cracks.
 */
export const at = (transform: string) => ({ '--at': transform }) as CSSProperties;

const shade = (hex: string, k: number) =>
  `rgb(${[1, 3, 5].map((i) => Math.round(Math.min(255, parseInt(hex.slice(i, i + 2), 16) * k))).join(' ')})`;

interface PrismProps { x?: number; y?: number; w: number; h: number; r?: number; z0: number; z1: number; fill: string; facets?: number; inside?: boolean }

/** The side walls of a rounded box: one thin upright plane per facet. */
export function Prism({ x = 0, y = 0, w, h, r = 0, z0, z1, fill, facets = 4, inside }: PrismProps) {
  const light = useContext(Light);
  const points: [number, number][] = [];
  const corners: [number, number, number][] = [[x + w - r, y + r, -90], [x + w - r, y + h - r, 0], [x + r, y + h - r, 90], [x + r, y + r, 180]];
  for (const [cx, cy, from] of corners) {
    for (let i = 0; i <= (r ? facets : 0); i++) {
      const a = ((from + (r ? (i * 90) / facets : 0)) * Math.PI) / 180;
      points.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]);
    }
  }
  return (
    <>
      {points.map(([px, py], i) => {
        const [qx, qy] = points[(i + 1) % points.length];
        const length = Math.hypot(qx - px, qy - py);
        if (length < 0.1) return null;
        const side = inside ? -1 : 1;
        const lit = (((qy - py) * light.x - (qx - px) * light.y) / length) * side;
        const k = 0.66 + 0.3 * lit;
        return (
          <i key={i} className="wall leaf" style={{
            width: length + 0.7, height: z1 - z0,
            background: `linear-gradient(${shade(fill, k * 0.72)}, ${shade(fill, k)})`,
            ...at(`translate3d(${px}px,${py}px,${z0}px) rotateZ(${Math.atan2(qy - py, qx - px)}rad) rotateX(90deg)`),
          }} />
        );
      })}
    </>
  );
}

/** One flat drawn layer, parallel to the desk. */
export function Face({ x = 0, y = 0, w, h, z, glow, className = '', turn = 0, style, children }: { x?: number; y?: number; w: number; h: number; z: number; glow?: boolean; className?: string; turn?: number; style?: CSSProperties; children: ReactNode }) {
  return (
    <svg className={`face leaf ${glow ? 'glow' : ''} ${className}`} width={w} height={h} viewBox={`0 0 ${w} ${h}`} aria-hidden="true"
      style={{ ...at(`translate3d(${x + w / 2}px,${y + h / 2}px,${z}px) rotate(${turn}deg) translate(${-w / 2}px,${-h / 2}px)`), ...style }}>
      {children}
    </svg>
  );
}

/** A key that travels: an invisible real button above, the drawn cap below it. */
export function Key({ x, y, w, h, r, z0, z1, fill, label, pressed, onClick, children }: PrismProps & { x: number; y: number; label: string; pressed?: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <div className="key">
      <button type="button" className="hit leaf" aria-label={label} aria-pressed={pressed} onClick={onClick}
        style={{ width: w, height: h, borderRadius: r, ...at(`translate3d(${x}px,${y}px,${z1 + 1}px)`) }} />
      <div className="cap">
        <Prism {...{ x, y, w, h, r, z0, z1, fill }} />
        <Face x={x} y={y} w={w} h={h} z={z1}>{children}</Face>
      </div>
    </div>
  );
}

export function Screw({ x, y, r = 7, turn = 20 }: { x: number; y: number; r?: number; turn?: number }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <circle r={r + 1.6} fill="#000" opacity=".28" />
      <circle r={r} fill="#aeb3b6" />
      <path d={`M${-r} 0a${r} ${r} 0 0 1 ${2 * r} 0`} fill="#dfe2e4" />
      <circle r={r * 0.78} fill="#c3c7ca" />
      <g transform={`rotate(${turn})`}>
        <path d={`M0 ${-r * 0.5}L${r * 0.43} ${-r * 0.25}V${r * 0.25}L0 ${r * 0.5}L${-r * 0.43} ${r * 0.25}V${-r * 0.25}Z`} fill="#33383b" />
      </g>
    </g>
  );
}

const SEGMENTS = ['M3 0H17L13.5 4H6.5Z', 'M20 2V17L18 19L16 17V6Z', 'M20 23V38L16 34V23L18 21Z', 'M3 40H17L13.5 36H6.5Z', 'M0 23L2 21L4 23V34L0 38Z', 'M0 2L4 6V17L2 19L0 17Z', 'M3.4 20L6 18H14L16.6 20L14 22H6Z'];
const DIGITS = [0x3f, 0x06, 0x5b, 0x4f, 0x66, 0x6d, 0x7d, 0x07, 0x7f, 0x6f];
/** Right-aligned seven-segment number. `null` leaves only the unlit segments. */
export function Digits({ x, y, size, places, value }: { x: number; y: number; size: number; places: number; value: number | null }) {
  const text = value === null ? '' : String(Math.round(value));
  return (
    <g transform={`translate(${x} ${y}) scale(${size / 40}) skewX(-5)`}>
      {Array.from({ length: places }, (_, p) => {
        const mask = DIGITS[Number(text[text.length - places + p])] ?? 0;
        return SEGMENTS.map((d, s) => <path key={`${p}${s}`} d={d} transform={`translate(${p * 25} 0)`} className={mask & (1 << s) ? 'seg on' : 'seg'} />);
      })}
    </g>
  );
}

/** Printed strip on the desk that says what an object holds. */
export function Label({ x, y, children }: { x: number; y: number; children: ReactNode }) {
  return <div className="label leaf" style={at(`translate3d(${x}px,${y}px,1px)`)}>{children}</div>;
}

/** Masking tape marking the place of something that is not on the desk yet. */
export function Tape({ x, y, w, h, t = 13, children }: { x: number; y: number; w: number; h: number; t?: number; children?: ReactNode }) {
  const strip = (x1: number, y1: number, x2: number, y2: number, seed: number) => {
    const long = Math.hypot(x2 - x1, y2 - y1);
    const rag = (n: number) => ((seed * 7 + n * 5) % 4) - 1.5;
    return (
      <g key={seed} transform={`translate(${x1} ${y1}) rotate(${(Math.atan2(y2 - y1, x2 - x1) * 180) / Math.PI + (seed % 2 ? 0.25 : -0.2)})`}>
        <path className="tape" d={`M${rag(1)} ${-t / 2}H${long + rag(2)}L${long - 2 + rag(3)} ${-t / 6}L${long + 1 + rag(4)} ${t / 6}L${long + rag(5)} ${t / 2}H${rag(6)}L${2 + rag(7)} ${t / 5}L${rag(8)} ${-t / 7}Z`} />
      </g>
    );
  };
  return (
    <svg className="face leaf" width={w + 40} height={h + 40} viewBox={`-20 -20 ${w + 40} ${h + 40}`} aria-hidden="true" style={at(`translate3d(${x - 20}px,${y - 20}px,.6px)`)}>
      {strip(-9, 0, w + 7, 0, 1)}{strip(w, -8, w, h + 10, 2)}{strip(w + 9, h, -8, h, 3)}{strip(0, h + 8, 0, -10, 4)}
      {children}
    </svg>
  );
}
