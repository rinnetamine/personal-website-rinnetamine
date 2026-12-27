import { BAYER, clamp, fract, hash, mix, ramp, read, smooth, type Frame, type Pixels } from './pixels';
import { INNER, R, ROOMS, project, type Tower, type View } from './tower';

const WALL = ramp('ink', 'night1', 'night1', 'night2', 'night3', 'night4', 'stone1');
const CLOUD = ramp('ink', 'night1', 'night2', 'night3', 'night4', 'stone1', 'stone2', 'stone3');
const WATER = ramp('ink', 'night1', 'night2', 'spell1', 'spell1', 'spell2', 'spell3');
const DEEP = ramp('ink', 'night1', 'night2', 'spell1', 'spell1', 'spell2');
const [FOAM, SPRAY, RAIN, GLINT, LAMP] = ramp('stone4', 'spell4', 'stone2', 'gold2', 'gold3');

/** Seconds after which the ship is out of sight. */
export const SAILED = 5;
const ROOM = ROOMS[1];
/** World row of the still water, and where the ship rides, between us and the back wall. */
const LEVEL = ROOM.floor - 50;
const DECK = -4;
/** Where the ship goes: seconds, across, rows up. */
const WAY: [number, number, number][] = [[0.5, 0, 0], [1.2, 6, 6], [2, 60, 12], [2.8, 150, 14], [3.8, 330, 26], [SAILED, 640, 50]];

export type Fleet = Record<'ship' | 'ship-mid' | 'clouds', HTMLImageElement>;

/** A storm shut in a round room, with a ship in it. */
export class Sea {
  /** The ship's two lanterns, in screen pixels, for as long as it is there. */
  lamps: { x: number; y: number }[] = [];
  /** How bright the lightning is right now. */
  flash = 0;
  private readonly big: Pixels;
  private readonly mid: Pixels;
  private readonly cloud: Pixels;
  /** How near the water is at every pixel, so waves can pass in front of the ship. */
  private readonly near: Float32Array;

  constructor(art: Fleet, size: number) {
    this.big = read(art.ship);
    this.mid = read(art['ship-mid']);
    this.cloud = read(art.clouds);
    this.near = new Float32Array(size);
  }

  draw(frame: Frame, view: View, room: Uint8Array, spot: Tower['spot'], time: number, freed: number | null) {
    const { px, w, h, top } = frame;
    const { cx } = view;
    const { near } = this;
    const awake = freed ?? 0;
    // The storm dies once the ship is free.
    const storm = freed === null ? 1 : 1 - 0.86 * smooth(clamp((awake - 0.6) / 2.4));
    const strike = Math.floor(time / 2.6);
    const since = time - strike * 2.6 - hash(strike) * 1.4;
    const struck = freed === null && since > 0 && since < 0.5;
    this.flash = struck ? (since < 0.1 || (since > 0.2 && since < 0.3) ? 1 : 0.35) : 0;
    near.fill(-1e9);

    // Wall and cloud. The cloud hangs from the ceiling and boils.
    for (let y = 0; y < h; y++) {
      for (let x = Math.max(0, cx - R); x < Math.min(w, cx + R); x++) {
        const p = y * w + x;
        if (!room[p]) continue;
        const a = spot.x[p];
        const v = spot.v[p];
        const dither = (BAYER[((y + top) & 3) * 4 + (x & 3)] - 0.5) * 0.9;
        const roll = Math.sin(a * 0.052 + time * 0.55) + Math.sin(a * 0.1 - time * 0.8 + v * 0.12) + 0.8 * Math.sin(a * 0.19 + v * 0.21 + time * 1.3);
        const under = (ROOM.ceiling + 44 - v) / 26 + roll * 0.55;
        px[p] = under > 0 && storm > 0.2
          ? CLOUD[clamp(Math.floor((0.2 + 0.09 * roll + 0.22 * clamp(1 - under * 0.7) + 0.42 * this.flash) * storm * 7 + 0.5 + dither), 0, 7)]
          : WALL[clamp(Math.floor(spot.tone[p] * (0.62 + 0.8 * this.flash) * 6 + 0.3 + dither), 0, 6)];
      }
    }
    if (struck) this.lightning(frame, view, room, strike);
    if (storm > 0.4) {
      for (let i = 0; i < 90 * storm; i++) {
        const t = fract(time * 1.7 + hash(i));
        const x = Math.round(cx + (hash(i + 40 + Math.floor(time * 1.7 + hash(i)) * 7) - 0.5) * 230 - t * 30);
        const y = Math.round(ROOM.ceiling + 24 + t * 110 - top);
        for (let k = 0; k < 4; k++) {
          const p = (y + k) * w + x - (k >> 1);
          if (y + k >= 0 && y + k < h && x > 0 && x < w && room[p]) px[p] = RAIN;
        }
      }
    }

    // Where he left it, the ship rides the waves; then it runs out through the opening.
    const wave = (x: number, z: number) => {
      const swell = Math.sin(x * 0.043 - z * 0.02 + time * 1.9) * 7 + Math.sin(x * 0.024 + z * 0.05 - time * 1.25) * 5;
      const chop = (1 - 2 * Math.abs(Math.sin(x * 0.055 + z * 0.07 + time * 1.5))) * 4;
      // It piles up against the wall on either side.
      const slap = Math.exp((Math.abs(x) - INNER) / 13) * (6 + 12 * Math.sin(time * 1.9 + (x > 0 ? 4.2 : 1.1)));
      return (swell + chop + slap) * storm;
    };
    const run = clamp((awake - 0.5) / 0.7);
    const step = WAY.findIndex(([at]) => at > awake);
    const [from, to] = [WAY[Math.max(0, step - 1)], WAY[Math.max(0, step)]];
    const f = clamp((awake - from[0]) / Math.max(0.01, to[0] - from[0]));
    const sx = mix(7 * Math.sin(time * 0.6), mix(from[1], to[1], f), run);
    const lift = mix(wave(sx, DECK), 0, run) + mix(from[2], to[2], f) + run * 2 * Math.sin(time * 3);
    const slope = mix((wave(sx - 24, DECK) - wave(sx + 24, DECK)) / 48, -0.07 + 0.05 * Math.sin(time * 2.4), run);
    const here = freed === null || awake < SAILED;

    for (let x = Math.max(0, cx - INNER); x < Math.min(w, cx + INNER); x++) {
      const u = x + 0.5 - cx;
      const half = Math.sqrt(INNER * INNER - u * u);
      const row = (z: number) => Math.round(project(view, LEVEL - wave(u, z), z)) - top;
      const front = row(half);
      // The cut face: light from above dies out with depth.
      for (let y = Math.max(0, front); y < h; y++) {
        const p = y * w + x;
        if (!room[p]) {
          if (y > front + 70) break;
          continue;
        }
        const deep = y - front;
        const shaft = 0.07 * Math.sin(u * 0.13 + deep * 0.05 + time * 0.9);
        const dither = (BAYER[((y + top) & 3) * 4 + (x & 3)] - 0.5) * 0.9;
        px[p] = deep < 1 ? FOAM : deep < 2 ? WATER[6] : DEEP[clamp(Math.floor((0.86 - deep * 0.016 + shaft + 0.2 * this.flash) * 5 + 0.5 + dither), 0, 5)];
        near[p] = half;
      }
      let low = front;
      for (let z = half - 4; z > -half; z -= 4) {
        const y0 = row(z);
        if (y0 >= low) continue;
        const crest = wave(u, z);
        const face = wave(u, z + 4) - crest;
        const lit = 0.36 + crest * 0.016 + (wave(u - 3, z) - wave(u + 3, z)) * 0.03 - face * 0.05 + 0.25 * this.flash;
        for (let y = Math.max(0, y0); y < Math.min(h, low); y++) {
          const p = y * w + x;
          if (!room[p]) continue;
          const speck = hash(x * 3.1 + Math.round(z) * 7.7 + Math.floor(time * 5));
          const dither = (BAYER[((y + top) & 3) * 4 + (x & 3)] - 0.5) * 0.9;
          near[p] = z;
          if (crest > 11 && y - y0 < 2 && speck > 0.3) px[p] = FOAM;
          else if (here && run < 0.3 && Math.abs(u - sx) < 44 && speck > 0.86) px[p] = speck > 0.94 ? LAMP : GLINT;
          else px[p] = WATER[clamp(Math.floor(lit * 6 + 0.5 + dither), 0, 6)];
        }
        low = y0;
      }
    }

    this.lamps = [];
    if (here) {
      const far = awake > 2.6;
      const sheet = far ? this.mid : this.big;
      const sw = sheet.w / 7;
      const tilt = clamp(Math.round((Math.atan(slope) * 180) / Math.PI / 5) + 3, 0, 6);
      const x0 = Math.round(cx + sx - sw * 0.43);
      const y0 = Math.round(project(view, LEVEL - lift + 3, DECK) - top - sheet.h * 0.8);
      const depth = mix(DECK, R + 1, run);
      for (let j = Math.max(0, -y0); j < Math.min(sheet.h, h - y0); j++) {
        for (let i = Math.max(0, -x0); i < Math.min(sw, w - x0); i++) {
          const c = sheet.px[j * sheet.w + tilt * sw + i];
          const p = (y0 + j) * w + x0 + i;
          if (c >>> 24 && near[p] <= depth && (room[p] || run > 0.6)) px[p] = c;
        }
      }
      const [c, s, k] = [Math.cos(((tilt - 3) * Math.PI) / 36), Math.sin(((tilt - 3) * Math.PI) / 36), far ? 0.62 : 1];
      this.lamps = [[-38, -31], [39, -19]].map(([a, b]) => ({ x: x0 + sw * 0.43 + (a * c - b * s) * k, y: y0 + sheet.h * 0.8 + (a * s + b * c) * k }));
      // Outside there is no water, so it takes a cloud to carry it.
      if (run > 0) {
        for (const [dx, dy, late] of [[-8, 6, 0], [-86, 10, 0.4], [-160, 15, 0.9]]) {
          this.puff(frame, x0 + sw * 0.43 + dx * k - 70, y0 + sheet.h * 0.8 + dy * k - 8, clamp((awake - 0.8 - late) * 1.6), room);
        }
      }
    }
    if (storm > 0.5 && view.open === 1) this.spray(frame, view, time);
  }

  /** A piece of the cloud sea, 140 wide, thinning out at both ends. */
  private puff({ px, w, h, top }: Frame, x: number, y: number, show: number, room: Uint8Array) {
    const { cloud } = this;
    const [x0, y0] = [Math.round(x), Math.round(y)];
    for (let j = Math.max(0, -y0); j < Math.min(cloud.h, h - y0); j++) {
      for (let i = Math.max(0, -x0); i < Math.min(140, w - x0); i++) {
        const c = cloud.px[j * cloud.w + 150 + i];
        const p = (y0 + j) * w + x0 + i;
        const edge = Math.min(1, i / 40, (140 - i) / 40, (cloud.h - j) / 26);
        if (c >>> 24 && show * edge * (room[p] ? 0.9 : 1) > BAYER[((y0 + j + top) & 3) * 4 + ((x0 + i) & 3)]) px[p] = c;
      }
    }
  }

  private lightning({ px, w, h, top }: Frame, view: View, room: Uint8Array, seed: number) {
    let x = view.cx + (hash(seed + 3) - 0.5) * 120;
    for (let v = ROOM.ceiling + 16; v < LEVEL; v++) {
      if (v % 5 === 0) x += (hash(seed * 31 + v) - 0.5) * 13;
      const y = Math.round(v - top);
      for (let k = 0; k < 2; k++) {
        const p = y * w + Math.round(x) + k;
        if (y >= 0 && y < h && room[p]) px[p] = k ? FOAM : SPRAY;
      }
    }
  }

  /** Thrown up where the waves hit the cut wall, and running down the stones below it. */
  private spray({ px, w, h, top }: Frame, view: View, time: number) {
    const dot = (x: number, y: number, c: number) => {
      const [a, b] = [Math.round(x), Math.round(y)];
      if (a >= 0 && a < w && b >= 0 && b < h) px[b * w + a] = c;
    };
    const cycle = (Math.PI * 2) / 1.9;
    for (const side of [-1, 1]) {
      // In step with the slap in wave().
      const beat = time / cycle + (side > 0 ? 4.2 : 1.1) / (Math.PI * 2) - 0.2;
      const age = fract(beat) * cycle;
      for (let i = 0; i < 46; i++) {
        const seed = i + Math.floor(beat) * 61 + (side > 0 ? 500 : 0);
        const t = age - hash(seed) * 0.35;
        if (t < 0 || t > 1.3) continue;
        const x = side * (90 - hash(seed + 2) * 12) + side * (hash(seed + 1) * 1.7 - 0.9) * 26 * t;
        const v = LEVEL - 12 - (30 + 62 * hash(seed + 5)) * t + 78 * t * t;
        const [a, b] = [view.cx + x, project(view, v, 40) - top];
        dot(a, b, i % 3 ? FOAM : SPRAY);
        if (i % 5 === 0) dot(a + 1, b, FOAM);
      }
    }
    for (let i = 0; i < 7; i++) {
      const u = -72 + i * 24 + hash(i) * 12;
      const z = Math.sqrt(R * R - u * u);
      const from = project(view, ROOM.floor - 1, z) - top;
      const long = 24 + 58 * hash(i + 3) * (0.8 + 0.2 * Math.sin(time * 1.9 + i));
      for (let k = 0; k < long; k++) {
        const flow = hash(Math.floor((k - time * 70) / 3) + i * 17);
        if (flow > 0.25 + 0.6 * (k / long)) dot(view.cx + u + (flow > 0.85 ? 1 : 0), from + k, flow > 0.8 ? FOAM : flow > 0.5 ? WATER[6] : WATER[5]);
      }
    }
  }
}
