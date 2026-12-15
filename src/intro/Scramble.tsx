import { useEffect, useRef, useState, type ElementType } from 'react';
import { CHARSET } from './ascii';

const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const BAND = 0.3; // share of the text that is noise at any moment

/**
 * Text that decodes out of ASCII noise, left to right, while `on` is true,
 * and breaks back into noise when it turns false. A new `replay` value runs it again.
 */
export function Scramble({
  text,
  on = true,
  replay = 0,
  as: Tag = 'span',
  className,
  duration = 700,
}: {
  text: string;
  on?: boolean;
  replay?: number;
  as?: ElementType;
  className?: string;
  duration?: number;
}) {
  const [p, setP] = useState(() => (reducedMotion() ? 1 : 0));
  const pRef = useRef(p);

  useEffect(() => {
    if (reducedMotion()) {
      setP(1);
      return;
    }
    const target = on ? 1 : 0;
    if (on && replay) pRef.current = 0;
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const step = (now - last) / (on ? duration : duration * 0.5);
      last = now;
      pRef.current = on ? Math.min(1, pRef.current + step) : Math.max(0, pRef.current - step);
      setP(pRef.current);
      if (pRef.current !== target) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [on, replay, duration]);

  const front = p * (1 + BAND);
  const n = Math.max(1, text.length - 1);
  return (
    <Tag className={className}>
      <span className="visually-hidden">{text}</span>
      <span aria-hidden="true">
        {[...text].map((ch, i) => {
          const pos = i / n;
          if (ch === ' ' || p >= 1 || pos < front - BAND) return ch;
          if (pos < front)
            return (
              <span key={i} className="scr is-noise" data-g={CHARSET[Math.floor(Math.random() * CHARSET.length)]}>
                {ch}
              </span>
            );
          return (
            <span key={i} className="scr is-off">
              {ch}
            </span>
          );
        })}
      </span>
    </Tag>
  );
}
