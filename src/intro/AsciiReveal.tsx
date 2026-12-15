import { useEffect, useRef } from 'react';
import { CHARSET, cellSize } from './ascii';
import { PALETTES, readColor } from './variants';

const DURATION = 1000;

/** After the intro burns away, the page shows through a ring of ASCII embers growing from the centre. */
export function AsciiReveal({ onDone }: { onDone: () => void }) {
  const palette = PALETTES[readColor()];
  const ref = useRef<HTMLCanvasElement>(null);
  const done = useRef(onDone);
  done.current = onDone;

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      done.current();
      return;
    }
    const canvas = ref.current!;
    const W = window.innerWidth;
    const H = window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    const ctx = canvas.getContext('2d')!;
    ctx.scale(dpr, dpr);
    const cell = cellSize(W / H < 0.8) + 3;
    const cols = Math.ceil(W / cell);
    const rows = Math.ceil(H / cell);

    // Distance from the centre plus coarse noise, so the edge is ragged.
    const coarse = Array.from({ length: 64 }, () => Math.random());
    const noise = (x: number, y: number) => {
      const gx = (x / cols) * 7;
      const gy = (y / rows) * 7;
      const ix = Math.floor(gx);
      const iy = Math.floor(gy);
      const fx = gx - ix;
      const fy = gy - iy;
      const at = (a: number, b: number) => coarse[(a & 7) + (b & 7) * 8];
      const top = at(ix, iy) * (1 - fx) + at(ix + 1, iy) * fx;
      const bottom = at(ix, iy + 1) * (1 - fx) + at(ix + 1, iy + 1) * fx;
      return top * (1 - fy) + bottom * fy;
    };
    const field = new Float32Array(cols * rows);
    const maxD = Math.hypot(cols / 2, rows / 2);
    for (let y = 0; y < rows; y++)
      for (let x = 0; x < cols; x++)
        field[x + y * cols] = (Math.hypot(x - cols / 2, y - rows / 2) / maxD) * 0.8 + noise(x, y) * 0.2;

    const mask = document.createElement('canvas');
    mask.width = cols;
    mask.height = rows;
    const mctx = mask.getContext('2d')!;
    const img = mctx.createImageData(cols, rows);
    for (let i = 0; i < cols * rows; i++) img.data.set([7, 8, 11], i * 4);

    ctx.font = `700 ${cell}px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const start = performance.now();
    let raf = 0;
    const frame = (now: number) => {
      const p = Math.min(1, (now - start) / DURATION);
      const front = -0.12 + p * 1.25;
      const band = 0.09;
      for (let i = 0; i < field.length; i++) img.data[i * 4 + 3] = field[i] > front ? 255 : 0;
      mctx.putImageData(img, 0, 0);
      ctx.clearRect(0, 0, W, H);
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(mask, 0, 0, cols * cell, rows * cell);
      for (let y = 0; y < rows; y++)
        for (let x = 0; x < cols; x++) {
          const heat = 1 - Math.abs(field[x + y * cols] - front) / band;
          if (heat <= 0 || Math.random() > 0.85) continue;
          ctx.fillStyle = heat > 0.75 ? palette.ink : palette.asciiA;
          ctx.fillText(CHARSET[Math.min(CHARSET.length - 1, Math.floor(heat * CHARSET.length))], x * cell + cell / 2, y * cell + cell / 2);
        }
      if (p < 1) raf = requestAnimationFrame(frame);
      else done.current();
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, []);

  return <canvas ref={ref} className="intro-reveal" aria-hidden="true" />;
}
