import { useEffect, useRef } from 'react';

interface MatrixTransitionProps {
  /** Increments each time a tab switch occurs. */
  triggerKey: number;
  /** Called once the Matrix rain has covered the screen so the underlying page can swap. */
  onMidpoint: () => void;
  /** Called when the Matrix wipe finishes exiting the screen. */
  onComplete: () => void;
}

const GLYPHS =
  'ｱｲｳｴｵｶｷｸｹｺｻｼｽｾｿﾀﾁﾂﾃﾄﾅﾆﾇﾈﾉﾊﾋﾌﾍﾎﾏﾐﾑﾒﾓﾔﾕﾖﾗﾘﾙﾚﾛﾜﾝ0123456789ABCDEF<>/*+=-:;#@%&d20UMDPSP';

/**
 * Full-screen Matrix digital rain wipe transition:
 * Glowing green code on a black background cascades down to cover the old page,
 * swaps the active scene at midpoint, and sweeps off the bottom to reveal the new page.
 */
export function MatrixTransition({ triggerKey, onMidpoint, onComplete }: MatrixTransitionProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const callbacksRef = useRef({ onMidpoint, onComplete });
  callbacksRef.current = { onMidpoint, onComplete };

  useEffect(() => {
    if (triggerKey === 0) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = window.innerWidth;
    const h = window.innerHeight;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    ctx.scale(dpr, dpr);

    const fontSize = 18;
    const cols = Math.ceil(w / fontSize);

    // Each column has a staggered lead offset & speed for an organic jagged Matrix wave
    const colOffset = Array.from({ length: cols }, () => Math.random() * 0.22);
    const colSpeed = Array.from({ length: cols }, () => 0.9 + Math.random() * 0.35);
    const rows = Math.ceil(h / fontSize) + 4;

    // Pre-populate glyph grid and mutate random cells each frame
    const grid: string[][] = Array.from({ length: cols }, () =>
      Array.from({ length: rows }, () => GLYPHS[Math.floor(Math.random() * GLYPHS.length)]),
    );

    const TOTAL_MS = 1150;
    const MID_MS = 460;
    const start = performance.now();
    let midFired = false;
    let raf = 0;

    const tick = (now: number) => {
      const elapsed = now - start;
      const p = Math.min(1, elapsed / TOTAL_MS);

      if (!midFired && elapsed >= MID_MS) {
        midFired = true;
        callbacksRef.current.onMidpoint();
      }

      ctx.clearRect(0, 0, w, h);

      // Flicker random characters for living digital rain feel
      for (let i = 0; i < cols * 2; i++) {
        const cx = Math.floor(Math.random() * cols);
        const ry = Math.floor(Math.random() * rows);
        grid[cx][ry] = GLYPHS[Math.floor(Math.random() * GLYPHS.length)];
      }

      ctx.font = `700 ${fontSize}px "Courier New", ui-monospace, monospace`;
      ctx.textBaseline = 'top';

      for (let c = 0; c < cols; c++) {
        const x = c * fontSize;
        const off = colOffset[c];
        const spd = colSpeed[c];

        // Leading bottom edge of the falling Matrix curtain for this column (0 -> h * 1.35)
        const enterProgress = Math.max(0, Math.min(1, ((p / 0.46) - off * 0.6) * spd));
        const headY = enterProgress * (h + fontSize * 6);

        // Trailing top edge of the Matrix curtain that sweeps down in the second half (0 -> h * 1.25)
        const exitProgress = p < 0.42 ? 0 : Math.max(0, Math.min(1, (((p - 0.42) / 0.58) - off * 0.55) * spd));
        const tailY = exitProgress * (h + fontSize * 8);

        if (headY <= tailY) continue;

        // Solid pitch-black background band between tailY and headY for this column
        const bandTop = Math.max(0, tailY);
        const bandBottom = Math.min(h, headY);
        if (bandBottom > bandTop) {
          ctx.fillStyle = 'rgba(2, 6, 3, 0.97)';
          ctx.fillRect(x, bandTop, fontSize + 1, bandBottom - bandTop);
        }

        // Draw falling green glyphs inside [tailY, headY]
        const startRow = Math.max(0, Math.floor(tailY / fontSize) - 1);
        const endRow = Math.min(rows - 1, Math.floor(headY / fontSize));

        for (let r = startRow; r <= endRow; r++) {
          const y = r * fontSize;
          const distFromHead = headY - y;
          const distFromTail = y - tailY;

          // Fade near the trailing top edge
          const tailAlpha = Math.min(1, Math.max(0, distFromTail / (fontSize * 5)));
          if (tailAlpha <= 0.02) continue;

          const ch = grid[c][r];

          if (distFromHead < fontSize * 1.4) {
            // Bright white-green leading Matrix glyph
            ctx.shadowColor = '#4ade80';
            ctx.shadowBlur = 12;
            ctx.fillStyle = `rgba(220, 252, 231, ${tailAlpha})`;
          } else if (distFromHead < fontSize * 4.5) {
            // Neon Matrix green near the front
            ctx.shadowColor = '#00ff66';
            ctx.shadowBlur = 8;
            ctx.fillStyle = `rgba(0, 255, 102, ${tailAlpha * 0.95})`;
          } else {
            // Classic phosphor green body with subtle vertical shimmer
            ctx.shadowBlur = 0;
            const pulse = 0.55 + 0.4 * Math.sin(r * 0.7 + c * 1.3 + elapsed * 0.018);
            ctx.fillStyle = `rgba(16, 185, 80, ${tailAlpha * pulse})`;
          }

          ctx.fillText(ch, x + 2, y);
        }
      }

      ctx.shadowBlur = 0;

      if (p < 1) {
        raf = requestAnimationFrame(tick);
      } else {
        ctx.clearRect(0, 0, w, h);
        callbacksRef.current.onComplete();
      }
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [triggerKey]);

  if (triggerKey === 0) return null;

  return <canvas ref={canvasRef} className="matrix-transition" aria-hidden="true" />;
}
