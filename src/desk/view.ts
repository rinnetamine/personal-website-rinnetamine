import type { View } from './store';

/** Camera state that changes every frame, kept out of React. */
export const PERSPECTIVE = 1800;
export const TILT = 13;
/** How far a picked-up gadget hangs above the desk. */
export const RISE = 420;
export const WORLD = { w: 1920, h: 1200 };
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

/** Moves the desk so that x and y are its top left corner relative to the middle of the screen, without leaving it. */
export function panTo(x: number, y: number) {
  const roomX = Math.max(0, (WORLD.w * cam.k - cam.w) / 2), roomY = Math.max(0, (WORLD.h * cam.k - cam.h) / 2);
  cam.x = Math.min(roomX, Math.max(-roomX, x + (WORLD.w * cam.k) / 2)) - (WORLD.w * cam.k) / 2;
  cam.y = Math.min(roomY, Math.max(-roomY, y + (WORLD.h * cam.k) / 2)) - (WORLD.h * cam.k) / 2;
}
export const fitScreen = () => Object.assign(cam, { w: innerWidth, h: innerHeight, k: Math.max(innerWidth / WORLD.w, innerHeight / WORLD.h) });

const POSES: Record<View, [pitch: number, yaw: number]> = {
  front: [0, 0], back: [0, 180], top: [-80, 0], bottom: [80, 0], left: [0, 80], right: [0, -80],
};
/** Where the device in hand is heading. A drag moves it freely, a view button sets it. */
export const pose = { pitch: 0, yaw: 0, roll: 0 };
export const aim = (view: View, roll = pose.roll) => { [pose.pitch, pose.yaw] = POSES[view]; pose.roll = roll; };
