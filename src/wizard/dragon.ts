import { BAYER, clamp, hash, mix, ramp, read, smooth, type Frame, type Pixels } from './pixels';
import { OPEN_AT, R, project, type View } from './tower';

const HIDE = ramp('ink', 'wood1', 'wood1', 'wood2', 'blood', 'blood', 'gold1', 'gold2');
const BELLY = ramp('wood1', 'wood2', 'parch1', 'parch2', 'parch3');
const SPINE = ramp('wood2', 'gold1', 'gold2', 'gold3');
const EMBER = ramp('gold4', 'gold3', 'gold2', 'gold1', 'wood3');

const STEP = 1.5;
/** Seconds after being freed: the eye opens, the coils start to run, the tail is out of sight. */
const STIR = 1.3;
export const GONE = 6.4;

type Point = { x: number; v: number; z: number };

/** Along the coil from tail tip to neck: angle round the room (0 is nearest to us), world row, distance from the axis, girth. */
const COIL = [
  [1.12, 184, 92, 8], [0.75, 214, 91, 9], [0.3, 256, 89, 10], [-0.3, 273, 88, 11], [-1.57, 274, 87, 12], [-3.14, 268, 85, 14], [-4.71, 263, 80, 16.5],
  [-5.5, 262, 78, 18], [-6.28, 257, 77, 19], [-7.1, 252, 77, 19], [-7.85, 226, 78, 18.5], [-8.7, 190, 79, 18], [-9.42, 172, 80, 17], [-10.2, 178, 80, 16],
  [-11, 204, 78, 14.5], [-11.6, 224, 74, 13], [-12.15, 231, 68, 12],
];
const TAIL = [[122, 276, 30, 1.2], [132, 258, 32, 2.5], [128, 236, 34, 3.5], [131, 214, 34, 4.5], [125, 192, 34, 5.5], [112, 182, 34, 6.5], [98, 180, 40, 7.5]];
/** The way out, for the nose: over the sill, past the wizard, up and across the moon. */
const EXIT = [[-16, 230, 88], [-52, 222, 122], [-100, 208, 160], [-150, 186, 185], [-190, 158, 195], [-186, 128, 195], [-134, 113, 190], [-60, 118, 185], [20, 132, 185], [96, 134, 190], [160, 112, 195], [186, 60, 195], [180, -20, 190], [170, -160, 190], [165, -2600, 190]];

const spline = (points: number[][], t: number) => {
  const i = Math.min(points.length - 2, Math.floor(t));
  const f = t - i;
  const [a, b, c, d] = [points[Math.max(0, i - 1)], points[i], points[i + 1], points[Math.min(points.length - 1, i + 2)]];
  return b.map((p, k) => 0.5 * (2 * p + (c[k] - a[k]) * f + (2 * a[k] - 5 * p + 4 * c[k] - d[k]) * f * f + (3 * p - a[k] - 3 * c[k] + d[k]) * f ** 3));
};

/** Evenly spaced points along the whole way: tail, coil, exit. `body` is how many of them the sleeping dragon covers. */
function lay(narrow: boolean) {
  const raw: (Point & { r: number })[] = [];
  const run = (points: number[][], put: (p: number[]) => Point & { r: number }) => {
    for (let t = 0; t < points.length - 1; t += 0.004) raw.push(put(spline(points, t)));
  };
  run(TAIL, ([x, v, z, r]) => ({ x, v, z, r }));
  run(COIL, ([a, v, d, r]) => ({ x: Math.sin(a) * d, v, z: Math.cos(a) * d, r }));
  const coiled = raw.length;
  run(EXIT, ([x, v, z]) => ({ x: narrow ? x * 0.55 : x, v, z, r: 12 }));
  const way = [raw[0]];
  let body = 0;
  let left = STEP;
  for (let i = 1; i < raw.length; i++) {
    const p = raw[i - 1];
    const q = raw[i];
    const d = Math.hypot(q.x - p.x, q.v - p.v, q.z - p.z);
    for (let at = left; at <= d; at += STEP) {
      const f = at / d;
      way.push({ x: mix(p.x, q.x, f), v: mix(p.v, q.v, f), z: mix(p.z, q.z, f), r: mix(p.r, q.r, f) });
      left = STEP;
    }
    const over = way[way.length - 1];
    left = STEP - Math.hypot(q.x - over.x, q.v - over.v, q.z - over.z);
    if (i === coiled - 1) body = way.length;
  }
  return { way, body };
}

type Sprite = { sheet: Pixels; frame: number; w: number; x: number; y: number; ax: number; ay: number; z: number; flip: boolean; inside: boolean };

/** One long tube with a head on it. It is drawn pixel by pixel, so it can breathe, uncoil and fly without any sprite being turned or scaled. */
export class Dragon {
  /** Where the breath comes out, in screen columns and world rows, and how hard it blows. */
  mouth = { x: 0, y: 0, glow: 0 };
  private readonly way: (Point & { r: number })[];
  private readonly body: number;
  private readonly head: Pixels;
  private readonly wing: Pixels;
  private readonly folded: Pixels;
  private readonly claw: Pixels;
  private depth = new Float32Array(0);
  private owner = new Int32Array(0);
  private colour = new Uint32Array(0);

  constructor(art: Record<'dragon-head' | 'dragon-wing' | 'dragon-folded' | 'dragon-claw', HTMLImageElement>, narrow: boolean) {
    const { way, body } = lay(narrow);
    this.way = way;
    this.body = body;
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
    const { depth, owner, colour, way, body } = this;
    depth.fill(-1e9);
    owner.fill(-1);
    const awake = freed ?? 0;
    const run = Math.max(0, awake - STIR);
    const slid = Math.floor((90 * run + 150 * run * run) / STEP);
    const breath = freed === null ? 0.5 + 0.5 * Math.sin((time * Math.PI * 2) / 4.2) : 0.6;
    const lift = freed === null ? 1.5 * breath : 7 * smooth(clamp((awake - 0.7) / 0.6)) * (1 - clamp(run * 2));

    // Where every ring of the body is now. The outline of the body travels along the way; the way itself stays put.
    // Behind a closed wall only the tail shows.
    const n = view.open > 0 || slid ? body : 150;
    const X = new Float32Array(n);
    const Y = new Float32Array(n);
    const Z = new Float32Array(n);
    const G = new Float32Array(n);
    // The coil lies in the tower, so it turns with it.
    const [cos, sin] = [Math.cos(OPEN_AT - view.turn), Math.sin(OPEN_AT - view.turn)];
    for (let i = 0; i < n; i++) {
      const p = way[Math.min(way.length - 1, i + slid)];
      const own = way[i];
      const near = clamp((i - body + 70) / 70);
      const wave = slid ? 5 * Math.sin(i * 0.035 - time * 5) * clamp((p.z - R) / 60) : 0;
      const sway = slid ? 0 : clamp((46 - i) / 46) * 4 * Math.sin(time * 1.3 - i * 0.05);
      X[i] = view.cx + p.x * cos + p.z * sin + sway;
      Z[i] = p.z * cos - p.x * sin;
      Y[i] = project(view, p.v - lift * near - (own.r > 13 ? breath : 0) + wave, Z[i]) - top;
      G[i] = own.r * (own.r > 12.5 ? 1 + 0.055 * breath : 1);
    }
    // 1: in plain sight, 0: only through the opening.
    const open = new Uint8Array(n);
    for (let i = 0; i < n; i++) open[i] = Z[i] > R || (i < 170 && !slid && Math.hypot(way[i].x, way[i].z) > R && (Z[i] > 0 || Math.abs(X[i] - view.cx) > R)) ? 1 : 0;

    for (let i = 0; i < n; i++) {
      const r = G[i];
      if (!open[i] && view.open === 0) continue;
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
    for (let i = 0; i < n; i++) {
      const a = Math.max(0, i - 3);
      const b = Math.min(n - 1, i + 3);
      let [tx, ty, tz] = [X[b] - X[a], Y[b] - Y[a], Z[b] - Z[a]];
      const len = Math.hypot(tx, ty, tz) || 1;
      tx /= len; ty /= len; tz /= len;
      const lean = slid && Z[i] > R ? 0.5 : 0.75;
      const dot = -ty + lean * tz;
      const up = [-tx * dot, -1 - ty * dot, lean - tz * dot];
      const k = Math.hypot(up[0], up[1], up[2]) || 1;
      const [ux, uy, uz] = [up[0] / k, up[1] / k, up[2] / k];
      axis.set([ux, uy, uz, ty * uz - tz * uy, tz * ux - tx * uz, tx * uy - ty * ux], i * 6);
    }
    // Spines along the back.
    for (let i = 30; i < n - 12; i += 9) {
      if (!open[i] && view.open === 0) continue;
      const [ux, uy, uz] = axis.subarray(i * 6, i * 6 + 3);
      const tall = Math.round(2 + G[i] * 0.3);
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
    const shoulder = n - 150;
    const beat = Math.floor(time * 10) % 8;
    if (n < body) {
      // nothing of the rest can be seen
    } else if (out(shoulder)) {
      const flip = X[shoulder + 6] > X[shoulder - 6];
      const at = { sheet: this.wing, frame: beat, w: 190, y: Y[shoulder], ax: 34, ay: 150, flip, inside: false };
      const side = flip ? -1 : 1;
      sprites.push({ ...at, x: X[shoulder] - 5 * side, z: Z[shoulder] + 20 }, { ...at, frame: (beat + 7) % 8, x: X[shoulder] + 15 * side, y: at.y - 7, z: Z[shoulder] - 40 });
    } else if (!slid) {
      const at = body - 305;
      sprites.push({ sheet: this.folded, frame: 0, w: 110, x: X[at] - 6, y: Y[at] - 15 - breath, ax: 0, ay: 4, z: 105, flip: false, inside: true });
      sprites.push({ sheet: this.claw, frame: 0, w: 46, x: X[n - 1] - 72, y: Y[n - 1] + 10 - 1.5 * (1 - breath), ax: 0, ay: 0, z: 96, flip: false, inside: true });
    }
    const tip = n - 1;
    const dx = X[tip] - X[tip - 8];
    const dy = Y[tip] - Y[tip - 8];
    const flip = slid > 0 && dx > 0;
    const pitch = slid ? clamp(Math.round((Math.atan2(-dy, Math.abs(dx)) * 180) / Math.PI / 15), -4, 6) : 0;
    const pose = freed === null || awake < 0.35 ? 0 : slid ? 6 + pitch : 1;
    sprites.push({ sheet: this.head, frame: pose, w: 150, x: X[tip], y: Y[tip], ax: 75, ay: 75, z: Z[tip] + 24, flip, inside: !out(tip) });
    if (n === body) for (const s of sprites) this.blit(s, frame, room);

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
      const light = 0.24 + 0.62 * Math.max(0, -0.45 * nx - 0.68 * ny + 0.58 * nz);
      const rim = Math.min(depth[Math.max(0, p - 1)], depth[Math.min(size - 1, p + 1)], depth[Math.max(0, p - w)], depth[Math.min(size - 1, p + w)]);
      if (depth[p] - rim > 12) {
        px[p] = HIDE[0];
        continue;
      }
      if (Math.abs(round) > 2.05) {
        const plate = i % 6 < 1 ? 0.3 : 0;
        px[p] = BELLY[clamp(Math.floor((light - plate + 0.08) * 4 + 0.5 + dither * 0.8), 0, 4)];
        continue;
      }
      // Overlapping scales: each row is shifted by half a scale, dark at the back edge and bright in the middle.
      const across = (round * r) / 5.5;
      const line = Math.floor(across + 0.5);
      const along = i / 4.6 + (line & 1) * 0.5;
      const f = along - Math.floor(along);
      const g = Math.abs(across - line) * 2;
      const scale = (f < 0.24 + g * 0.3 ? -0.17 : 0.09 * (1 - g)) + 0.06 * (hash(line * 13 + Math.floor(along)) - 0.5);
      px[p] = HIDE[clamp(Math.floor((light + scale) * 7 + 0.5 + dither * 0.9), 0, 7)];
    }

    const nose = { x: X[tip] + (flip ? 64 : -64), y: Y[tip] - 3 };
    this.mouth = { x: nose.x, y: nose.y + top, glow: freed === null ? clamp(1 - breath * 1.25) : 0.6 };
    if (!slid && n === body) this.embers(frame, room, nose, time, freed === null);
  }

  /** Sparks on each breath out. */
  private embers({ px, w, h }: Frame, room: Uint8Array, nose: { x: number; y: number }, time: number, asleep: boolean) {
    const cycle = (time / 4.2 + 0.72) % 1;
    for (let i = 0; i < 26 && asleep; i++) {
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
