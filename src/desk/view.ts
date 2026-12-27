/** Camera state that changes every frame, kept out of React. */
export const PERSPECTIVE = 1800;
export const TILT = 13;
/** How far a picked-up gadget hangs above the desk. */
export const RISE = 420;
export const WORLD = { w: 1600, h: 1000 };
export const LIGHT = { x: 352, y: 218, height: 250 };

export const cam = { k: 1, x: 0, y: 0, w: 0, h: 0, rx: 0, ry: 0 };

export const reduced = matchMedia('(prefers-reduced-motion: reduce)');

const frames = new Set<(now: number) => void>();
export const onFrame = (fn: (now: number) => void) => {
  frames.add(fn);
  return () => void frames.delete(fn);
};
export const runFrame = (now: number) => frames.forEach((fn) => fn(now));

/** Shadow offset per unit of height for something at a point on the desk. */
export const shadowAt = (x: number, y: number) => ({
  x: Math.max(-1.3, Math.min(1.3, (x - LIGHT.x) / LIGHT.height)),
  y: Math.max(-1.3, Math.min(1.3, (y - LIGHT.y) / LIGHT.height)),
});

export const toWorld = (clientX: number, clientY: number) => ({
  x: (clientX - cam.w / 2 - cam.x) / cam.k,
  y: (clientY - cam.h / 2 - cam.y) / cam.k,
});
