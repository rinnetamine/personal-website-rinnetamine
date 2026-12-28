/** Where devices may lie on the desk, and which of them lie side by side. */
import { get, set, type DeskState, type GadgetId } from './store';

type Rect = [left: number, top: number, right: number, bottom: number];
export const WORLD = { w: 1920, h: 1200 };
/** Desk units in a millimetre. */
export const MM = 3;
/** In millimetres: side by side begins at the first distance, and ends beyond the second. */
export const NEAR = 30, APART = 40;
const ROOM = 5;

/** What a device covers, in millimetres from its middle: left, right, towards you, away from you. */
const straight = (id: GadgetId, s: DeskState): [number, number, number, number] => {
  switch (id) {
    case 'po33': return [30, 30, 62, 62];
    case 'camcorder': return [s.lid ? 118 : 39, 38, 76, 75];
    case 'flipper': return [50, 50, 20, 20];
    case 'switch': return [104, 104, 46, 46];
    case 'cybershot': return [45, 45, 30, 30];
    case 'psp': return [85, 85, 36, 36];
    case '3ds': return [67, 67, 70, s.open['3ds'] ? 76 : 6];
  }
};
/** The same for one that lies across the desk. */
const foot = (id: GadgetId, s: DeskState): [number, number, number, number] => {
  const [l, r, near, far] = straight(id, s), yaw = s.yaw[id] ?? 0;
  return yaw > 45 ? [far, near, l, r] : yaw < -45 ? [near, far, r, l] : [l, r, near, far];
};
const rect = (id: GadgetId, s: DeskState): Rect => {
  const [x, y] = s.at[id], [l, r, near, far] = foot(id, s);
  return [x - l * MM, y - far * MM, x + r * MM, y + near * MM];
};
/** Where a device lies, and how much it covers there, in desk units. */
export const covers = (id: GadgetId) => rect(id, get());
/** The lamp's foot and arm take the corner. */
const LAMP: Rect = [40, 60, 440, 270];

/** How far apart two devices are in millimetres, or Infinity when they only meet corner to corner. */
export function gap(a: GadgetId, b: GadgetId, s = get()) {
  const p = rect(a, s), q = rect(b, s);
  const x = Math.max(p[0] - q[2], q[0] - p[2]) / MM, y = Math.max(p[1] - q[3], q[1] - p[3]) / MM;
  return x > 0 && y > 0 ? Infinity : Math.max(0, x, y);
}

const clamp = (id: GadgetId, [x, y]: [number, number], s: DeskState): [number, number] => {
  const [l, r, near, far] = foot(id, s).map((v) => v * MM);
  return [Math.min(WORLD.w - r - 20, Math.max(l + 20, x)), Math.min(WORLD.h - near - 20, Math.max(far + 20, y))];
};
/** The shortest way that `p` can leave `q`. */
const push = (p: Rect, q: Rect): [number, number] | null => {
  const room = ROOM * MM, ways = [q[0] - p[2] - room, q[2] - p[0] + room, q[1] - p[3] - room, q[3] - p[1] + room];
  if (ways[0] >= 0 || ways[1] <= 0 || ways[2] >= 0 || ways[3] <= 0) return null;
  const i = ways.reduce((best, way, n) => (Math.abs(way) < Math.abs(ways[best]) ? n : best), 0);
  return i < 2 ? [ways[i], 0] : [0, ways[i]];
};

type At = DeskState['at'];
const moved = (at: At, id: GadgetId, x: number, y: number): At => ({ ...at, [id]: clamp(id, [x, y], get()) });
export const move = (id: GadgetId, x: number, y: number) => set({ at: moved(get().at, id, x, y) });

/** Puts a device down: it slides off whatever is in its way, and pushes the others where it has no room itself. */
export const drop = (id: GadgetId) => set({ at: settled(get().at, id), dragging: null });
/** Finds room again for a device that has just opened or turned. One that is held finds it when it is put down. */
export const fit = (id: GadgetId) => { if (get().dragging !== id) set({ at: settled(get().at, id) }); };
/** Moves a device by key. Where another one is in the way, it lands behind it. */
export function nudge(id: GadgetId, dx: number, dy: number) {
  const { at } = get(), [x, y] = at[id], far = Math.abs(dx + dy);
  for (let n = 1; n < 40; n++) {
    const next = settled(moved(at, id, x + dx * n, y + dy * n), id), gone = ((next[id][0] - x) * dx + (next[id][1] - y) * dy) / far;
    if (gone >= far * 0.6) { set({ at: next }); return; }
  }
}
/** Where everything lies once this device has been put down. */
function settled(at: At, id: GadgetId): At {
  const all = [id, ...(Object.keys(at) as GadgetId[]).filter((o) => o !== id)], lies = (a: GadgetId) => rect(a, { ...get(), at });
  const slide = (a: GadgetId, off: Rect) => { const way = push(lies(a), off), [x, y] = at[a]; if (way) at = moved(at, a, x + way[0], y + way[1]); return !!way; };
  at = moved(at, id, ...at[id]);
  for (let round = 0, clear = false; round < 24 && !clear; round++) {
    clear = true;
    all.forEach((a, i) => {
      if (slide(a, LAMP)) clear = false;
      for (const b of all.slice(0, i)) if (slide(b === id ? b : a, lies(b === id ? a : b))) { clear = false; slide(b === id ? a : b, lies(b === id ? b : a)); }
    });
  }
  // On a crowded desk pushing can go round in circles. Whatever still lies in another then takes the nearest free place.
  const blocked = (a: GadgetId) => [LAMP, ...all.filter((b) => b !== a).map(lies)].some((r) => push(lies(a), r));
  for (const a of all.reverse()) {
    const [x, y] = at[a];
    for (let n = 1; n < 1200 && blocked(a); n++) { const far = Math.sqrt(n) * 32; at = moved(at, a, x + Math.cos(n * 2.4) * far, y + Math.sin(n * 2.4) * far); }
  }
  return at;
}
