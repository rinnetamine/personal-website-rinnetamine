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
/** What the sound buttons in the corner of the screen cover, wherever the view is moved. */
let panel: Rect | null = null;
/** How high a device stands, in millimetres. Seen from above and a little from the front, its top reaches further up the screen than its place on the desk. */
const TALL: Record<GadgetId, number> = { po33: 18, camcorder: 76, flipper: 26, switch: 14, cybershot: 56, psp: 19, '3ds': 30 };
const RISE = 0.34;
const obstacles = (id: GadgetId): Rect[] => (panel ? [LAMP, [panel[0], panel[1], panel[2], panel[3] + TALL[id] * RISE * MM]] : [LAMP]);

/** Whether a part of the desk lies open, not counting these devices. */
export const free = (part: Rect, but: GadgetId[]) => part[0] > 10 && part[1] > 10 && part[2] < WORLD.w - 10 && part[3] < WORLD.h - 10
  && ![...(panel ? [LAMP, panel] : [LAMP]), ...(Object.keys(get().at) as GadgetId[]).filter((id) => !but.includes(id)).map(covers)].some((r) => part[0] < r[2] && part[2] > r[0] && part[1] < r[3] && part[3] > r[1]);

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
const put = (at: At, id: GadgetId, x: number, y: number): At => ({ ...at, [id]: clamp(id, [x, y], get()) });
export const move = (id: GadgetId, x: number, y: number) => set({ at: put(get().at, id, x, y) });

/** Puts a device down: it slides off whatever is in its way, and pushes the others where it has no room itself. */
export const drop = (id: GadgetId) => set({ at: settled(get().at, id), dragging: null, moved: id });
/** Finds room again for a device that has just opened or turned. One that is held finds it when it is put down. */
export const fit = (id: GadgetId) => { if (get().dragging !== id) set({ at: settled(get().at, id) }); };
/** Keeps this part of the desk free, and moves away whatever lies there. */
export function keepFree(rect: Rect) {
  panel = rect;
  const { at, dragging } = get();
  if (!dragging) set({ at: settled(at, 'po33') });
}
/** Moves a device by key. Where another one is in the way, it lands behind it. */
export function nudge(id: GadgetId, dx: number, dy: number) {
  const { at } = get(), [x, y] = at[id], far = Math.abs(dx + dy);
  for (let n = 1; n < 40; n++) {
    const next = settled(put(at, id, x + dx * n, y + dy * n), id), gone = ((next[id][0] - x) * dx + (next[id][1] - y) * dy) / far;
    if (gone >= far * 0.6) { set({ at: next, moved: id }); return; }
  }
}
/** Where everything lies once this device has been put down. */
function settled(at: At, id: GadgetId): At {
  const all = [id, ...(Object.keys(at) as GadgetId[]).filter((o) => o !== id)], lies = (a: GadgetId) => rect(a, { ...get(), at });
  const slide = (a: GadgetId, off: Rect) => { const way = push(lies(a), off), [x, y] = at[a]; if (way) at = put(at, a, x + way[0], y + way[1]); return !!way; };
  at = put(at, id, ...at[id]);
  for (let round = 0, clear = false; round < 24 && !clear; round++) {
    clear = true;
    all.forEach((a, i) => {
      for (const off of obstacles(a)) if (slide(a, off)) clear = false;
      // Every other round the other one of the two makes way, so that a device between two others gets out.
      for (const b of all.slice(0, i)) { const [first, second] = b === id || round % 2 ? [b, a] : [a, b]; if (slide(first, lies(second))) { clear = false; slide(second, lies(first)); } }
    });
  }
  // On a crowded desk pushing can go round in circles. Then the device in hand keeps its place, and of the others, the largest first, each that lies in one before it takes the nearest free place.
  const size = (a: GadgetId) => { const [l, t, r, b] = lies(a); return (r - l) * (b - t); };
  const order = [id, ...all.slice(1).sort((a, b) => size(b) - size(a))], from = at;
  for (let tries = 0, i = 0; i < order.length; i++) {
    const a = order[i], [x, y] = at[a], blocked = () => [...obstacles(a), ...order.slice(0, i).map(lies)].some((r) => push(lies(a), r));
    let n = 1;
    for (; n < 1200 && blocked(); n++) { const far = Math.sqrt(n) * 32; at = put(at, a, x + Math.cos(n * 2.4) * far, y + Math.sin(n * 2.4) * far); }
    // No room is left for this one, so it chooses before the others and they start again.
    if (n === 1200 && i > 1 && tries++ < 9) { order.splice(1, 0, ...order.splice(i, 1)); at = from; i = -1; }
  }
  return at;
}
