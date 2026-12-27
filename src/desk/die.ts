// The d20 as real geometry, turned and flattened to SVG points by hand.
export type Vec = [number, number, number];
export type Mat = [Vec, Vec, Vec];

export const dot = (a: Vec, b: Vec) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: Vec, b: Vec): Vec => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const scale = (a: Vec, k: number): Vec => [a[0] * k, a[1] * k, a[2] * k];
const add = (...v: Vec[]): Vec => [0, 1, 2].map((i) => v.reduce((s, a) => s + a[i], 0)) as Vec;
export const unit = (a: Vec) => scale(a, 1 / (Math.hypot(...a) || 1));
export const apply = (m: Mat, v: Vec): Vec => [dot(m[0], v), dot(m[1], v), dot(m[2], v)];

export function turn(m: Mat, axis: Vec, angle: number): Mat {
  const [x, y, z] = unit(axis);
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  const t = 1 - c;
  const r: Mat = [[t * x * x + c, t * x * y - s * z, t * x * z + s * y], [t * x * y + s * z, t * y * y + c, t * y * z - s * x], [t * x * z - s * y, t * y * z + s * x, t * z * z + c]];
  const columns = [0, 1, 2].map((i) => apply(r, [m[0][i], m[1][i], m[2][i]]));
  return [0, 1, 2].map((i) => columns.map((col) => col[i])) as Mat;
}

const G = (1 + Math.sqrt(5)) / 2;
const corners = ([[0, 1, G], [0, -1, G], [0, 1, -G], [0, -1, -G], [1, G, 0], [-1, G, 0], [1, -G, 0], [-1, -G, 0], [G, 0, 1], [-G, 0, 1], [G, 0, -1], [-G, 0, -1]] as Vec[]).map(unit);
export type Face = { points: Vec[]; middle: Vec; normal: Vec; up: Vec; right: Vec; value: number };
const near = (a: Vec, b: Vec) => Math.abs(dot(a, b) - 1 / Math.sqrt(5)) < 0.01;

export const FACES: Face[] = [];
for (let a = 0; a < 12; a++) for (let b = a + 1; b < 12; b++) for (let c = b + 1; c < 12; c++) {
  if (!near(corners[a], corners[b]) || !near(corners[b], corners[c]) || !near(corners[a], corners[c])) continue;
  const points = [corners[a], corners[b], corners[c]];
  const middle = scale(add(...points), 1 / 3);
  const normal = unit(middle);
  const up = unit(add(points[0], scale(middle, -1)));
  FACES.push({ points, middle, normal, up, right: cross(normal, up), value: 0 });
}
// Opposite faces add up to 21, as on a real d20.
[1, 14, 9, 17, 6, 19, 3, 16, 8, 11].forEach((value) => {
  const face = FACES.find((f) => !f.value)!;
  face.value = value;
  FACES.find((f) => dot(f.normal, face.normal) < -0.99)!.value = 21 - value;
});

export const topFace = (m: Mat) => FACES.reduce((best, f) => (apply(m, f.normal)[2] > apply(m, best.normal)[2] ? f : best));

/** Axis and angle that bring a face flat to the viewer. */
export function levelling(m: Mat, face: Face) {
  const n = apply(m, face.normal);
  return { axis: cross(n, [0, 0, 1]), angle: Math.acos(Math.min(1, n[2])) };
}

const IDENTITY: Mat = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
/** Lies flat with the given number up and upright. */
export function resting(value: number): Mat {
  const face = FACES.find((f) => f.value === value)!;
  const { axis, angle } = levelling(IDENTITY, face);
  const flat = turn(IDENTITY, axis, angle);
  const up = apply(flat, face.up);
  return turn(flat, [0, 0, 1], -Math.PI / 2 - Math.atan2(up[1], up[0]));
}
