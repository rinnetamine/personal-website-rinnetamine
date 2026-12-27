import { useRef } from 'react';
import { vars } from './parts';

/** Drag up or down, scroll, or use the arrow keys. */
export function Knob({ x, y, size, label, value, min, max, step, text, onChange }: {
  x: number; y: number; size: number; label: string; value: number; min: number; max: number; step: number; text: string; onChange: (value: number) => void;
}) {
  const drag = useRef<{ y: number; x: number; value: number } | null>(null);
  const clamp = (v: number) => Math.min(max, Math.max(min, Math.round(v / step) * step));
  const angle = -140 + ((value - min) / (max - min)) * 280;
  return (
    <div className="knob" role="slider" tabIndex={0} aria-label={label} aria-valuemin={min} aria-valuemax={max} aria-valuenow={value} aria-valuetext={text}
      style={{ left: x - size / 2, top: y - size / 2, width: size, height: size, ...vars({ '--turn': `${angle}deg` }) }}
      onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); drag.current = { x: e.clientX, y: e.clientY, value }; }}
      onPointerMove={(e) => {
        const from = drag.current;
        if (from) onChange(clamp(from.value + ((from.y - e.clientY + e.clientX - from.x) / 170) * (max - min)));
      }}
      onPointerUp={() => { drag.current = null; }} onPointerCancel={() => { drag.current = null; }}
      onWheel={(e) => onChange(clamp(value - Math.sign(e.deltaY) * Math.max(step, (max - min) / 50)))}
      onKeyDown={(e) => {
        const by = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1, PageUp: 10, PageDown: -10 }[e.key];
        if (e.key === 'Home') onChange(min);
        else if (e.key === 'End') onChange(max);
        else if (by) onChange(clamp(value + by * Math.max(step, (max - min) / 100)));
        else return;
        e.preventDefault();
      }}>
      <i className="cast" />
      {[4, 9, 14, 19, 24].map((z) => <i key={z} className="skirt mat" style={{ transform: `translateZ(${z}px)` }} />)}
      <i className="face mat" /><i className="mark mat"><b /></i>
    </div>
  );
}
