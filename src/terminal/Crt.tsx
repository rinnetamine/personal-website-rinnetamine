import { useLayoutEffect, useRef, useState } from 'react';
import { createTube, glassOf, pageAt, type Glass } from './glass';
import { paint } from './paint';

interface Props {
  /** When this changes, the last picture fades out in the phosphor. */
  scene: string;
}

/**
 * The picture tube. It lies over the page and shows it bent, while the HTML below stays the real page:
 * under the pointer the page is moved so that the point shown there is also the point that is hit.
 */
export default function Crt({ scene }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const tube = useRef<ReturnType<typeof createTube>>(null);
  const keep = useRef(false);
  const [broken, setBroken] = useState(false);

  useLayoutEffect(() => { keep.current = true; }, [scene]);

  useLayoutEffect(() => {
    if (broken) return;
    keep.current = false;
    const screen = canvas.current!;
    const app = document.querySelector<HTMLElement>('.app')!;
    tube.current ??= createTube(screen);
    if (!tube.current) return setBroken(true);

    const still = matchMedia('(prefers-reduced-motion: reduce)');
    const flat = matchMedia('(max-width: 959px), (pointer: coarse)');
    const page = document.createElement('canvas').getContext('2d', { alpha: false })!;
    let glass: Glass;
    let shift: [number, number] = [0, 0];
    let pointer: [number, number] | null = null;
    let changed = true;
    let blink = '';
    let last = 0;
    let fading = -Infinity;
    let frame = 0;

    const follow = () => {
      if (pointer && glass.bend) {
        const [x, y] = pageAt(glass, ...pointer);
        // The glass is a little larger than the page: beside it, the edge of the page is hit.
        shift = [pointer[0] - Math.max(0, Math.min(x, glass.width - 1)), pointer[1] - Math.max(0, Math.min(y, glass.height - 1))];
      } else shift = [0, 0];
      app.style.transform = glass.bend ? `translate(${shift[0]}px, ${shift[1]}px)` : '';
    };
    const draw = (now: number) => {
      // Two fingers on a phone enlarge the page: then the real one below is sharper than its picture.
      const zoomed = flat.matches && (visualViewport?.scale ?? 1) > 1.05;
      screen.style.visibility = zoomed ? 'hidden' : '';
      if (zoomed) return;
      const cursor = document.querySelector('.screen:not(.under) .cursor');
      const lit = cursor ? getComputedStyle(cursor).opacity : '';
      if (lit !== blink) changed = true;
      if (!changed && (still.matches || now - last < 32)) return;
      last = now;
      const dpr = Math.min(devicePixelRatio, 2);
      if (changed) {
        changed = false;
        blink = lit;
        const [width, height] = [screen.clientWidth, screen.clientHeight];
        if (glass?.width !== width || glass.height !== height || !!glass.bend === flat.matches) {
          glass = glassOf(width, height, flat.matches);
          follow();
        }
        for (const c of [screen, page.canvas]) {
          if (c.width !== Math.round(width * dpr)) c.width = Math.round(width * dpr);
          if (c.height !== Math.round(height * dpr)) c.height = Math.round(height * dpr);
        }
        if (keep.current) {
          keep.current = false;
          tube.current!.keep();
          fading = now;
        }
        paint(page, app, dpr, shift);
        tube.current!.load(page.canvas);
      }
      const age = (now - fading) / 1000;
      tube.current!.draw(glass, dpr, still.matches ? 3 : (now / 1000) % 1000, still.matches || age > 0.6 ? 0 : 0.55 * Math.exp(-age * 5.5));
    };
    const loop = (now: number) => { draw(now); frame = requestAnimationFrame(loop); };

    const change = () => { changed = true; };
    const point = (e: PointerEvent) => { pointer = [e.clientX, e.clientY]; follow(); };
    const lost = () => setBroken(true);
    // The page's own movement under the pointer is no change.
    const watch = new MutationObserver((all) => { if (all.some((m) => m.target !== app)) changed = true; });
    watch.observe(app, { subtree: true, childList: true, characterData: true, attributes: true });
    const size = new ResizeObserver(change);
    size.observe(screen);
    const events = ['scroll', 'selectionchange', 'select', 'input', 'load', 'focusin', 'focusout', 'pointerover', 'pointerout'];
    events.forEach((name) => document.addEventListener(name, change, { capture: true, passive: true }));
    document.addEventListener('pointermove', point, true);
    document.addEventListener('pointerdown', point, true);
    screen.addEventListener('webglcontextlost', lost);
    document.fonts.ready.then(change);
    loop(performance.now());
    return () => {
      cancelAnimationFrame(frame);
      watch.disconnect();
      size.disconnect();
      events.forEach((name) => document.removeEventListener(name, change, true));
      document.removeEventListener('pointermove', point, true);
      document.removeEventListener('pointerdown', point, true);
      screen.removeEventListener('webglcontextlost', lost);
      app.style.transform = '';
    };
  }, [broken]);

  return broken ? null : <canvas ref={canvas} className="crt" aria-hidden="true" />;
}
