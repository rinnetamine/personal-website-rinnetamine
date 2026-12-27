import palette from './palette.json';
import { BAYER, DARK, clamp, hash, mix, pixel, ramp, read, type Frame, type Name, type Pixels } from './pixels';

/** Shared with art/gate.py, which draws the wall unrolled. */
export const R = 112;
const TURN = 704;
const SKY = 1012;
const GROUND = 784;
const GALLERY = 452;
const COURSE = 11;
const PAINT = (Object.keys(palette) as Name[]).map(pixel);
const STONE = ramp('ink', 'night1', 'night2', 'night3', 'night4', 'stone1', 'stone2', 'stone3', 'stone4');
const WOOD = ramp('ink', 'wood1', 'wood1', 'wood2');
const EDGE = ramp('spell4', 'spell3', 'spell2', 'spell1');

type Room = {
  /** How far the tower has turned when this wall faces us, and the courses that come out of it. */
  at: number; first: number; last: number;
  /** World rows of the ceiling, the floor and the middle, which is level with the eye. */
  ceiling: number; floor: number; eye: number;
  /** Half width of the opening at each course, as a share of the shaft. */
  gap: (course: number) => number;
};
const chamber = (at: number, first: number, last: number, gap: Room['gap']): Room => {
  const [ceiling, floor] = [first * COURSE, (last + 1) * COURSE];
  return { at, first, last, ceiling, floor, eye: (ceiling + floor) / 2, gap };
};
/** The three floors that open: a broken wall, a wide bowl and a round hole. Their heights are shared with art/gate.py. */
export const ROOMS = [
  chamber(4.6, 11, 25, (c) => [0.62, 0.86, 0.96][c - 11] ?? 1),
  chamber(9.5, -34, -20, (c) => ({ [-34]: 0.8, [-33]: 1, [-22]: 1, [-21]: 0.96, [-20]: 0.84 })[c] ?? 1.05),
  chamber(14.2, -81, -63, (c) => 1.06 * Math.sqrt(1 - ((c + 72) / 10.4) ** 2)),
];
/** Radius of a room, inside the wall. */
export const INNER = R - 15;
/** The head of the tower, a third wider than the shaft: its radius, the world row of its rim, and its height below that. */
const HEAD = 150;
export const RIM = -1100;
const CROWN_H = 100;
const CROWN_W = 96;
/** The battlement on the rim: how many merlons, how high they and the gaps between them are, and the radius inside it. */
const MERLONS = 16;
const TALL = 21;
const LOW = 6;
const YARD = 141;
const REACH = 330;
const SOFT = 44;
/** Columns either side of its middle that the opening can reach. */
const HALF = 140;
const wrap = (col: number) => ((col % TURN) + TURN) % TURN;
/** Radius of the shaft at each world row. */
const RADIUS = Int16Array.from({ length: GROUND + SKY + 20 }, (_, i) => radius(i - SKY));

function radius(y: number) {
  if (y > GALLERY - 12 && y < GALLERY + 10) return R + 15;
  if (y >= GALLERY + 10 && y < GALLERY + 34) return Math.round(R + 15 - 15 * ((y - GALLERY - 10) / 24) ** 0.8);
  return y > GROUND - 92 ? Math.round(R + 26 * clamp((y - GROUND + 92) / 92) ** 1.7) : R;
}

export type View = {
  /** Screen column of the tower's axis. */
  cx: number;
  /** How far the tower has turned, in radians. */
  turn: number;
  /** World row level with the eye, and how strongly rings above and below it bend. */
  eye: number;
  bend: number;
  /** 0 closed to 1 open, spreading from the staff light at (fromX, fromY): screen column, world row. */
  open: number;
  /** Which wall that is, and whether the light behind it has gone. */
  floor: number;
  dark: boolean;
  fromX: number;
  fromY: number;
};

/** Screen row of a point at world row v and depth z, where z runs from R nearest to -R at the back. */
export const project = (view: View, v: number, z: number) => {
  const b = (view.bend * z) / R;
  return (v - b * view.eye) / (1 - b);
};

/** The shaft is a wrap-around texture. Every screen column picks one whole texture column, so stones squeeze towards the edges. */
export class Tower {
  private readonly value: Uint8Array;
  private readonly paint: Uint8Array;
  private readonly offset: Int8Array;
  private readonly rows: number;
  private readonly line = new Int16Array(4096);
  /** The last tower drawn, empty pixels as 0. It is only worked out again when the view changes. */
  private layer = new Uint32Array(0);
  private inside = new Uint8Array(0);
  private drawn = '';
  private readonly gone = new Float32Array(20 * TURN);
  /** Of every pixel that looks into a room: where on its walls, floor or ceiling that is, and how bright the stone. */
  readonly spot: { x: Float32Array; v: Float32Array; z: Float32Array; tone: Float32Array };
  private readonly crown: Uint8Array;
  private readonly circle: Pixels;

  constructor(img: HTMLImageElement, crown: HTMLImageElement, circle: HTMLImageElement, size: number) {
    this.circle = read(circle);
    this.spot = { x: new Float32Array(size), v: new Float32Array(size), z: new Float32Array(size), tone: new Float32Array(size) };
    this.crown = Uint8Array.from(read(crown).px, (v) => v & 255);
    const { px } = read(img);
    this.value = Uint8Array.from(px, (v) => v & 255);
    this.paint = Uint8Array.from(px, (v) => (v >> 8) & 255);
    this.offset = Int8Array.from(px, (v) => ((v >> 16) & 255) - 128);
    this.rows = img.height;
  }

  /** How far each stone of the opening has dissolved. Whole stones share one value, so they leave one by one. */
  private dissolve(view: View) {
    const spot = Math.asin(clamp((view.fromX - view.cx) / R, -1, 1)) * R;
    const { at, first, last, gap } = ROOMS[view.floor];
    this.gone.fill(-1);
    for (let course = first; course <= last; course++) {
      const arch = gap(course);
      for (let across = -HALF; across <= HALF; across++) {
        const c = wrap(Math.round(at * R + TURN / 2) + across);
        const id = hash(course * 57 + c);
        const inside = Math.abs(across) < (1.0 + 0.1 * id) * R * arch;
        const here = across + (at - view.turn) * R;
        const far = Math.sqrt((here - spot) ** 2 + ((course + 0.5) * COURSE - view.fromY) ** 2);
        this.gone[(course - first) * TURN + c] = inside ? (view.open * (REACH + SOFT * 2) - far - id * SOFT) / SOFT : -1;
      }
    }
  }

  private solidity({ first, last }: Room, col: number, v: number) {
    const course = Math.floor(v / COURSE);
    if (course < first || course > last) return -1;
    const c = col + this.offset[(Math.floor(v) + SKY) * TURN + col];
    return this.gone[(course - first) * TURN + (c < 0 ? c + TURN : c >= TURN ? c - TURN : c)];
  }

  /** Draws the tower and marks in `room` the pixels through which the inside can be seen. */
  draw(frame: Frame, view: View, room: Uint8Array) {
    const { px, w, h, top } = frame;
    const { cx, turn, eye, bend, open, floor, dark, fromX, fromY } = view;
    const key = [w, h, top, cx, turn, eye, bend, open, floor, dark, ...(open > 0 && open < 1 ? [fromX, fromY] : [])].join();
    if (key !== this.drawn) {
      this.drawn = key;
      this.layer = new Uint32Array(w * h);
      this.inside = new Uint8Array(w * h);
      this.build({ px: this.layer, w, h, top }, view, this.inside);
      this.top({ px: this.layer, w, h, top }, view);
    }
    room.set(this.inside);
    for (let p = 0; p < px.length; p++) if (this.layer[p]) px[p] = this.layer[p];
  }

  private build({ px, w, h, top }: Frame, view: View, room: Uint8Array) {
    const { cx, eye, bend } = view;
    if (view.open > 0) this.dissolve(view);
    const chamber = ROOMS[view.floor];
    const spin = view.turn * R + TURN / 2;
    const row = this.line;
    for (let sx = Math.max(0, cx - R - 27); sx < Math.min(w, cx + R + 27); sx++) {
      const u = sx + 0.5 - cx;
      const cos = Math.sqrt(Math.max(0, 1 - (u / R) ** 2));
      // Whole courses move together; a stretched one repeats its middle row, so joints stay one pixel thick.
      const b = bend * cos;
      const at = (course: number) => Math.round((course * COURSE - b * eye) / (1 - b)) - top;
      let course = Math.floor((top + b * (eye - top)) / COURSE) - 1;
      for (let from = at(course); from < h; course++) {
        const to = at(course + 1);
        for (let sy = Math.max(0, from); sy < Math.min(h, to); sy++) {
          const i = sy - from;
          row[sy] = course * COURSE + (i < 6 ? i : Math.max(5, i - (to - from - COURSE)));
        }
        from = to;
      }
      let r = 0;
      let col = 0;
      let light = 0;
      for (let sy = 0; sy < h; sy++) {
        const y = top + sy;
        if (y > GROUND + 4 + 8 * cos) break;
        const radius = RADIUS[y + SKY] ?? R;
        if (Math.abs(u) >= radius) continue;
        if (radius !== r) {
          r = radius;
          const a = Math.asin(u / r);
          col = wrap(Math.floor(a * R + spin));
          light = 1.02 - 0.74 * (a / Math.PI + 0.5) ** 0.85 + 0.1 * Math.exp(-(((a - 1.38) / 0.12) ** 2));
          if (a < -1.32) light += 0.22;
        }
        // The masonry repeats for the last few courses, up under the head.
        const v = row[sy] < -SKY && row[sy] > RIM + 50 ? row[sy] + 3 * COURSE : row[sy];
        if (v + SKY < 0 || v + SKY >= this.rows) continue;
        const dither = BAYER[(y & 3) * 4 + (sx & 3)];
        const p = sy * w + sx;
        if (view.open > 0) {
          const gone = this.solidity(chamber, col, v) - dither;
          if (gone > 0) {
            px[p] = this.behind(view, chamber, u, y, dither, room, p);
            continue;
          }
          if (gone > -0.5 && view.open < 1) {
            px[p] = EDGE[Math.min(3, Math.floor(-gone * 8))];
            continue;
          }
        }
        const t = (v + SKY) * TURN + col;
        const paint = this.paint[t];
        if (paint === 255) {
          px[p] = STONE[clamp(Math.floor(((this.value[t] / 200) * light * 1.06 + 0.03) * 8 + 0.5 + (dither - 0.5) * 0.75), 0, 8)];
        } else {
          const colour = view.dark && paint >= 64 && v > ROOMS[2].ceiling && v < ROOMS[2].floor ? STONE[1] : PAINT[paint & 63];
          px[p] = paint < 64 && (0.56 - light) * 1.8 > dither ? DARK.get(colour) ?? colour : colour;
        }
      }
    }
  }

  /** Where a stone is gone, look on: first through the thickness of the wall, then into the room. */
  private behind(view: View, chamber: Room, u: number, y: number, dither: number, room: Uint8Array, p: number) {
    const { ceiling, floor } = chamber;
    const tilt = (view.bend * (view.eye - y)) / R;
    const tone = (v: number) => STONE[clamp(Math.floor(v * 8 + 0.5 + (dither - 0.5) * 0.8), 0, 8)];
    for (let r = R - 1; r > INNER; r -= 2) {
      if (Math.abs(u) >= r) return STONE[1];
      const a = Math.asin(u / r);
      const v = y + tilt * r * Math.cos(a);
      if (this.solidity(chamber, wrap(Math.floor((a + view.turn) * R + TURN / 2)), v) > dither) continue;
      const joint = Math.floor(v) % COURSE === 0 || (R - r) >> 1 === 4;
      const lit = v >= floor ? 0.95 : v < ceiling + 1 ? 0.3 : u < 0 ? 0.7 : 0.82;
      return tone(lit - (R - r) * 0.016 - (joint ? 0.25 : 0));
    }
    room[p] = 1;
    const back = Math.sqrt(INNER ** 2 - u * u);
    const edge = tilt < 0 ? floor : ceiling;
    const z = tilt === 0 ? -R : (edge - y) / tilt;
    if (z > -back) {
      const ring = Math.hypot(u, z);
      if (tilt > 0 && view.floor === 0) return WOOD[(((u + 200) | 0) % 24 < 7 ? 2 : 0) + (z > dither * 60 - 60 ? 1 : 0)];
      const spoke = Math.floor(((Math.atan2(z, u) + 4) * 3 * Math.ceil(ring / 17)) / 2);
      const joint = ring % 17 < 1.5;
      return tone(this.mark(p, u, edge, z, 0.36 + 0.12 * hash(spoke + Math.ceil(ring / 17) * 31) - (joint ? 0.24 : 0)));
    }
    const a = Math.asin(u / INNER);
    const v = Math.floor(y - tilt * back);
    const t = (v + SKY) * TURN + wrap(Math.floor((view.turn + Math.PI - a) * R + TURN / 2));
    // Darkest up under the beams and in the corners, so the round shape reads before any light falls on it.
    this.mark(p, u, v, -back, this.value[t] / 200);
    return tone((this.value[t] / 200) * (0.5 + 0.26 * Math.cos(a)) * (0.7 + 0.4 * clamp((v - ceiling) / 90)));
  }

  private mark(p: number, x: number, v: number, z: number, tone: number) {
    const { spot } = this;
    spot.x[p] = x;
    spot.v[p] = v;
    spot.z[p] = z;
    return (spot.tone[p] = tone);
  }

  /** The head of the tower. It flares out over the shaft on corbels, and turns with it. */
  private top(frame: Frame, view: View) {
    const { px, w, h, top } = frame;
    const { cx, eye, bend, turn } = view;
    if (RIM + CROWN_H + 60 < top || RIM - 90 > top + h) return;
    const head = HEAD;
    if (view.eye < RIM) this.roof(frame, view);
    this.battlement(frame, view, 1);
    for (let sx = 0; sx < w; sx++) {
      const u = sx + 0.5 - cx;
      if (Math.abs(u) >= head) continue;
      const b = bend * Math.sqrt(1 - (u / head) ** 2);
      const at = (course: number) => Math.round((RIM + course * COURSE - b * eye) / (1 - b)) - top;
      let last = -1;
      let col = 0;
      let light = 0;
      for (let course = 0; course * COURSE < CROWN_H; course++) {
        const from = at(course);
        const to = at(course + 1);
        for (let sy = Math.max(0, from); sy < Math.min(h, to); sy++) {
          const i = sy - from;
          const v = course * COURSE + (i < 6 ? i : Math.max(5, i - (to - from - COURSE)));
          if (v >= CROWN_H) break;
          const radius = v < 56 ? head : Math.round(mix(head, R, clamp((v - 56) / (CROWN_H - 62)) ** 0.7));
          if (Math.abs(u) >= radius) continue;
          if (radius !== last) {
            last = radius;
            const a = Math.asin(u / radius);
            col = ((Math.floor((a + turn) * head) % CROWN_W) + CROWN_W) % CROWN_W;
            light = 1.02 - 0.6 * (a / Math.PI + 0.5) ** 0.85;
          }
          const dither = BAYER[((sy + top) & 3) * 4 + (sx & 3)];
          px[sy * w + sx] = STONE[clamp(Math.floor((this.crown[v * CROWN_W + col] / 200) * light * 8 + 0.5 + (dither - 0.5) * 0.75), 0, 8)];
        }
      }
    }
  }

  /** The terrace seen from above: the far battlement, the round floor and the magic circle on it. */
  private roof(frame: Frame, view: View) {
    const { px, w, h, top } = frame;
    const { cx, eye, bend, turn } = view;
    this.battlement(frame, view, -1);
    const drop = RIM - eye;
    const { circle } = this;
    for (let sx = Math.max(0, cx - YARD); sx < Math.min(w, cx + YARD); sx++) {
      const u = sx + 0.5 - cx;
      const reach = Math.sqrt(YARD * YARD - u * u);
      const row = (z: number) => Math.round(eye + drop / (1 - (bend * z) / HEAD)) - top;
      for (let sy = Math.max(0, row(-reach)); sy < Math.min(h, row(reach)); sy++) {
        const z = ((1 - drop / (sy + top + 0.5 - eye)) * HEAD) / bend;
        const p = sy * w + sx;
        // Where this spot lies on the circle as it is drawn, which is how it looks once he has landed.
        const ty = Math.round(264 / (1 - (0.2 * z) / HEAD) - 254.5);
        const tx = Math.floor(u + circle.w / 2);
        const rune = tx >= 0 && tx < circle.w && ty >= 0 && ty < circle.h ? circle.px[ty * circle.w + tx] : 0;
        if (rune >>> 24) {
          px[p] = rune;
          continue;
        }
        const ring = Math.hypot(u, z) / 20;
        const lap = Math.floor(ring);
        const count = Math.max(1, Math.round(lap * 3.2 + 2));
        const slab = (Math.atan2(z, u) / (Math.PI * 2) + turn / (Math.PI * 2) + 9) * count + lap * 0.37;
        const joint = (ring - lap) * 20 < 1.4 || (slab - Math.floor(slab)) * ((ring * 20 * Math.PI * 2) / count) < 1.2;
        const shade = clamp((reach + z) / 26) * 0.12 - 0.12;
        const tone = 0.5 + 0.18 * (hash((Math.floor(slab) % count) + lap * 41) - 0.5) - 0.0005 * u - (joint ? 0.25 : 0) + shade;
        const dither = BAYER[((sy + top) & 3) * 4 + (sx & 3)];
        px[p] = STONE[clamp(Math.floor(tone * 8 + 0.5 + (dither - 0.5) * 0.8), 0, 8)];
      }
    }
  }

  /** Half of the ring of merlons on the rim: side 1 is the half towards us, seen from outside, -1 the far half, from inside. */
  private battlement({ px, w, h, top }: Frame, view: View, side: 1 | -1) {
    const { cx, eye, bend, turn } = view;
    const face = side > 0 ? HEAD : YARD;
    const beyond = side > 0 ? YARD : HEAD;
    for (let sx = Math.max(0, cx - HEAD); sx < Math.min(w, cx + HEAD); sx++) {
      const u = sx + 0.5 - cx;
      const spot = (r: number) => {
        const a = Math.asin(clamp(u / r, -1, 1));
        const lap = ((side > 0 ? a : Math.PI - a) + turn) * (MERLONS / (Math.PI * 2)) + 40;
        return { b: (bend * side * r * Math.cos(a)) / HEAD, lap, part: lap - Math.floor(lap), a };
      };
      const near = spot(face);
      const far = spot(beyond);
      const width = (Math.PI * 2 * face) / MERLONS;
      const row = (v: number, b: number) => Math.round((v - b * eye) / (1 - b)) - top;
      const paint = (from: number, to: number, tone: (sy: number) => number) => {
        for (let sy = Math.max(0, from); sy < Math.min(h, to); sy++) {
          const dither = BAYER[((sy + top) & 3) * 4 + (sx & 3)];
          px[sy * w + sx] = STONE[clamp(Math.floor(tone(sy) * 8 + 0.5 + (dither - 0.5) * 0.75), 0, 8)];
        }
      };
      const high = (part: number) => (part < 0.6 ? TALL : LOW);
      // The moon stands to the left, so it falls on the outside there and on the inside to the right.
      const light = 1.02 - 0.6 * (0.5 + (side * near.a) / Math.PI) ** 0.85;
      // The top, as thick as the wall, when seen from above.
      const deep = row(RIM - high(far.part), far.b);
      const edge = row(RIM - high(near.part), near.b);
      paint(Math.min(deep, edge), Math.max(deep, edge), () => (deep < edge === side > 0 ? 0.86 : 0.2) * (0.5 + light / 2));
      if (Math.abs(u) >= face) continue;
      const across = near.part * width;
      const block = Math.floor(near.lap) * 7;
      paint(edge, row(RIM, near.b) + 1, (sy) => {
        const v = RIM - (eye + (sy + top - eye) * (1 - near.b));
        const course = Math.floor(v / 8);
        const seam = sy > edge && Math.floor((v + 1 - near.b) / 8) !== course;
        const upright = Math.abs(across - (course & 1 ? 12 : 23)) < 0.6;
        const cap = sy - edge < 2 ? 0.34 : 0;
        const corner = near.part < 0.6 ? (across < 1.6 ? 0.18 : across > 0.6 * width - 1.6 ? -0.2 : 0) : -0.08;
        return (0.6 + 0.16 * (hash(block + course * 3 + (across > (course & 1 ? 12 : 23) ? 1 : 0)) - 0.5) + cap + corner - (cap === 0 && (seam || upright) ? 0.3 : 0)) * light;
      });
    }
  }
}
