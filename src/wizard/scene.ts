import palette from './palette.json';
import lights from './lights.json';
import { Dragon, GONE } from './dragon';
import { BAYER, EMBERS, SPELL, WARM, clamp, fract, hash, mix, smooth } from './pixels';
import { SAILED, Sea } from './sea';
import { RISEN, Star, drawStar } from './star';
import { Terrace, runeSpots } from './summit';
import { R, RIM, ROOMS, Tower, project, type View } from './tower';

/** Everything here is in art pixels. One art pixel is `scale` CSS pixels, everywhere on the site. */
const WORLD_H = 840;
const GROUND_Y = 772;
const SKY_H = 440;
const FOOT_Y = 800;
const FRAME = { w: 104, h: 116, foot: 108 };
const FLY = { w: 150, h: 116 };
const ANIM_FPS = 10;
/** Share of the climb after which he hovers and the wall starts to open. */
const ARRIVE = 0.82;
/** Share of a climb in which the wall he leaves closes again. */
const LEAVE = 0.14;
/** The cloud banks behind the tower, far to near: rows down per row climbed, and where they slow to that. */
const BANKS = [[0.05, 210], [0.12, 170], [0.24, 133], [0.45, 0]];
const SLOWING = 35;
/** Buttresses around the foot of the tower, as angles from the door. */
const BUTTRESSES = [-1.4, 1.4, 2.6, -2.6];

const NAMES = [
  'sky', 'moon', 'cloud-a', 'cloud-b', 'peaks', 'forest-far', 'forest-near', 'ground', 'mist', 'tower', 'buttress', 'steps', 'wizard', 'flyer',
  'dragon-head', 'dragon-wing', 'dragon-folded', 'dragon-claw', 'crown', 'clouds', 'ship', 'ship-far', 'dragon-far',
  'circle', 'rune-email', 'rune-linkedin', 'rune-github',
] as const;
type Art = Record<(typeof NAMES)[number], HTMLImageElement>;

export async function loadArt(): Promise<Art> {
  const entries = await Promise.all(
    NAMES.map(async (name) => {
      const img = new Image();
      img.src = `/wizard/${name}.png`;
      await img.decode();
      return [name, img] as const;
    }),
  );
  return Object.fromEntries(entries) as Art;
}

/** How he is drawn at each point of the circle. The staff light is measured from the middle of the sprite. */
const VIEWS = {
  near: { row: 0, light: [58, -38] },
  mid: { row: 1, light: [42, -27] },
  far: { row: 2, light: [29, -19] },
  away: { row: 3, light: [39, -22] },
  closer: { row: 4, light: [-33, -25] },
};

export class Scene {
  readonly scale: number;
  /** How far the camera has climbed at each floor, in art pixels. */
  readonly climbs: number[];
  /** Room for the title beside the tower; otherwise it sits on top of it. */
  readonly wide: boolean;
  /** Where the wall opens, for the control that lies over it. */
  readonly opening: { x: number; y: number; w: number; h: number };
  /** Where the summit's three links hang. */
  readonly runes: ReturnType<typeof runeSpots>;
  /** When the dragon, the ship and the star were set free, on the clock passed to render. */
  freedAt: (number | null)[] = [null, null, null];
  private readonly w: number;
  private readonly h: number;
  /** Extra courtyard below the wizard on narrow screens, where the start button sits. */
  private readonly below: number;
  private readonly eyeAt: number;
  private readonly orbit: number;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly tower: Tower;
  private readonly dragon: Dragon;
  private readonly sea: Sea;
  private readonly star: Star;
  private readonly terrace: Terrace;
  private readonly room: Uint8Array;
  /** Cloud from thin to solid, in the same 4x4 dither as everything else. */
  private readonly haze: CanvasPattern[];
  private drawn = '';

  constructor(private readonly canvas: HTMLCanvasElement, private readonly art: Art, cssW: number, cssH: number) {
    this.scale = Math.max(2, Math.min(Math.round(cssH / 300), Math.floor(cssW / 190)));
    this.w = Math.ceil(cssW / this.scale);
    this.h = Math.ceil(cssH / this.scale) + 1; // spare row for the sub-pixel camera
    const { w, h } = this;
    this.wide = w >= 300;
    this.below = this.wide ? 0 : 20;
    this.orbit = this.wide ? 156 : 140;
    this.eyeAt = Math.round(h * (this.wide ? 0.5 : 0.4));
    const base = WORLD_H + this.below - h;
    this.climbs = [0, ...ROOMS.map((room) => base - (room.eye - this.eyeAt)), base - (RIM - h + 50)];
    canvas.width = w;
    canvas.height = h;
    canvas.style.width = `${w * this.scale}px`;
    canvas.style.height = `${h * this.scale}px`;
    this.ctx = canvas.getContext('2d', { willReadFrequently: true })!;
    this.tower = new Tower(art.tower, art.crown, art.circle, w * h);
    this.sea = new Sea(art, w * h);
    this.star = new Star();
    this.terrace = new Terrace(art, w, h);
    this.dragon = new Dragon(art, !this.wide);
    this.room = new Uint8Array(w * h);
    this.haze = BAYER.map((_, step) => {
      const tile = document.createElement('canvas');
      tile.width = tile.height = 4;
      const t = tile.getContext('2d')!;
      t.fillStyle = palette.night3;
      BAYER.forEach((v, i) => (step + 1) / 16 > v && t.fillRect(i & 3, i >> 2, 1, 1));
      return this.ctx.createPattern(tile, 'repeat')!;
    });
    this.runes = runeSpots(w, h);
    const reach = Math.min(96, Math.floor(w / 2) - 4);
    this.opening = { x: this.axis(1, 0) - reach, y: this.eyeAt - (ROOMS[0].eye - ROOMS[0].ceiling), w: reach * 2, h: ROOMS[0].floor - ROOMS[0].ceiling };
  }

  /** Screen column of the tower, on the leg above floor `leg`. */
  private axis(leg: number, e: number, side = 0) {
    const pan = smooth(clamp(Math.min(e, 1 - e) * 5)) * side * (this.wide ? 16 : 80);
    const [ground, up] = this.wide ? [0.69, 0.59] : [0.62, 0.5];
    const at = leg === 0 ? mix(ground, up, smooth(e)) : leg === 3 ? mix(up, 0.5, smooth(clamp((e - 0.45) / 0.35))) : up;
    return Math.round(this.w * at - pan);
  }

  /** position: 0 is the gate, 1 to 3 the floors, 4 the summit. way: 1 climbing, -1 going down. still: no movement, for reduced motion. */
  render(position: number, seconds: number, way: number, still: boolean) {
    const { h, wide, climbs } = this;
    // Between two floors: the wall behind him closes, he flies round, the next wall opens.
    const leg = Math.min(3, Math.floor(position));
    const q = position - leg;
    const leave = leg ? LEAVE : 0;
    const flight = clamp((q - leave) / ((leg === 3 ? 0.97 : ARRIVE) - leave));
    const lift = leg === 0 ? clamp(flight / 0.08) : leg === 3 ? clamp((1 - flight) / 0.06) : 1;
    const g = leg === 0 ? clamp((flight - 0.05) / 0.95) : flight;
    const e = mix(g, smooth(g), 0.7);
    const climb = mix(climbs[leg], climbs[leg + 1], e);
    const climbPx = Math.floor(climb);
    // Whole art pixels are drawn; the remainder moves the canvas itself, so the climb is smooth on one grid.
    this.canvas.style.transform = `translate3d(0, ${(climb - climbPx - 1) * this.scale}px, 0)`;
    const tick = still ? 0 : Math.floor(seconds * ANIM_FPS);
    const key = `${tick}|${climbPx}|${position.toFixed(4)}|${way}|${this.freedAt}`;
    if (key === this.drawn) return;
    this.drawn = key;
    const time = tick / ANIM_FPS;
    const { ctx, art, w, tower, room } = this;
    const leaving = leg > 0 && q < LEAVE;
    const open = leaving ? 1 - q / LEAVE : leg === 3 ? 0 : clamp((q - ARRIVE) / (1 - ARRIVE));
    const floor = leg === 3 || leaving ? leg - 1 : leg;
    /** Seconds since each thing was freed. */
    const since = this.freedAt.map((at) => (at === null ? null : still ? 1e3 : seconds - at));
    const loose = open > 0 ? since[floor] : null;

    const top = WORLD_H + this.below - h - climbPx;
    // One full circle for each floor: across the front, behind, and round to beside the opening.
    const gate = Math.asin((wide ? -74 : -68) / this.orbit);
    const rest = Math.asin((wide ? -140 : -44) / this.orbit) + Math.PI * 2;
    const angle = leg === 0 ? mix(gate, rest, e) : rest + Math.PI * 2 * (leg - 1 + (leg === 3 ? Math.min(1, e / 0.72) : e));
    const [side, depth] = [Math.sin(angle), Math.cos(angle)];
    const cx = this.axis(leg, e, side);
    const facing = [0, ...ROOMS.map((r) => r.at), 17];
    const turn = mix(facing[leg], facing[leg + 1], smooth(clamp(leg === 0 ? (e - 0.08) / 0.92 : leg === 3 ? e / 0.75 : e)));
    // Over the edge of the roof the view tips down, until the terrace lies open.
    const over = smooth(clamp((e - 0.4) / 0.6));
    const settle = leg === 0 ? smooth(clamp(e * 2.5)) : 1;
    const view: View = {
      cx, turn, eye: Math.round(leg === 3 ? top + mix(this.eyeAt, h - 314, over) : mix(734, top + this.eyeAt, settle)), bend: leg === 3 ? mix(0.14, 0.2, over) : mix(0.042, 0.14, settle),
      open, floor, dark: (since[2] ?? 0) > 0.9, fromX: 0, fromY: 0,
    };

    // Him: standing, then in the air, then hovering again on arrival.
    const flying = leg === 0 ? flight > 0.08 && flight < 0.985 : leg === 3 ? flight > 0.02 && flight < 0.94 : flight > 0.02 && flight < 0.985;
    const land = leg === 3 ? smooth(clamp((e - 0.7) / 0.3)) : 0;
    const bob = lift === 1 ? 2.4 * Math.sin(time * 1.9) : 0;
    const wx = Math.round(mix(cx + this.orbit * side, w / 2, land));
    const hover = wide ? this.eyeAt + 58 : h - 26;
    const foot = Math.round((leg === 0 ? mix(FOOT_Y - (WORLD_H + this.below - h), hover, e) - 34 * smooth(lift) * (1 - e) : mix(hover, h - 30, land) - 36 * Math.sin(land * Math.PI)) - bob);
    const pose = depth > 0.6 ? VIEWS.near : depth > 0.3 ? VIEWS.mid : depth < -0.3 ? VIEWS.far : side * way > 0 ? VIEWS.away : VIEWS.closer;
    const flip = pose === VIEWS.away ? side > 0 : pose === VIEWS.closer ? side > 0 : depth * way < 0;
    const cast = loose !== null && loose < 1.1 ? Math.sin((loose / 1.1) * Math.PI) : 0;
    const crystal = flying
      ? { x: wx + pose.light[0] * (flip ? -1 : 1), y: foot - 52 + pose.light[1] }
      : { x: wx + 26 + Math.round(2 * lift), y: foot - 92 - Math.round(8 * lift) };
    view.fromX = crystal.x;
    view.fromY = crystal.y + top;
    const wizard = () => {
      if (flying) {
        const x = wx - FLY.w / 2;
        ctx.save();
        if (flip) ctx.setTransform(-1, 0, 0, 1, 2 * wx, 0);
        ctx.drawImage(art.flyer, (tick % 8) * FLY.w, pose.row * FLY.h, FLY.w, FLY.h, x, foot - 52 - FLY.h / 2, FLY.w, FLY.h);
        ctx.restore();
      } else {
        const frame = lift === 0 ? tick % 8 : lift < 1 ? 8 + Math.floor(lift * 4) : 12 + (tick % 8);
        ctx.drawImage(art.wizard, frame * FRAME.w, 0, FRAME.w, FRAME.h, wx - FRAME.w / 2, foot - FRAME.foot, FRAME.w, FRAME.h);
      }
      this.sparks(crystal, wx, foot, lift, time, flying ? depth * way : 0, pose === VIEWS.far);
    };

    this.backdrop(climb, turn, time, top);
    const below = climbs[4] - climbPx;
    const visitors = this.terrace.draw(ctx, time, below, since.map((at) => at !== null));
    const buttress = (front: boolean) => {
      for (const at of BUTTRESSES) {
        const near = Math.cos(at - turn);
        if (near > 0 !== front || GROUND_Y - 142 > top + h) continue;
        const x = Math.round(cx + Math.sin(at - turn) * 117) - 27;
        // Sinking into the wall as it passes the edge of the tower.
        const cut = front ? Math.round(24 * (1 - clamp(near / 0.17))) : 0;
        ctx.drawImage(art.buttress, x < cx - 27 ? 0 : cut, 0, 54 - cut, 162, x < cx - 27 ? x : x + cut, 632 - top, 54 - cut, 162);
      }
    };
    buttress(false);
    if (depth < 0) wizard();

    let image = ctx.getImageData(0, 0, w, h);
    let px = new Uint32Array(image.data.buffer);
    const shine = 44 + 26 * lift + 60 * cast;
    if (depth < 0) this.glow(px, crystal.x, crystal.y, shine * 0.7, 1, SPELL, top);
    const frame = { px, w, h, top };
    if (since[2] !== null && leg === 3) drawStar(frame, this.terrace.star.x, this.terrace.star.y - Math.round(below * 0.7), 8, time, () => true);
    tower.draw(frame, view, room);
    if (leg < 2 && (since[0] === null || since[0] < GONE) && (leg === 0 ? e > 0.4 : e < 0.5)) this.dragon.draw(frame, view, room, time, since[0]);
    if (open > 0 && floor === 0 && (loose === null || loose < 0.9)) {
      const { x, y, glow } = this.dragon.mouth;
      this.glow(px, x, y - top, 160, 0.4 + 1.1 * glow, WARM, top, room);
      this.glow(px, x, y - top, 66, 0.25 + 1.2 * glow, EMBERS, top, room);
    }
    if (open > 0 && floor === 1) {
      this.sea.draw(frame, view, room, tower.spot, time, loose);
      if (loose === null || loose < SAILED) for (const { x, y } of this.sea.lamps) this.glow(px, x, y, 30, 0.8, WARM, top);
    }
    if (open > 0 && floor === 2) {
      const { at } = this.star;
      if (loose === null || loose < RISEN) this.glow(px, at.x, at.y, at.out ? 190 : 150, at.out ? 1.1 : 0.45, WARM, top);
      this.star.draw(frame, view, room, tower.spot, time, loose);
    }
    ctx.putImageData(image, 0, 0);

    buttress(true);
    ctx.drawImage(art.steps, cx - 68, GROUND_Y + 12 - top);
    if (lift < 0.6) this.shadow(wx, leg ? h - 30 : FOOT_Y - top, Math.round(26 * (1 - lift)));
    // On his way through the clouds one passes in front of him; once above it he stays in front.
    const clear = depth >= 0 && climb > climbs[1] + 350;
    if (clear) this.bank(4, climb, turn, time);
    if (depth >= 0) wizard();
    if (loose !== null && loose < 1.4 && !still) this.bolt(crystal, cx, loose);
    this.fireflies(time, top);
    this.strip(art.mist, -turn * 190 - time * 5, h - 30 + Math.abs(climbs[1] - climb) * 1.25);
    if (!clear) this.bank(4, climb, turn, time);

    image = ctx.getImageData(0, 0, w, h);
    px = new Uint32Array(image.data.buffer);
    lights.forEach(([col, row], i) => {
      const a = col / R - turn;
      const facing = Math.cos(a);
      if (facing < 0.1) return;
      const lantern = i >= lights.length - 2;
      const flicker = 1 - 0.12 * hash(tick + i * 31);
      this.glow(px, cx + R * Math.sin(a), project(view, row, R * facing) - top, lantern ? 46 : 38, (lantern ? 1.15 : 0.62) * flicker * clamp(facing * 3), WARM, top);
    });
    for (const { x, y, r: radius, k, warm } of visitors) this.glow(px, x, y, radius, k, warm ? WARM : SPELL, top);
    if (depth >= 0) this.glow(px, crystal.x, crystal.y, shine, 1.05 + 0.12 * Math.sin(time * 3.1) + cast, SPELL, top);
    ctx.putImageData(image, 0, 0);
  }

  /** One image repeated sideways, at any offset. */
  private strip(img: HTMLImageElement, x: number, y: number) {
    if (y > this.h) return;
    for (let i = ((Math.round(x) % img.width) + img.width) % img.width - img.width; i < this.w; i += img.width) this.ctx.drawImage(img, i, Math.round(y));
  }

  /** Far things pass slowly and near things fast, both as he rises and as the view swings round the tower. */
  private backdrop(climb: number, turn: number, time: number, top: number) {
    const { ctx, art, w, h } = this;
    const { climbs } = this;
    const home = this.axis(0, 0);
    const last = smooth(clamp((climb - climbs[3]) / (climbs[4] - climbs[3])));
    ctx.fillStyle = palette.ink;
    ctx.fillRect(0, 0, w, h);
    this.strip(art.sky, turn * 14, h - SKY_H + Math.min(climb * 0.06, Math.max(0, SKY_H - h)));
    ctx.drawImage(art.moon, Math.round(mix(home - 210 + turn * 5, w * (this.wide ? 0.36 : 0.22) - 52, last)), Math.round(mix(86 + climb * 0.02 - Math.max(0, climb - climbs[1]) * 0.07, h * (this.wide ? 0.16 : 0.48), last)));
    const drift = (img: HTMLImageElement, x: number, y: number, speed: number, swing: number) => {
      const span = w + img.width;
      ctx.drawImage(img, Math.round((x + time * speed + turn * swing + img.width) % span) - img.width, Math.round(y));
    };
    drift(art['cloud-a'], -46, 112 + climb * 0.1, 1.6, 40);
    this.strip(art.peaks, -100 + turn * 50, h - 190 + climb * 0.2);
    drift(art['cloud-b'], 50, 66 + climb * 0.16, 2.6, 60);
    // Each row of trees stands on its own dark floor, which shows once the rows drift apart.
    const trees = (img: HTMLImageElement, x: number, y: number, floor: string) => {
      this.strip(img, x, y);
      ctx.fillStyle = floor;
      ctx.fillRect(0, Math.round(y) + img.height, w, h);
    };
    trees(art['forest-far'], -60 + turn * 90, h - 136 + climb * 0.34, palette.night1);
    trees(art['forest-near'], -20 + turn * 130, h - 118 + climb * 0.55, palette.ink);
    this.strip(art.mist, turn * 110 + time * 3, h - 82 + Math.abs(climbs[1] - climb) * 0.62);
    this.strip(art.ground, home - art.ground.width / 2, GROUND_Y - top);
    for (let i = 0; i < 4; i++) this.bank(i, climb, turn, time);
  }

  /**
   * One bank of the cloud sea. The nearest behind the tower is the lowest and falls at one speed; each farther one
   * follows a little above it and slows down once he is over it, so they pass him in turn and never change order. The one in front
   * of the tower comes down a little faster, settles in as the lowest of them and sinks on at their speed.
   */
  private bank(i: number, climb: number, turn: number, time: number) {
    const { ctx, art, w, h } = this;
    const up = climb - (this.climbs[1] + 250);
    // On a phone the horizon sinks towards the summit, to leave the moon clear.
    const sink = this.wide ? 0 : 80 * clamp((climb - this.climbs[3]) / (this.climbs[4] - this.climbs[3]));
    const row = (bank: number): number => {
      if (bank === 4) {
        const fall = 0.8 * (up + 250) - 66;
        return Math.round(fall - 20 * Math.log1p(Math.exp((fall - row(3) - 28) / 20)));
      }
      const [speed, slows] = BANKS[bank];
      const late = SLOWING * Math.log1p(Math.exp((slows - up) / SLOWING));
      return Math.round(this.eyeAt - 20 + sink + speed * up - (0.45 - speed) * (slows ? late : 0));
    };
    const y = row(i);
    if (y > h || y < -art.clouds.height) return;
    if (i < 4) {
      const y0 = Math.max(0, y + 42);
      const y1 = Math.min(h, i < 3 ? row(i + 1) + 42 : h);
      const thick = Math.round(16 * smooth(clamp((up + 60) / 240)));
      if (y1 > y0 && thick > 0) {
        ctx.save();
        ctx.translate(0, y);
        ctx.fillStyle = this.haze[thick - 1];
        ctx.fillRect(0, y0 - y, w, y1 - y0);
        ctx.restore();
      }
    }
    this.strip(art.clouds, i * 210 + turn * [30, 55, 90, 140, 260][i] - time * (1 + i), y);
  }

  private shadow(cx: number, y: number, r: number) {
    const { ctx } = this;
    ctx.fillStyle = palette.ink;
    for (let i = -2; i < 3; i++) {
      const half = Math.round(r * Math.sqrt(1 - (i / 3) ** 2));
      for (let x = -half; x < half; x++) if ((x + i) & 1 || Math.abs(x) < half - 4) ctx.fillRect(cx + x, Math.round(y) - 1 + i, 1, 1);
    }
  }

  /** Dithered pool of light. The dither is locked to the world, not the screen, so it does not crawl. */
  private glow(px: Uint32Array, cx: number, cy: number, radius: number, strength: number, table: Map<number, number>, top: number, only?: Uint8Array) {
    const { w, h } = this;
    const x0 = Math.max(0, Math.floor(cx - radius));
    const x1 = Math.min(w, Math.ceil(cx + radius));
    const y1 = Math.min(h, Math.ceil(cy + radius));
    for (let y = Math.max(0, Math.floor(cy - radius)); y < y1; y++) {
      const row = ((y + top) & 3) * 4;
      for (let x = x0; x < x1; x++) {
        if (only && !only[y * w + x]) continue;
        const d = Math.sqrt((x - cx) * (x - cx) + (y - cy) * (y - cy)) / radius;
        if ((1 - d) * strength > BAYER[row + (x & 3)]) {
          const lit = table.get(px[y * w + x]);
          if (lit !== undefined) px[y * w + x] = lit;
        }
      }
    }
  }

  /** The spell that sets it free, from the staff into the room. */
  private bolt(crystal: { x: number; y: number }, cx: number, age: number) {
    const { ctx } = this;
    const colours = [palette.spell4, palette.spell3, palette.spell3, palette.spell2];
    for (let i = 0; i < 90; i++) {
      const t = age * 2.2 - hash(i) * 1.1;
      if (t <= 0 || t >= 1) continue;
      const arc = Math.sin(t * Math.PI);
      ctx.fillStyle = colours[Math.floor(t * 4)];
      const x = mix(crystal.x, cx + (hash(i + 5) - 0.5) * 110, t) + 7 * arc * Math.sin(t * 12 + i);
      const y = mix(crystal.y, this.eyeAt + 20 + (hash(i + 8) - 0.5) * 70, t) - 26 * arc;
      const size = i % 4 === 0 ? 3 : i % 2 ? 2 : 1;
      ctx.fillRect(Math.round(x), Math.round(y), size, size);
    }
  }

  /** From the staff always; from the hem once he is in the air, streaming away behind him. */
  private sparks(crystal: { x: number; y: number }, wx: number, footY: number, lift: number, time: number, drive: number, small: boolean) {
    const { ctx } = this;
    const colours = [palette.spell4, palette.spell3, palette.spell3, palette.spell2, palette.spell1];
    const count = 9 + Math.round((small ? 14 : 34) * lift);
    const k = small ? 0.5 : 1;
    for (let i = 0; i < count; i++) {
      const life = 1.1 + hash(i) * 1.3;
      const age = fract(time / life + hash(i + 50));
      const seed = i + Math.floor(time / life + hash(i + 50)) * 97;
      ctx.fillStyle = colours[Math.floor(age * colours.length)];
      const trail = i >= 9;
      const push = drive ? drive * 70 * k : 16;
      const x = trail ? wx - 24 * drive * k - 24 * (drive ? 0 : 1) + hash(seed) * (drive ? 10 : 42) - age * push : crystal.x + (hash(seed) - 0.5) * 12 * k - age * 12;
      const y = trail ? footY - (drive ? 34 : 6) + hash(seed + 7) * (drive ? 20 * k : 8) + age * (drive ? 14 : 40) : crystal.y - age * 22 * k + (hash(seed + 7) - 0.5) * 8 * k;
      const size = age < 0.3 && hash(seed + 3) > 0.6 && !small ? 2 : 1;
      ctx.fillRect(Math.round(x), Math.round(y), size, size);
    }
  }

  private fireflies(time: number, top: number) {
    const { ctx, w } = this;
    for (let i = 0; i < 10; i++) {
      const on = Math.sin(time * (0.9 + hash(i)) + i * 2.1);
      if (on < 0.1) continue;
      ctx.fillStyle = on > 0.6 ? palette.gold4 : palette.gold2;
      const x = hash(i + 9) * w + 7 * Math.sin(time * 0.5 + i);
      const y = GROUND_Y - 16 + hash(i + 20) * 60 + 4 * Math.sin(time * 0.8 + i * 1.7);
      ctx.fillRect(Math.round(x), Math.round(y - top), 1, 1);
    }
  }
}
