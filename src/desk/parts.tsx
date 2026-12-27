import { CSSProperties, KeyboardEvent, MouseEvent, PointerEvent, ReactNode, useRef } from 'react';

/** One sheet of a gadget, `z` pixels above its middle. `mat` sheets go dark with the lamp; `live` ones do not. */
export function Layer({ z, w, h, live, children }: { z: number; w: number; h: number; live?: boolean; children: ReactNode }) {
  return (
    <svg className={live ? 'layer' : 'layer mat'} width={w} height={h} viewBox={`0 0 ${w} ${h}`} style={{ transform: `translateZ(${z}px)` }} aria-hidden="true">
      {children}
    </svg>
  );
}

/** Acts on pointer down, so sound has no click delay. Keyboards and screen readers arrive as a click with no detail. */
export const press = (act: () => void) => ({
  onPointerDown: (e: PointerEvent) => {
    if (e.button === 0) act();
  },
  onClick: (e: MouseEvent) => {
    if (e.detail === 0) act();
  },
});

export const inert = (on: boolean) => (on ? ({ inert: '' } as object) : {});

type KeyProps = {
  x: number; y: number; w: number; h: number; label: string; act: () => void;
  tone?: 'white' | 'black' | 'orange'; tall?: number; pressed?: boolean; shortcut?: string; disabled?: boolean; children?: ReactNode;
};
/** A key cap on a stem: three side sheets and a top that travels down. */
export function Key({ x, y, w, h, label, act, tone = 'white', tall = 14, pressed, shortcut, disabled, children }: KeyProps) {
  return (
    <button type="button" className={`key ${tone}`} aria-label={label} aria-pressed={pressed} aria-keyshortcuts={shortcut} disabled={disabled}
      data-code={shortcut} style={{ left: x, top: y, width: w, height: h, '--tall': `${tall}px` } as CSSProperties} {...press(act)}>
      <span className="key-shadow mat" />
      <span className="key-cap">
        <span className="key-side mat" style={{ transform: `translateZ(${-tall * 0.66}px)` }} />
        <span className="key-side mat" style={{ transform: `translateZ(${-tall * 0.33}px)` }} />
        <span className="key-top mat">{children}</span>
      </span>
    </button>
  );
}

type KnobProps = { x: number; y: number; size: number; label: string; text: string; value: number; min: number; max: number; step?: number; onChange: (v: number) => void };
export function Knob({ x, y, size, label, text, value, min, max, step = 1, onChange }: KnobProps) {
  const drag = useRef<{ x: number; y: number; value: number } | null>(null);
  const put = (v: number) => {
    const next = Math.min(max, Math.max(min, Math.round(v / step) * step));
    if (next !== value) onChange(next);
  };
  const onKeyDown = (e: KeyboardEvent) => {
    const by: Record<string, number> = { ArrowUp: step, ArrowRight: step, ArrowDown: -step, ArrowLeft: -step, PageUp: step * 10, PageDown: -step * 10, Home: min - value, End: max - value };
    if (!(e.key in by)) return;
    e.preventDefault();
    put(value + by[e.key]);
  };
  const angle = -140 + (280 * (value - min)) / (max - min);
  return (
    <div className="knob" role="slider" tabIndex={0} aria-label={label} aria-valuemin={min} aria-valuemax={max} aria-valuenow={value} aria-valuetext={text}
      style={{ left: x, top: y, width: size, height: size }} onKeyDown={onKeyDown}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        drag.current = { x: e.clientX, y: e.clientY, value };
      }}
      onPointerMove={(e) => {
        const d = drag.current;
        if (d) put(d.value + ((e.clientX - d.x - (e.clientY - d.y)) / 170) * (max - min));
      }}
      onPointerUp={() => (drag.current = null)} onPointerCancel={() => (drag.current = null)}>
      <span className="knob-shadow mat" />
      {[4, 9, 14, 19].map((z) => (
        <span key={z} className="knob-side mat" style={{ transform: `translateZ(${z}px) rotate(${angle}deg)` }} />
      ))}
      <span className="knob-top mat" />
      <span className="knob-mark mat" style={{ transform: `translateZ(25px) rotate(${angle}deg)` }} />
    </div>
  );
}

export function Screw({ x, y, r = 6, turn = 20 }: { x: number; y: number; r?: number; turn?: number }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <circle r={r + 1.5} fill="#0004" />
      <circle r={r} fill="url(#metal)" stroke="#6d7276" strokeWidth=".6" />
      <g transform={`rotate(${turn})`} fill="#4b5054">
        <rect x={-r * 0.62} y={-r * 0.13} width={r * 1.24} height={r * 0.26} />
        <rect y={-r * 0.62} x={-r * 0.13} height={r * 1.24} width={r * 0.26} />
      </g>
    </g>
  );
}

// Seven-segment digits, in a box 10 wide and 18 high.
const SEGMENTS: [number, number][][] = [
  [[1.4, 0], [8.6, 0], [6.9, 1.8], [3.1, 1.8]],
  [[9.2, 0.6], [10, 1.4], [10, 8.2], [9.3, 8.7], [8.1, 7.6], [8.1, 1.9]],
  [[9.3, 9.3], [10, 9.8], [10, 16.6], [9.2, 17.4], [8.1, 16.1], [8.1, 10.4]],
  [[3.1, 16.2], [6.9, 16.2], [8.6, 18], [1.4, 18]],
  [[0.7, 9.3], [1.9, 10.4], [1.9, 16.1], [0.8, 17.4], [0, 16.6], [0, 9.8]],
  [[0.8, 0.6], [1.9, 1.9], [1.9, 7.6], [0.7, 8.7], [0, 8.2], [0, 1.4]],
  [[2.2, 8.1], [7.8, 8.1], [8.8, 9], [7.8, 9.9], [2.2, 9.9], [1.2, 9]],
];
const LIT: Record<string, number[]> = {
  0: [0, 1, 2, 3, 4, 5], 1: [1, 2], 2: [0, 1, 6, 4, 3], 3: [0, 1, 6, 2, 3], 4: [5, 6, 1, 2], 5: [0, 5, 6, 2, 3], 6: [0, 5, 4, 3, 2, 6], 7: [0, 1, 2],
  8: [0, 1, 2, 3, 4, 5, 6], 9: [0, 1, 2, 3, 5, 6], '-': [6],
};
export const digitShapes = (char: string) => SEGMENTS.map((points, i) => ({ points, on: LIT[char]?.includes(i) ?? false }));

/** LCD number. Unlit segments are always drawn. */
export const Digits = ({ x, y, size, text }: { x: number; y: number; size: number; text: string }) => (
  <g transform={`translate(${x} ${y}) scale(${size / 18})`}>
    {[...text].map((char, i) => (
      <g key={i} transform={`translate(${i * 13 + 1.6} 0) skewX(-5)`}>
        {digitShapes(char).map(({ points, on }, k) => (
          <polygon key={k} className={on ? 'seg on' : 'seg'} points={points.join(' ')} />
        ))}
      </g>
    ))}
  </g>
);
