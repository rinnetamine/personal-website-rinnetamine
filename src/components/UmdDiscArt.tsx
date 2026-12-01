import { useEffect, useId, useRef } from 'react';
import type { Project } from '../data/projects';
import { drawDiscLabel } from '../lib/art';

/**
 * PSP UMD (Universal Media Disc) cartridge, label side up:
 * white shell with a round top and a square, rounded-corner bottom,
 * and a round window showing the printed disc inside.
 */
export function UmdDiscArt({ project, size = 104 }: { project: Project; size?: number }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const uid = useId();

  useEffect(() => {
    const c = canvas.current;
    if (!c) return;
    const px = Math.round(size * 0.86 * Math.min(2, window.devicePixelRatio || 1));
    c.width = px;
    c.height = px;
    drawDiscLabel(c.getContext('2d')!, project, px);
  }, [project, size]);

  return (
    <span
      className="umd"
      style={{ '--umd-size': `${size}px`, '--umd-color': project.color } as React.CSSProperties}
      aria-hidden="true"
    >
      <svg className="umd__casing" viewBox="0 0 100 100" fill="none">
        <defs>
          <linearGradient id={`${uid}-shell`} x1="10" y1="0" x2="90" y2="100" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#ffffff" />
            <stop offset="55%" stopColor="#eef1f5" />
            <stop offset="100%" stopColor="#d3dae4" />
          </linearGradient>
          {/* Recess around the window: shadowed at the top, catching light at the bottom */}
          <linearGradient id={`${uid}-recess`} x1="0" y1="6" x2="0" y2="93" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#8492a6" />
            <stop offset="100%" stopColor="#ffffff" />
          </linearGradient>
          <linearGradient id={`${uid}-edge`} x1="0" y1="0" x2="0" y2="100" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#ffffff" stopOpacity="1" />
            <stop offset="60%" stopColor="#ffffff" stopOpacity="0" />
          </linearGradient>
        </defs>

        {/* Shell: semicircular top around the disc, straight sides, rounded square bottom */}
        <path
          d="M 2 49.5 A 48 48 0 0 1 98 49.5 L 98 91.5 Q 98 99.5 90 99.5 L 10 99.5 Q 2 99.5 2 91.5 Z"
          fill={`url(#${uid}-shell)`}
          stroke="#b6c2d2"
          strokeWidth="0.8"
        />
        {/* Polished top edge highlight */}
        <path
          d="M 3.5 49.5 A 46.5 46.5 0 0 1 96.5 49.5"
          stroke={`url(#${uid}-edge)`}
          strokeWidth="1"
        />

        {/* Embossed PSP mark (bottom left) and handheld icon (bottom right) */}
        <text
          x="7"
          y="96"
          fill="#a3afc0"
          fontSize="5"
          fontWeight="300"
          letterSpacing="1"
          fontFamily="system-ui, sans-serif"
        >
          PSP
        </text>
        <rect x="85" y="92" width="8" height="4" rx="2" fill="#a3afc0" />

        {/* Recessed round window around the disc */}
        <circle cx="50" cy="49.5" r="44.2" fill="#c9d1dc" stroke={`url(#${uid}-recess)`} strokeWidth="1.4" />
      </svg>

      {/* Printed disc seen through the window */}
      <canvas ref={canvas} className="umd__label" />

      {/* Clear plastic glare over the window */}
      <span className="umd__gloss" />
    </span>
  );
}
