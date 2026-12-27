/** Icosahedron and the little matrix maths needed to roll it. Vectors are x right, y down, z towards the viewer. */
export type Vec = [number, number, number];
export type Mat = [Vec, Vec, Vec];

const add = (a: Vec, b: Vec): Vec => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const sub = (a: Vec, b: Vec): Vec => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const scale = (a: Vec, k: number): Vec => [a[0] * k, a[1] * k, a[2] * k];
export const dot = (a: Vec, b: Vec) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: Vec, b: Vec): Vec => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a: Vec) => scale(a, 1 / Math.hypot(...a));

export const apply = (m: Mat, v: Vec): Vec => [dot(m[0], v), dot(m[1], v), dot(m[2], v)];
export const mul = (a: Mat, b: Mat): Mat => {
  const column = (i: number): Vec => [b[0][i], b[1][i], b[2][i]];
  return a.map((row) => [dot(row, column(0)), dot(row, column(1)), dot(row, column(2))]) as Mat;
};
export const turn = (axis: Vec, angle: number): Mat => {
  const [x, y, z] = axis;
  const c = Math.cos(angle), s = Math.sin(angle), t = 1 - c;
  return [
    [t * x * x + c, t * x * y - s * z, t * x * z + s * y],
    [t * x * y + s * z, t * y * y + c, t * y * z - s * x],
    [t * x * z - s * y, t * y * z + s * x, t * z * z + c],
  ];
};

const PHI = (1 + Math.sqrt(5)) / 2;
const CORNERS = ([[0, 1, PHI], [1, PHI, 0], [PHI, 0, 1]] as Vec[]).flatMap(([x, y, z]) =>
  [1, -1].flatMap((a) => [1, -1].map((b): Vec => (x === 0 ? [0, a * y, b * z] : y === 0 ? [a * x, 0, b * z] : [a * x, b * y, 0]))),
).map(unit);

export interface Face { number: number; centre: Vec; up: Vec; right: Vec }
export const FACES: Face[] = [];
for (let a = 0; a < 12; a++) for (let b = a + 1; b < 12; b++) for (let c = b + 1; c < 12; c++) {
  const near = (i: number, j: number) => dot(CORNERS[i], CORNERS[j]) > 0.4;
  if (!near(a, b) || !near(b, c) || !near(a, c)) continue;
  const centre = scale(add(add(CORNERS[a], CORNERS[b]), CORNERS[c]), 1 / 3);
  const up = sub(CORNERS[a], centre);
  FACES.push({ number: 0, centre, up, right: cross(up, unit(centre)) });
}
// Opposite faces add up to 21, as on any d20.
let count = 1;
for (const face of FACES) if (!face.number) {
  face.number = count % 2 ? count : 21 - count;
  FACES.find((other) => dot(other.centre, face.centre) < -0.6)!.number = 21 - face.number;
  count++;
}

/** Orientation that shows a number upright, facing the viewer. */
export const showing = (number: number): Mat => {
  const face = FACES.find((f) => f.number === number)!;
  return [unit(face.right), scale(unit(face.up), -1), unit(face.centre)];
};
