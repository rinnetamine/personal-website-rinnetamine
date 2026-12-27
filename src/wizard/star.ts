import { BAYER, clamp, hash, mix, ramp, smooth, type Frame } from './pixels';
import { INNER, ROOMS, project, type Tower, type View } from './tower';

const HALL = ramp('ink', 'robe1', 'robe2', 'robe3', 'robe4', 'robe5', 'parch3', 'gold4', 'parch4');
const FIRE = ramp('gold1', 'gold2', 'gold3', 'gold4', 'parch4');
const IRON = ramp('ink', 'night4', 'stone2', 'stone3', 'gold4');

/** Seconds after which the star is out of sight, and when the chains give way. */
export const RISEN = 2.6;
const SNAP = 0.55;
const ROOM = ROOMS[2];
type Point = [number, number, number];
/** Rings in the ceiling, the walls and the floor. */
const RINGS: Point[] = [
  [-58, ROOM.ceiling + 3, -46], [60, ROOM.ceiling + 3, -40], [-94, ROOM.eye - 4, 8], [95, ROOM.eye + 10, 4], [-54, ROOM.floor - 2, 34], [58, ROOM.floor - 2, 30],
];
const CAGE = 29;

/** Spikes and a flickering crown of light. Drawn at any whole size, so the summit can use a small one. */
export function drawStar({ px, w, h, top }: Frame, x: number, y: number, size: number, time: number, allowed: (p: number) => boolean) {
  const reach = Math.ceil(size * 3.6);
  const [cx, cy] = [Math.round(x), Math.round(y)];
  const flick = 1 + 0.12 * Math.sin(time * 11) + 0.08 * Math.sin(time * 17);
  for (let j = Math.max(-reach, -cy); j <= Math.min(reach, h - 1 - cy); j++) {
    for (let i = Math.max(-reach, -cx); i <= Math.min(reach, w - 1 - cx); i++) {
      const d = Math.sqrt(i * i + j * j);
      if (d > reach) continue;
      const p = (cy + j) * w + cx + i;
      if (!allowed(p)) continue;
      const a = Math.atan2(j, i);
      const edge = size * (0.86 + 0.1 * Math.sin(a * 5 + time * 3) + 0.08 * Math.sin(a * 9 - time * 5));
      // Four long spikes and four short ones between them.
      const [m, n] = [Math.min(Math.abs(i), Math.abs(j)), Math.max(Math.abs(i), Math.abs(j))];
      const long = 1 - n / (size * 3.4 * flick) - (m * 1.9) / size;
      const slant = Math.abs(Math.abs(i) - Math.abs(j)) * 0.71;
      const short = 1 - d / (size * 2.1 * flick) - (slant * 2.2) / size;
      const crown = Math.exp((edge - d) / (size * 0.42)) * 0.8;
      const heat = Math.max(d < edge ? 1.1 : 0, crown, long * 1.15, short);
      const dither = BAYER[((cy + j + top) & 3) * 4 + ((cx + i) & 3)];
      if (heat < 0.14 + dither * 0.3) continue;
      px[p] = FIRE[clamp(Math.floor(heat * 4.4 + (dither - 0.5) * 0.9), 0, 4)];
    }
  }
}

/** A star held by six chains in a round, empty hall. The iron hoops around it throw the shadows. */
export class Star {
  /** Where it is, in screen pixels, how strong its light is, and whether it is out in the open. */
  at = { x: 0, y: 0, light: 0, out: false };

  draw(frame: Frame, view: View, room: Uint8Array, spot: Tower['spot'], time: number, freed: number | null) {
    const { px, w, h, top } = frame;
    const { cx } = view;
    const awake = freed ?? 0;
    const loose = Math.max(0, awake - SNAP);
    // It throws itself at one side after another and is stopped by the chains each time.
    const beat = 0.95;
    const n = Math.floor(time / beat);
    const aim = (k: number): Point => [Math.sin(k * 2.4) * 27, -9 + Math.cos(k * 1.7) * 17, Math.sin(k * 3.7) * 14];
    const t = time / beat - n;
    const pull = 1 - Math.exp(-t * 7) * Math.cos(t * 13);
    const [last, next] = [aim(n), aim(n + 1)];
    const held = last.map((v, i) => mix(v, next[i], pull));
    // Free: it gathers itself, then goes straight up.
    const calm = smooth(clamp(loose / 0.3));
    const leap = Math.max(0, loose - 0.45);
    const sx = held[0] * (1 - calm);
    const sv = ROOM.eye + mix(held[1], 0, calm) + 16 * Math.sin(clamp(loose / 0.45) * Math.PI) - 330 * leap ** 1.7;
    const sz = mix(held[2], 60, calm);
    const here = freed === null || awake < RISEN;
    const out = loose > 0.35;
    const size = 15 + (loose > 0 ? 5 * calm : 0);
    const power = here ? (1 + 0.1 * Math.sin(time * 9) + 1.3 * Math.exp(-loose * 5) * (loose > 0 ? 1 : 0)) * Math.exp(-leap * 2) : 0;

    // Three hoops, turning against each other.
    const spin = time * 0.9 + 0.5 * Math.sin(time * 1.4);
    const hoops: Point[] = [[spin, 0.35], [-spin * 0.8 + 1, -0.5], [spin * 0.5 + 2, 1.15]].map(([a, b]) => [Math.cos(a) * Math.cos(b), Math.sin(b), Math.sin(a) * Math.cos(b)]);
    for (let y = 0; y < h; y++) {
      for (let x = Math.max(0, cx - INNER); x < Math.min(w, cx + INNER); x++) {
        const p = y * w + x;
        if (!room[p]) continue;
        const [dx, dy, dz] = [spot.x[p] - sx, spot.v[p] - sv, spot.z[p] - sz];
        const d = Math.sqrt(dx * dx + dy * dy + dz * dz);
        let light = 0.16 + (power * 2) / (1 + (d / 74) ** 2);
        if (loose === 0) {
          for (const [a, b, c] of hoops) {
            const off = Math.abs(dx * a + dy * b + dz * c) / d;
            if (off < 0.13) light *= 0.32 + 0.68 * clamp((off - 0.07) / 0.06);
          }
        }
        const dither = (BAYER[((y + top) & 3) * 4 + (x & 3)] - 0.5) * 0.9;
        px[p] = HALL[clamp(Math.floor((0.12 + spot.tone[p]) * light * 6 + 0.4 + dither), 0, 8)];
      }
    }

    const place = (x: number, v: number, z: number) => [Math.round(cx + x), Math.round(project(view, v, z)) - top];
    const dot = (x: number, y: number, c: number) => {
      const p = y * w + x;
      if (x >= 0 && x < w && y >= 0 && y < h && room[p]) px[p] = c;
    };
    const link = (x: number, y: number, k: number, shine: number) => {
      const tone = IRON[clamp(Math.floor(shine * 4), 1, 4)];
      const rows = k & 1 ? ['.###.', '#sss#', '#sss#', '#sss#', '.###.'] : ['.#####.', '#sssss#', '#s###s#', '#s#.#s#', '#s###s#', '#sssss#', '.#####.'];
      rows.forEach((row, j) => [...row].forEach((c, i) => c !== '.' && dot(x + i - (rows.length >> 1), y + j - (rows.length >> 1), c === 's' ? tone : IRON[0])));
    };
    const hoop = (front: boolean) => {
      if (loose > 0) return;
      for (const [a, b, c] of hoops) {
        const k = Math.hypot(a, c) || 1;
        const [ex, ez] = [-c / k, a / k];
        const [fx, fy, fz] = [b * ez, c * ex - a * ez, -b * ex];
        for (let i = 0; i < 180; i++) {
          const [co, si] = [Math.cos(i * 0.0349) * CAGE, Math.sin(i * 0.0349) * CAGE];
          const z = ez * co + fz * si;
          if (z > 0 !== front) continue;
          const [x, y] = place(sx + ex * co + fx * si, sv + fy * si, sz);
          // A flat band, dark against the star in front of it and lit from inside behind it.
          for (let k = 0; k < 4; k++) dot(x, y + k, IRON[front ? [2, 1, 1, 0][k] : [0, 4, 3, 0][k]]);
        }
      }
    };
    const chain = ([ax, av, az]: Point, id: number) => {
      const [dx, dv, dz] = [sx - ax, sv - av, sz - az];
      const far = Math.hypot(dx, dv, dz);
      const held = 1 - CAGE / far;
      const slack = Math.sqrt(Math.max(0, (far - (id < 2 ? 92 : id < 4 ? 84 : 98)) * -26));
      const count = 17;
      for (let k = 0; k <= count; k++) {
        const f = k / count;
        let x = ax + dx * f * held;
        let v = av + dv * f * held + slack * 0.45 * Math.sin(f * Math.PI);
        const z = az + dz * f * held;
        if (loose > 0) {
          if (k > count * 0.55) {
            // The star's end is thrown off and falls.
            const [ux, uv] = [(hash(id * 20 + k) - 0.5) * 190 - dx * 0.4, -40 - 90 * hash(id * 20 + k + 7)];
            x += ux * loose;
            v += uv * loose + 260 * loose * loose;
            if (v > ROOM.floor - 2) continue;
          } else {
            // The wall's end drops and swings, or lies where it was fixed to the floor.
            const drop = smooth(clamp(loose / 0.4));
            const swing = Math.sin(loose * 6 + id) * Math.exp(-loose * 0.9) * k * 1.6;
            x = mix(x, id < 4 ? ax + swing : ax + Math.sign(-ax) * k * 6, drop);
            v = mix(v, id < 4 ? av + k * 6 : av, drop);
          }
        }
        const [a, b] = place(x, v, z);
        link(a, b, k, (0.35 + 0.75 * power * f) * (power > 0 ? 1 : 0.7));
      }
    };
    RINGS.forEach((ring, id) => {
      const [x, y] = place(...ring);
      link(x, y, 0, 0.3);
      chain(ring, id);
    });
    hoop(false);
    const [x, y] = place(sx, sv, sz);
    this.at = { x, y, light: here ? power : 0, out };
    if (here) {
      if (leap > 0) {
        // What it leaves behind on its way up.
        const [, start] = place(0, ROOM.eye, 60);
        for (let k = 0; k < Math.min(700, start - y); k++) {
          const wide = 7 * Math.exp(-k / 90) + 1;
          for (let i = -Math.ceil(wide); i <= wide; i++) {
            const row = y + k;
            if (row < 0 || row >= h || x + i < 0 || x + i >= w) continue;
            const heat = (1 - Math.abs(i) / (wide + 1)) * Math.exp(-k / 130) * (0.7 + 0.5 * hash(i * 3 + Math.floor((k + time * 160) / 4)));
            if (heat > 0.15 + 0.5 * BAYER[((row + top) & 3) * 4 + ((x + i) & 3)]) px[row * w + x + i] = FIRE[clamp(Math.floor(heat * 5), 0, 4)];
          }
        }
      }
      drawStar(frame, x, y, size, time, (p) => out || room[p] === 1);
    }
    hoop(true);
    // Hoops and links fly apart as it breaks loose.
    if (loose > 0 && loose < 1.4) {
      for (let i = 0; i < 60; i++) {
        const a = hash(i) * Math.PI * 2;
        const speed = 60 + 150 * hash(i + 90);
        const [px_, py] = place(Math.cos(a) * (CAGE + speed * loose), ROOM.eye + Math.sin(a) * (CAGE + speed * loose) + 170 * loose * loose, 40);
        dot(px_, py, i % 3 ? IRON[2] : FIRE[2]);
        dot(px_ + 1, py, IRON[1]);
      }
    }
  }
}
