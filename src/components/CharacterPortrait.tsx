import { useEffect, useRef, useState } from 'react';

interface CharacterPortraitProps {
  variant?: 'profile' | 'front';
}

/**
 * Renders the beaded circular medallion frame and superimposes the painterly
 * watercolor-and-ink illustration of Artjoms Dvils (with edge-connected
 * background removal so the scythe blade, wingtips, and chunky crimson boots
 * break out in front of the beaded medallion border).
 */
export function CharacterPortrait({ variant = 'profile' }: CharacterPortraitProps) {
  const [dataUrl, setDataUrl] = useState<string | null>(null);
  const cache = useRef<Record<string, string>>({});

  const src = variant === 'front' ? '/artjoms-character-front.jpg' : '/artjoms-character.jpg';

  useEffect(() => {
    if (cache.current[src]) {
      setDataUrl(cache.current[src]);
      return;
    }

    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      const w = img.naturalWidth;
      const h = img.naturalHeight;
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      ctx.drawImage(img, 0, 0);
      const imgData = ctx.getImageData(0, 0, w, h);
      const data = imgData.data;

      // Sample top-left corner cream background color
      const bgR = data[0];
      const bgG = data[1];
      const bgB = data[2];

      // Flood-fill from outer edges so only exterior parchment background becomes transparent
      // while interior highlights (eyes, bone shaft, glasses) stay 100% opaque
      const visited = new Uint8Array(w * h);
      const queue = new Int32Array(w * h);
      let head = 0;
      let tail = 0;

      const push = (x: number, y: number) => {
        const idx = y * w + x;
        if (visited[idx]) return;
        visited[idx] = 1;
        queue[tail++] = idx;
      };

      for (let x = 0; x < w; x++) {
        push(x, 0);
        push(x, h - 1);
      }
      for (let y = 1; y < h - 1; y++) {
        push(0, y);
        push(w - 1, y);
      }

      const TOL = 36;
      const SOFT = 54;

      while (head < tail) {
        const idx = queue[head++];
        const p = idx * 4;
        const dr = data[p] - bgR;
        const dg = data[p + 1] - bgG;
        const db = data[p + 2] - bgB;
        const dist = Math.sqrt(dr * dr + dg * dg + db * db);

        if (dist <= SOFT) {
          if (dist <= TOL) {
            data[p + 3] = 0;
          } else {
            // Smooth feathered anti-aliased ink edge
            data[p + 3] = Math.round(((dist - TOL) / (SOFT - TOL)) * 255);
          }

          if (dist <= TOL + 8) {
            const x = idx % w;
            const y = (idx / w) | 0;
            if (x > 0) push(x - 1, y);
            if (x < w - 1) push(x + 1, y);
            if (y > 0) push(x, y - 1);
            if (y < h - 1) push(x, y + 1);
          }
        }
      }

      ctx.putImageData(imgData, 0, 0);
      const url = canvas.toDataURL('image/png');
      cache.current[src] = url;
      setDataUrl(url);
    };
    img.src = src;
  }, [src]);

  // 36 sculpted beads around the circular medallion frame (cx=230, cy=235, r=164)
  const beads = Array.from({ length: 36 }, (_, i) => {
    const angle = (i / 36) * Math.PI * 2;
    return {
      cx: 230 + Math.cos(angle) * 164,
      cy: 235 + Math.sin(angle) * 164,
    };
  });

  return (
    <svg
      className="hero-medallion-svg"
      viewBox="0 0 460 450"
      role="img"
      aria-label="Artjoms Dvils — Winged Techno-Artificer with curly dark hair, glasses, demon horns, crescent dragon scythe, and crimson boots"
    >
      <defs>
        <radialGradient id="medallion-bg" cx="50%" cy="48%" r="52%">
          <stop offset="0%" stopColor="#efe4ce" />
          <stop offset="68%" stopColor="#d8c6a8" />
          <stop offset="100%" stopColor="#b59d79" />
        </radialGradient>

        <linearGradient id="iron-rim" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#8c7b65" />
          <stop offset="50%" stopColor="#4f4335" />
          <stop offset="100%" stopColor="#2b231b" />
        </linearGradient>
      </defs>

      {/* 1. Beaded Circular Medallion Frame Behind Character */}
      <g className="medallion-ring">
        <circle cx="230" cy="239" r="177" fill="rgba(28, 16, 6, 0.38)" />
        <circle cx="230" cy="235" r="176" fill="url(#iron-rim)" stroke="#23170d" strokeWidth="2.5" />
        <circle cx="230" cy="235" r="152" fill="url(#medallion-bg)" stroke="#23170d" strokeWidth="2.5" />

        {beads.map((b, idx) => (
          <g key={idx}>
            <circle cx={b.cx} cy={b.cy} r="7.2" fill="#9c8b74" stroke="#23170d" strokeWidth="1.6" />
            <circle cx={b.cx - 2} cy={b.cy - 2} r="2.2" fill="#e7dac6" />
          </g>
        ))}

        {/* Subtle smoky watercolor wash inside the medallion */}
        <path
          d="M112 292 Q98 250 136 235 Q156 200 196 220 Q256 190 295 230 Q342 240 332 292 Z"
          fill="rgba(148, 130, 106, 0.25)"
        />
      </g>

      {/* 2. Cutout Character Illustration Breaking Out of the Medallion Ring */}
      {dataUrl && (
        <image
          href={dataUrl}
          x="-6"
          y="10"
          width="472"
          height="442"
          preserveAspectRatio="xMidYMid meet"
          style={{ filter: 'drop-shadow(0 8px 12px rgba(24, 14, 5, 0.38))' }}
        />
      )}
    </svg>
  );
}
