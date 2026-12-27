import { BAYER, clamp, hash, mix, ramp, read, smooth, type Frame, type Pixels } from './pixels';
import { OPEN_AT, R, project, type View } from './tower';

const HIDE = ramp('ink', 'wood1', 'wood1', 'wood2', 'blood', 'blood', 'gold1', 'gold2');
const BELLY = ramp('wood1', 'wood2', 'parch1', 'parch2', 'parch3');
const SPINE = ramp('wood2', 'gold1', 'gold2', 'gold3');
const EMBER = ramp('gold4', 'gold3', 'gold2', 'gold1', 'wood3');

const STEP = 1.6;
/** Seconds after being freed: the eye opens, he gets up, and at last he is out of sight. */
const STIR = 1.1;
export const GONE = 7;

/** Joints as [across, world row, depth, girth]. Depth runs from R nearest to us to -R at the back wall. */
type Joint = [number, number, number, number];
/** Asleep: tail out of the window, haunches to the right, neck folded over so the chin lies on the paws. */
const SLEEP: Joint[] = [
  [122, 276, 30, 1.2], [132, 256, 32, 2.6], [128, 232, 34, 4], [130, 208, 34, 5.2], [122, 188, 34, 6.4], [108, 181, 36, 7.6], [94, 196, 38, 9.5], [90, 232, 36, 13],
  [86, 250, 14, 22], [66, 236, -14, 38], [42, 228, -30, 44], [14, 224, -34, 43], [-14, 224, -26, 41], [-42, 210, -8, 31], [-56, 206, 18, 23], [-44, 222, 44, 19], [-24, 238, 58, 16], [-14, 247, 66, 14],
];
/** In the air, measured from the chest, which is the 13th joint: nose to the left. */
const FLY: [number, number][] = [
  [252, 4], [232, 6], [212, 6], [192, 4], [172, 2], [153, 1], [135, 1], [117, 3], [99, 6], [76, 8], [50, 8], [24, 5], [0, 0], [-24, -13], [-42, -27], [-58, -38], [-74, -42], [-88, -41],
];
const CHEST = 12;
/** Legs: the same joints asleep and in the air. The far pair only shows once he is up. */
const LEGS: { sleep: Joint[]; fly: [number, number][]; near: boolean }[] = [
  { near: true, sleep: [[68, 246, 18, 30], [48, 248, 36, 24], [36, 264, 44, 15], [60, 275, 48, 10], [42, 279, 56, 9]], fly: [[70, 14], [82, 32], [100, 38], [116, 48], [124, 58]] },
  { near: true, sleep: [[-4, 244, 10, 19], [16, 262, 34, 13], [4, 276, 54, 9], [-8, 279, 62, 8], [-20, 279, 66, 7]], fly: [[2, 12], [8, 34], [-6, 46], [-18, 54], [-24, 62]] },
  { near: false, sleep: [[66, 244, -20, 25], [56, 256, -20, 16], [50, 262, -20, 11], [48, 270, -20, 8], [44, 274, -20, 7]], fly: [[60, 14], [66, 34], [84, 42], [98, 54], [104, 64]] },
  { near: false, sleep: [[-10, 244, -20, 18], [-6, 256, -20, 12], [-4, 262, -20, 9], [-4, 270, -20, 7], [-4, 274, -20, 6]], fly: [[-10, 12], [-10, 32], [-26, 40], [-38, 46], [-44, 54]] },
];
/** Where the chest goes: out over the sill, a few beats on the spot in front of the moon, then away. */
const WAY: [number, number, number, number, number][] = [
  // seconds, across, world row, depth, pitch in degrees
  [0, -14, 226, 20, 0], [0.8, -26, 200, 120, 20], [1.6, -56, 186, 160, 14], [3.2, -72, 178, 165, 8], [4, -110, 170, 165, 18], [4.8, -260, 110, 170, 28], [6, -720, -110, 170, 28],
];

const spline = (points: readonly (readonly number[])[], t: number) => {
  const i = Math.min(points.length - 2, Math.floor(t));
  const f = t - i;
  const [a, b, c, d] = [points[Math.max(0, i - 1)], points[i], points[i + 1], points[Math.min(points.length - 1, i + 2)]];
  return b.map((p, k) => 0.5 * (2 * p + (c[k] - a[k]) * f + (2 * a[k] - 5 * p + 4 * c[k] - d[k]) * f * f + (3 * p - a[k] - 3 * c[k] + d[k]) * f ** 3));
};

type Sprite = { sheet: Pixels; frame: number; w: number; x: number; y: number; ax: number; ay: number; z: number; flip: boolean; inside: boolean };

/** A body and four legs of varying girth, drawn pixel by pixel, with a head, wings and claws set on them. He can breathe, get up and fly without any sprite being turned or scaled. */
export class Dragon {
  /** Where the breath comes out, in screen columns and world rows, and how hard it blows. */
  mouth = { x: 0, y: 0, glow: 0 };
  private readonly head: Pixels;
  private readonly wing: Pixels;
  private readonly folded: Pixels;
  private readonly claw: Pixels;
  private depth = new Float32Array(0);
  private owner = new Int32Array(0);
  private colour = new Uint32Array(0);

  constructor(art: Record<'dragon-head' | 'dragon-wing' | 'dragon-folded' | 'dragon-claw', HTMLImageElement>, private readonly narrow: boolean) {
    this.head = read(art['dragon-head']);
    this.wing = read(art['dragon-wing']);
    this.folded = read(art['dragon-folded']);
    this.claw = read(art['dragon-claw']);
  }

  /** freed: seconds since it was set free, or null while it sleeps. */
  draw(frame: Frame, view: View, room: Uint8Array, time: number, freed: number | null) {
    const { px, w, h, top } = frame;
    const size = w * h;
    if (this.depth.length !== size) {
      this.depth = new Float32Array(size);
      this.owner = new Int32Array(size);
      this.colour = new Uint32Array(size);
    }
    const { depth, owner, colour } = this;
    depth.fill(-1e9);
    owner.fill(-1);
    const awake = freed ?? 0;
    const run = Math.max(0, awake - STIR);
    const up = run > 0;
    const breath = up ? 0 : 0.5 + 0.5 * Math.sin((time * Math.PI * 2) / 4.2);
    const beat = Math.floor(time * 10) % 8;

    // The chest leads, and every joint eases from its place in the room to its place in the air: head first, tail last.
    let leg = 0;
    while (leg < WAY.length - 2 && WAY[leg + 1][0] < run) leg++;
    const [, wx, wv, wz, tilt] = spline(WAY, leg + clamp((run - WAY[leg][0]) / (WAY[leg + 1][0] - WAY[leg][0])));
    const pitch = (tilt * Math.PI) / 180;
    const heave = up ? 5 * Math.cos((beat / 8) * Math.PI * 2 + 0.8) : 0;
    const rise = (from: Joint, [fx, fy]: [number, number], late: number, side: number, wave: number): number[] => {
      const k = smooth(clamp((run - late) / 1.1));
      if (k === 0) return from;
      const x = wx + (this.narrow ? 112 : 0) + fx * Math.cos(pitch) + fy * Math.sin(pitch);
      const v = wv + heave + fy * Math.cos(pitch) + fx * Math.sin(pitch) + wave;
      return [mix(from[0], x, k), mix(from[1], v, k), mix(from[2], wz + side, k), from[3]];
    };
    const nod = freed === null ? 0 : 8 * smooth(clamp((awake - 0.5) / 0.6));
    const spine = SLEEP.map((joint, i) => {
      const [x, v, z, r] = joint;
      const asleep: Joint = [x + (up ? 0 : clamp((5 - i) / 5) * 4 * Math.sin(time * 1.3 - i * 0.7)), v - (i > 8 && i < 14 ? 1.6 * breath : 0) - (i > 14 ? nod : 0), z, r * (i > 8 && i < 14 ? 1 + 0.05 * breath : 1)];
      return rise(asleep, FLY[i], 0.05 * Math.abs(i - CHEST), 0, i < 9 ? (9 - i) * 2.4 * Math.sin(time * 3.4 + i * 0.75) : 0);
    });
    const tubes: { points: number[][]; near: boolean }[] = [{ points: spine, near: true }];
    const closed = view.open === 0 && !up;
    if (!closed) for (const { sleep, fly, near } of LEGS) if (near || up) tubes.push({ points: sleep.map((joint, i) => rise(joint, fly[i], 0.1, near ? 20 : -24, i * 1.2 * Math.sin(time * 5))), near });

    // Rings along every part, close enough together to leave no gaps.
    const X: number[] = [];
    const Y: number[] = [];
    const Z: number[] = [];
    const G: number[] = [];
    const ends: number[] = [];
    const joint: number[] = [];
    const open: boolean[] = [];
    // He lies in the tower, so he turns with it.
    const [cos, sin] = [Math.cos(OPEN_AT - view.turn), Math.sin(OPEN_AT - view.turn)];
    tubes.forEach(({ points }, part) => {
      for (let i = 0; i < points.length - 1; i++) {
        // Behind a closed wall only the tail shows.
        if (closed && i > 5) break;
        const [a, b] = [points[i], points[i + 1]];
        const steps = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) / STEP));
        if (part === 0) joint[i] = X.length;
        for (let k = 0; k < steps; k++) {
          const [x, v, z, r] = spline(points, i + k / steps);
          const depthNow = z * cos - x * sin;
          X.push(view.cx + x * cos + z * sin);
          Z.push(depthNow);
          Y.push(project(view, v, depthNow) - top);
          G.push(Math.max(1, r));
          // Outside the wall he is in plain sight, inside only through the opening.
          open.push(depthNow > R || (!up && Math.hypot(x, z) > R && (depthNow > 0 || Math.abs(x * cos + z * sin) > R)));
        }
      }
      ends.push(X.length);
    });
    const n = X.length;
    const body = ends[0];

    for (let i = 0; i < n; i++) {
      const r = G[i];
      if (Y[i] + r < 0 || Y[i] - r > h || X[i] + r < 0 || X[i] - r > w) continue;
      const y0 = Math.max(0, Math.ceil(Y[i] - r));
      const y1 = Math.min(h - 1, Math.floor(Y[i] + r));
      for (let y = y0; y <= y1; y++) {
        const row = r * r - (y - Y[i]) * (y - Y[i]);
        const half = Math.sqrt(Math.max(0, row));
        const x1 = Math.min(w - 1, Math.floor(X[i] + half));
        for (let x = Math.max(0, Math.ceil(X[i] - half)); x <= x1; x++) {
          const p = y * w + x;
          if (Z[i] + half <= depth[p]) continue; // already behind something, whatever its bulge
          const z = Z[i] + Math.sqrt(Math.max(0, row - (x - X[i]) * (x - X[i])));
          if (z > depth[p] && (open[i] || room[p])) {
            depth[p] = z;
            owner[p] = i;
          }
        }
      }
    }
    // Which way is along the body and which way is its back, at ring i.
    const axis = new Float32Array(n * 6);
    let tube = 0;
    for (let i = 0; i < n; i++) {
      while (i >= ends[tube]) tube++;
      const a = Math.max(tube ? ends[tube - 1] : 0, i - 3);
      const b = Math.min(ends[tube] - 1, i + 3);
      let [tx, ty, tz] = [X[b] - X[a], Y[b] - Y[a], Z[b] - Z[a]];
      const len = Math.hypot(tx, ty, tz) || 1;
      tx /= len; ty /= len; tz /= len;
      const lean = up ? 0.35 : 0.6;
      const dot = -ty + lean * tz;
      const back = [-tx * dot, -1 - ty * dot, lean - tz * dot];
      const k = Math.hypot(back[0], back[1], back[2]) || 1;
      const [ux, uy, uz] = [back[0] / k, back[1] / k, back[2] / k];
      axis.set([ux, uy, uz, ty * uz - tz * uy, tz * ux - tx * uz, tx * uy - ty * ux], i * 6);
    }
    // Spines along the back.
    for (let i = 24; i < body - 8; i += 8) {
      const [ux, uy, uz] = axis.subarray(i * 6, i * 6 + 3);
      const tall = Math.round(3 + Math.min(20, G[i]) * 0.3);
      for (let j = 0; j <= tall; j++) {
        const reach = G[i] - 1 + j;
        const half = Math.floor((tall - j) / 2.2);
        for (let q = -half; q <= half; q++) {
          const x = Math.round(X[i] + ux * reach + (Math.abs(ux) > Math.abs(uy) ? 0 : q));
          const y = Math.round(Y[i] + uy * reach + (Math.abs(ux) > Math.abs(uy) ? q : 0));
          if (x < 0 || y < 0 || x >= w || y >= h) continue;
          const p = y * w + x;
          const z = Z[i] + uz * reach + 1;
          if (z > depth[p] && (open[i] || room[p])) {
            depth[p] = z;
            owner[p] = -2;
            colour[p] = SPINE[Math.min(3, Math.floor((j / tall) * 4))];
          }
        }
      }
    }

    const sprites: Sprite[] = [];
    const out = (i: number) => Z[i] > R;
    const chest = joint[CHEST];
    const tip = body - 1;
    const flying = up && Z[chest] > R;
    const lean = up ? clamp(Math.round((tilt * clamp(run / 0.8)) / 15), -4, 6) : 0;
    if (!closed) {
      if (flying) {
        const at = { sheet: this.wing, w: 240, ax: 40, ay: 196, flip: false, inside: false };
        sprites.push({ ...at, frame: beat, x: X[chest] + 6, y: Y[chest] - 20, z: Z[chest] + 60 }, { ...at, frame: (beat + 7) % 8, x: X[chest] - 16, y: Y[chest] - 28, z: Z[chest] - 60 });
      } else {
        sprites.push({ sheet: this.folded, frame: 0, w: 136, x: X[chest] - 6, y: Y[chest] - 52 - 1.5 * breath, ax: 0, ay: 0, z: Z[chest] + 74, flip: false, inside: true });
      }
      for (let part = 1; part < ends.length; part++) {
        const foot = ends[part] - 1;
        sprites.push({ sheet: this.claw, frame: 0, w: 46, x: X[foot], y: Y[foot], ax: 30, ay: up ? 10 : 18, z: Z[foot] + 9, flip: false, inside: !open[foot] });
      }
      const pose = freed === null || awake < 0.35 ? 0 : up ? 6 + lean : 1;
      sprites.push({ sheet: this.head, frame: pose, w: 150, x: X[tip], y: Y[tip], ax: 75, ay: 75, z: Z[tip] + 26, flip: false, inside: !open[tip] });
    }
    for (const s of sprites) this.blit(s, frame, room);

    for (let p = 0; p < size; p++) {
      const i = owner[p];
      if (i === -1) continue;
      if (i === -2) {
        px[p] = colour[p];
        continue;
      }
      const x = p % w;
      const y = (p / w) | 0;
      const a = i * 6;
      const r = G[i];
      const nx = (x - X[i]) / r;
      const ny = (y - Y[i]) / r;
      const nz = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny));
      const round = Math.atan2(nx * axis[a + 3] + ny * axis[a + 4] + nz * axis[a + 5], nx * axis[a] + ny * axis[a + 1] + nz * axis[a + 2]);
      const dither = BAYER[((y + top) & 3) * 4 + (x & 3)] - 0.5;
      const light = (Z[i] > R ? 0.3 : 0.25) + 0.62 * Math.max(0, -0.45 * nx - 0.68 * ny + 0.58 * nz);
      const rim = Math.min(depth[Math.max(0, p - 1)], depth[Math.min(size - 1, p + 1)], depth[Math.max(0, p - w)], depth[Math.min(size - 1, p + w)]);
      if (depth[p] - rim > 12) {
        px[p] = HIDE[0];
        continue;
      }
      if (i < body && Math.abs(round) > 2.2) {
        const plate = i % 6 < 1 ? 0.3 : 0;
        px[p] = BELLY[clamp(Math.floor((light - plate + 0.08) * 4 + 0.5 + dither * 0.8), 0, 4)];
        continue;
      }
      // Where along the body this pixel lies: rings bulge, so it is seldom exactly at ring i.
      const [tx, ty, tz] = [axis[a + 1] * axis[a + 5] - axis[a + 2] * axis[a + 4], axis[a + 2] * axis[a + 3] - axis[a] * axis[a + 5], axis[a] * axis[a + 4] - axis[a + 1] * axis[a + 3]];
      const at = i + ((nx * tx + ny * ty + nz * tz) * r) / STEP;
      // Overlapping scales: each row is shifted by half a scale, dark at the back edge and bright in the middle.
      const big = clamp(r / 16, 0.8, 1.7);
      const across = (round * r) / (5.5 * big);
      const line = Math.floor(across + 0.5);
      const along = at / (4.6 * big) + (line & 1) * 0.5;
      const f = along - Math.floor(along);
      const g = Math.abs(across - line) * 2;
      const scale = (f < 0.24 + g * 0.3 ? -0.17 : 0.09 * (1 - g)) + 0.06 * (hash(line * 13 + Math.floor(along)) - 0.5);
      px[p] = HIDE[clamp(Math.floor((light + scale) * 7 + 0.5 + dither * 0.9), 0, 7)];
    }

    if (closed) return;
    const nose = { x: X[tip] - 64, y: Y[tip] - 3 };
    this.mouth = { x: nose.x, y: nose.y + top, glow: freed === null ? clamp(1 - breath * 1.25) : 0.6 };
    if (freed === null) this.embers(frame, room, nose, time);
  }

  /** Sparks on each breath out. */
  private embers({ px, w, h }: Frame, room: Uint8Array, nose: { x: number; y: number }, time: number) {
    const cycle = (time / 4.2 + 0.72) % 1;
    for (let i = 0; i < 26; i++) {
      const age = cycle * 2.1 - hash(i) * 0.5;
      if (age <= 0 || age >= 1) continue;
      const x = Math.round(nose.x - age * (14 + 26 * hash(i + 9)) + 3 * Math.sin(age * 9 + i));
      const y = Math.round(nose.y - age * age * (20 + 46 * hash(i + 4)));
      const p = y * w + x;
      if (x >= 0 && x < w && y >= 0 && y < h && room[p]) px[p] = EMBER[Math.floor(age * 5)];
    }
  }

  private blit(s: Sprite, { w, h }: Frame, room: Uint8Array) {
    const x0 = Math.round(s.x) - (s.flip ? s.w - s.ax : s.ax);
    const y0 = Math.round(s.y) - s.ay;
    for (let j = Math.max(0, -y0); j < Math.min(s.sheet.h, h - y0); j++) {
      for (let i = Math.max(0, -x0); i < Math.min(s.w, w - x0); i++) {
        const c = s.sheet.px[j * s.sheet.w + s.frame * s.w + (s.flip ? s.w - 1 - i : i)];
        const p = (y0 + j) * w + x0 + i;
        if (c >>> 24 === 0 || this.depth[p] > s.z || (s.inside && !room[p])) continue;
        this.depth[p] = s.z;
        this.owner[p] = -2;
        this.colour[p] = c;
      }
    }
  }
}
