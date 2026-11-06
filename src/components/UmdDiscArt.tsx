import { useEffect, useId, useRef } from 'react';
import type { Project } from '../data/projects';
import { drawDiscLabel } from '../lib/art';

/**
 * Authentic PSP UMD (Universal Media Disc) cartridge:
 * White molded polycarbonate outer casing with corner ears, embossed PSP/UMD
 * micro-markings, circular recessed bezel, and the optical disc inside.
 */
export function UmdDiscArt({ project, size = 104 }: { project: Project; size?: number }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const uid = useId();

  useEffect(() => {
    const c = canvas.current;
    if (!c) return;
    const px = Math.round(size * 0.82 * Math.min(2, window.devicePixelRatio || 1));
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
      {/* Molded white polycarbonate UMD cartridge casing */}
      <svg className="umd__casing" viewBox="0 0 100 100" fill="none">
        <defs>
          <linearGradient id={`${uid}-shell`} x1="12" y1="6" x2="88" y2="94" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#ffffff" />
            <stop offset="48%" stopColor="#eef2f7" />
            <stop offset="85%" stopColor="#d8e0ea" />
            <stop offset="100%" stopColor="#c3cddb" />
          </linearGradient>
          <linearGradient id={`${uid}-rim`} x1="20" y1="15" x2="80" y2="85" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#cbd5e1" />
            <stop offset="50%" stopColor="#f8fafc" />
            <stop offset="100%" stopColor="#94a3b8" />
          </linearGradient>
        </defs>

        {/* Outer molded polycarbonate shell with characteristic UMD corner ears & squared lower flanges */}
        <path
          d="
            M 24 6
            L 76 6
            Q 83 6 88 12
            L 95 22
            Q 97 26 96 32
            A 46 46 0 0 1 95 72
            L 93 86
            Q 92 93 85 94
            L 66 96
            A 46 46 0 0 1 34 96
            L 15 94
            Q 8 93 7 86
            L 5 72
            A 46 46 0 0 1 4 32
            Q 3 26 5 22
            L 12 12
            Q 17 6 24 6
            Z
          "
          fill={`url(#${uid}-shell)`}
          stroke="#b6c2d2"
          strokeWidth="1.2"
        />

        {/* Molded outer contour groove line on the white plastic */}
        <path
          d="
            M 25 9.5
            L 75 9.5
            Q 81 9.5 85 14.5
            L 91.5 23.5
            A 43.5 43.5 0 0 1 91.5 72
            L 89.5 84.5
            Q 88.5 90 83 91
            L 17 91
            Q 11.5 90 10.5 84.5
            L 8.5 72
            A 43.5 43.5 0 0 1 8.5 23.5
            L 15 14.5
            Q 19 9.5 25 9.5
            Z
          "
          stroke="rgba(148, 163, 184, 0.55)"
          strokeWidth="0.8"
          fill="none"
        />

        {/* Top-left corner ear embossed orientation arrow & disc icon */}
        <polygon points="15,15 19,12 18,17" fill="#94a3b8" />
        <circle cx="13.5" cy="21" r="2.6" stroke="#94a3b8" strokeWidth="0.8" />
        <circle cx="13.5" cy="21" r="0.8" fill="#94a3b8" />

        {/* Top-right corner ear embossed PSP mark */}
        <text
          x="83"
          y="20"
           textAnchor="middle"
          fill="#8b9bb0"
          fontSize="4.6"
          fontWeight="800"
          letterSpacing="0.6"
          fontFamily="system-ui, sans-serif"
          transform="rotate(24 83 20)"
        >
          PSP
        </text>

        {/* Bottom corner mechanical alignment notches */}
        <rect x="12" y="84" width="5" height="2.4" rx="1" fill="#b8c4d4" />
        <rect x="83" y="84" width="5" height="2.4" rx="1" fill="#b8c4d4" />

        {/* Recessed circular window bezel holding the optical disc */}
        <circle cx="50" cy="51" r="41" fill="#1e2430" stroke={`url(#${uid}-rim)`} strokeWidth="2.2" />
        <circle cx="50" cy="51" r="39.5" stroke="rgba(15, 23, 42, 0.55)" strokeWidth="1" />
      </svg>

      {/* Spinning optical media disc inside the circular cartridge window */}
      <canvas ref={canvas} className="umd__label" />

      {/* Clear plastic window glare + molded center hub bridge */}
      <span className="umd__gloss" />
    </span>
  );
}
