import palette from './palette.json';
import gateLights from './lights.json';
import roomLights from './room-lights.json';

/** Everything here is in art pixels. One art pixel is `scale` CSS pixels, everywhere on the site. */
const WORLD_H = 840;
const TOWER_W = 380;
const GROUND_Y = 772;
const SKY_H = 440;
const FOOT_Y = 800;
const FRAME = { w: 104, h: 116, foot: 108 };
const ANIM_FPS = 10;

const ROOM = { w: 720, h: 500 };

const NAMES = [
  'sky', 'moon', 'cloud-a', 'cloud-b', 'peaks', 'forest-far', 'forest-near', 'ground', 'tower', 'wizard',
  'room-robing', 'room-library', 'room-lab', 'room-summit', 'robe-stand', 'mirror', 'mirror-glass', 'staff-rack', 'gallery', 'ledge', 'cauldron', 'circle',
  'tome-octa-coach', 'tome-my-vsaa', 'tome-timerr', 'rune-email', 'rune-linkedin', 'rune-github',
] as const;
type Art = Record<(typeof NAMES)[number], HTMLImageElement>;
type Name = keyof typeof palette;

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

/** Palette colour as a little-endian canvas pixel. */
const pixel = (name: Name) => {
  const v = parseInt(palette[name].slice(1), 16);
  return (0xff000000 | ((v & 0xff) << 16) | (v & 0xff00) | (v >> 16)) >>> 0;
};

/** Light swaps a colour for a brighter palette colour, so lit pixels never leave the palette. */
const swap = (pairs: Partial<Record<Name, Name>>) =>
  new Map(Object.entries(pairs).map(([from, to]) => [pixel(from as Name), pixel(to as Name)]));

const WARM = swap({
  night1: 'wood1', night2: 'wood1', night3: 'wood2', night4: 'parch1', stone1: 'parch1', stone2: 'parch2', stone3: 'parch3', stone4: 'parch4',
  robe1: 'robe2', robe2: 'robe3', robe3: 'robe4', moss1: 'moss2', wood1: 'wood2', wood2: 'wood3',
});
const SPELL = swap({
  ink: 'night2', night1: 'spell1', night2: 'spell1', night3: 'spell1', night4: 'spell2', stone1: 'spell2', stone2: 'spell2', stone3: 'spell3', stone4: 'spell4',
  robe1: 'robe2', robe2: 'robe3', robe3: 'robe4', robe4: 'robe5', wood1: 'wood2', wood2: 'wood3', moss1: 'moss2', moss2: 'spell2',
});
const FROST = swap({
  ink: 'night2', night1: 'night4', night2: 'stone1', night3: 'stone2', night4: 'stone3', stone1: 'stone3', stone2: 'stone4', stone3: 'stone4',
  wood1: 'stone1', wood2: 'stone2', wood3: 'stone3', moss1: 'stone2', moss2: 'stone3', blood: 'stone2', parch1: 'stone3', parch2: 'stone4', gold1: 'stone3',
});
const DARK = swap({
  night1: 'ink', night2: 'ink', night3: 'night1', night4: 'night1', stone1: 'night2', stone2: 'night3', stone3: 'night4', stone4: 'stone1',
  robe2: 'robe1', robe3: 'robe1', robe4: 'robe2', robe5: 'robe3', wood1: 'ink', wood2: 'ink', wood3: 'wood1', gold1: 'wood1', gold2: 'wood2', gold3: 'wood3', gold4: 'gold1',
  parch1: 'wood1', parch2: 'wood2', parch3: 'parch1', parch4: 'parch2', moss1: 'ink', moss2: 'moss1', blood: 'wood2',
});

/** The wizard and the robe stands are drawn in violet; other robes replace that ramp, dark to light. */
const ROBES = {
  violet: ['robe1', 'robe2', 'robe3', 'robe4', 'robe5'],
  midnight: ['ink', 'night2', 'night4', 'stone1', 'stone3'],
  crimson: ['wood1', 'wood2', 'blood', 'blood', 'gold1'],
  moss: ['ink', 'moss1', 'moss1', 'moss2', 'parch2'],
  linen: ['wood2', 'parch1', 'parch2', 'parch3', 'parch4'],
} as const satisfies Record<string, readonly Name[]>;
export type Robe = keyof typeof ROBES;
export type Spell = 'light' | 'snuff' | 'frost' | 'float' | 'smoke' | 'sparks';
const ROBE_IDS = Object.keys(ROBES) as Robe[];
const SPELL_SECONDS = 4.5;
const books = ['tome-octa-coach', 'tome-my-vsaa', 'tome-timerr'] as const;
const runeNames = ['rune-email', 'rune-linkedin', 'rune-github'] as const;

function dye(img: HTMLImageElement, robe: Robe) {
  const c = document.createElement('canvas');
  c.width = img.width;
  c.height = img.height;
  const ctx = c.getContext('2d')!;
  ctx.drawImage(img, 0, 0);
  const data = ctx.getImageData(0, 0, c.width, c.height);
  const px = new Uint32Array(data.data.buffer);
  const table = new Map(ROBES.violet.map((name, i) => [pixel(name), pixel(ROBES[robe][i])]));
  for (let i = 0; i < px.length; i++) px[i] = table.get(px[i]) ?? px[i];
  ctx.putImageData(data, 0, 0);
  return c;
}

const WIPE = (['spell4', 'spell3', 'spell2', 'spell1', 'ink'] as const).map(pixel);

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);

const clamp = (v: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
const smooth = (v: number) => v * v * (3 - 2 * v);
const fract = (v: number) => v - Math.floor(v);
const hash = (n: number) => fract(Math.sin(n * 127.1) * 43758.5453);

/** Scroll progress inside the gate at which the spell starts to cover the screen. */
const WIPE_FROM = 0.72;
/** Share of the first step that belongs to the gate; the rest opens the robing room. */
const GATE_SHARE = 0.86;

type Box = { x: number; y: number; w: number; h: number };
type Light = { x: number; y: number; r: number; k: number };

export class Scene {
  readonly scale: number;
  readonly ascent: number;
  /** Room for the title beside the tower; otherwise it sits on top of it. */
  readonly wide: boolean;
  /** Where the clickable sprites are, in art pixels. */
  readonly spots: { robes: Box[]; tomes: Box[]; runes: Box[] };
  robe: Robe = 'violet';
  private spell: { name: Spell; at: number } | null = null;
  private readonly w: number;
  private readonly h: number;
  private readonly towerX: number;
  private readonly wizardX: number;
  /** Extra courtyard below the wizard on narrow screens, where the start button sits. */
  private readonly below: number;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly wizards: Record<Robe, HTMLCanvasElement>;
  private readonly stands: Record<Robe, HTMLCanvasElement>;
  private readonly glass = document.createElement('canvas');
  private drawn = '';

  constructor(private readonly canvas: HTMLCanvasElement, private readonly art: Art, cssW: number, cssH: number) {
    this.scale = Math.max(2, Math.min(Math.round(cssH / 300), Math.floor(cssW / 190)));
    this.w = Math.ceil(cssW / this.scale);
    this.h = Math.ceil(cssH / this.scale) + 1; // spare row for the sub-pixel camera
    const { w, h } = this;
    this.wide = w >= 300;
    const wide = this.wide;
    this.below = wide ? 0 : 20;
    this.ascent = Math.max(0, Math.min(340 + this.below, WORLD_H + this.below - h));
    this.towerX = Math.round(w * (wide ? 0.69 : 0.62));
    this.wizardX = this.towerX - (wide ? 74 : 68);
    canvas.width = w;
    canvas.height = h;
    canvas.style.width = `${w * this.scale}px`;
    canvas.style.height = `${h * this.scale}px`;
    this.ctx = canvas.getContext('2d', { willReadFrequently: true })!;
    this.wizards = Object.fromEntries(ROBE_IDS.map((id) => [id, dye(art.wizard, id)])) as Record<Robe, HTMLCanvasElement>;
    this.stands = Object.fromEntries(ROBE_IDS.map((id) => [id, dye(art['robe-stand'], id)])) as Record<Robe, HTMLCanvasElement>;
    this.glass.width = art['mirror-glass'].width;
    this.glass.height = art['mirror-glass'].height;

    const row = (n: number, from: number, step: number, bw: number, bh: number, bottom: number): Box[] =>
      Array.from({ length: n }, (_, i) => ({ x: Math.round(from + step * (i - (n - 1) / 2) - bw / 2), y: Math.round(bottom - bh), w: bw, h: bh }));
    this.spots = {
      robes: wide ? row(5, w * 0.61, Math.max(41, w * 0.088), 40, 92, h - 46) : row(5, w / 2, 37, 40, 92, h - 164),
      tomes: wide ? row(3, w * 0.66, 63, 50, 64, h - 99) : row(3, w / 2, 62, 50, 64, h - 178),
      runes: wide
        ? (h > 240 ? [0.22, 0.5, 0.78] : [0.13, 0.3, 0.76]).map((f, i) => ({ x: Math.round(w * f - 23), y: Math.round(h * (i === 1 && h > 240 ? 0.1 : 0.3)), w: 46, h: 58 }))
        : row(3, w / 2, 62, 46, 58, h * 0.44),
    };
  }

  cast(spell: Spell, seconds: number) {
    this.spell = { name: spell, at: seconds };
  }

  /** position: 0 is the gate, 1 to 4 are the floors above. still: no movement, for reduced motion. */
  render(position: number, seconds: number, still: boolean) {
    const floor = Math.min(4, Math.floor(position));
    const f = position - floor;
    const gate = clamp(position / GATE_SHARE);
    const cam = floor === 0 ? this.ascent * clamp(gate / 0.9) : 0;
    const camPx = Math.floor(cam);
    // Whole art pixels are drawn; the remainder moves the canvas itself, so the climb is smooth on one grid.
    this.canvas.style.transform = `translate3d(0, ${(cam - camPx - 1) * this.scale}px, 0)`;
    const tick = still ? 0 : Math.floor(seconds * ANIM_FPS);
    if (this.spell && seconds - this.spell.at > SPELL_SECONDS) this.spell = null;
    const key = `${tick}|${camPx}|${position.toFixed(3)}|${this.robe}|${this.spell?.name}`;
    if (key === this.drawn) return;
    this.drawn = key;
    const time = tick / ANIM_FPS;

    if (floor === 0 && position < GATE_SHARE) {
      const wipe = clamp((gate - WIPE_FROM) / (1 - WIPE_FROM));
      this.draw(camPx, tick, gate, wipe);
    } else if (floor === 0) {
      this.drawRoom(1, 0, tick, seconds, still, { open: clamp((position - GATE_SHARE) / (1 - GATE_SHARE)), time });
    } else if (f < 0.64) {
      this.drawRoom(floor, smooth(clamp((f - 0.16) / 0.3)), tick, seconds, still, { close: clamp((f - 0.32) / 0.3), time });
    } else {
      this.drawRoom(floor + 1, 0, tick, seconds, still, { open: clamp((f - 0.64) / 0.32), time });
    }
  }

  private draw(cam: number, tick: number, progress: number, wipe: number) {
    const { ctx, art, w, h, towerX } = this;
    const top = WORLD_H + this.below - h - cam; // world row at the top of the view
    const time = tick / ANIM_FPS;

    ctx.fillStyle = palette.ink;
    ctx.fillRect(0, 0, w, h);
    const tile = (img: HTMLImageElement, x: number, y: number) => {
      const start = Math.round(x) - (x > 0 ? img.width : 0);
      for (let i = start; i < w; i += img.width) ctx.drawImage(img, i, Math.round(y));
    };
    tile(art.sky, 0, h - SKY_H + cam * 0.06);
    ctx.drawImage(art.moon, towerX - 210, Math.round(86 + cam * 0.1));
    const drift = (img: HTMLImageElement, x: number, y: number, speed: number) => {
      const span = w + img.width;
      ctx.drawImage(img, Math.round((x + time * speed + img.width) % span) - img.width, Math.round(y));
    };
    drift(art['cloud-a'], -46, 112 + cam * 0.16, 1.6);
    tile(art.peaks, -100, h - 190 + cam * 0.25);
    drift(art['cloud-b'], 50, 66 + cam * 0.2, 2.6);
    tile(art['forest-far'], -60, h - 136 + cam * 0.45);
    tile(art['forest-near'], -20, h - 118 + cam * 0.65);
    const groundX = towerX - art.ground.width / 2;
    if (groundX > 0) ctx.drawImage(art.ground, groundX - art.ground.width, GROUND_Y - top);
    ctx.drawImage(art.ground, groundX, GROUND_Y - top);
    ctx.drawImage(art.tower, towerX - TOWER_W / 2, -top);

    // Wizard: 0-7 idle, 8-11 raising the staff, 12-19 in the air.
    const lift = clamp(cam / 46);
    const frame = lift === 0 ? tick % 8 : lift < 1 ? 8 + Math.floor(lift * 4) : 12 + (tick % 8);
    const rise = Math.round(smooth(lift) * 34 + (lift === 1 ? 2.4 * Math.sin(time * 1.9) : 0));
    const footY = FOOT_Y - cam - rise - top;
    const wx = this.wizardX;
    if (lift < 0.6 && progress < 0.3) {
      this.shadow(wx, FOOT_Y - top, Math.round(26 * (1 - lift)));
    }
    ctx.drawImage(this.wizards[this.robe], frame * FRAME.w, 0, FRAME.w, FRAME.h, wx - FRAME.w / 2, footY - FRAME.foot, FRAME.w, FRAME.h);
    const crystal = { x: wx + 26 + Math.round(2 * lift), y: footY - 92 - Math.round(8 * lift) };

    this.sparks(crystal, wx, footY, lift, time);
    this.fireflies(time, top);

    const image = ctx.getImageData(0, 0, w, h);
    const px = new Uint32Array(image.data.buffer);
    for (let i = 0; i < gateLights.length; i++) {
      const [lx, ly] = gateLights[i];
      const lantern = i >= gateLights.length - 2;
      const flicker = 1 - 0.12 * hash(tick + i * 31);
      this.glow(px, lx + towerX - TOWER_W / 2, ly - top, lantern ? 46 : 38, (lantern ? 1.15 : 0.62) * flicker, WARM, top);
    }
    this.glow(px, crystal.x, crystal.y, 44 + 26 * lift, 1.05 + 0.12 * Math.sin(time * 3.1), SPELL, top);
    if (wipe > 0) this.wipe(px, crystal, wipe, time, false);
    ctx.putImageData(image, 0, 0);
  }

  private drawRoom(floor: number, lift: number, tick: number, seconds: number, still: boolean, wipe: { open?: number; close?: number; time: number }) {
    const { ctx, art, w, h, wide, spots } = this;
    const time = tick / ANIM_FPS;
    const sink = Math.round(lift * 34); // the room slides down as the wizard leaves it
    const bottom = h + sink;
    const lights: Light[] = [];
    const spell = floor === 3 ? this.spell : null;
    const age = spell ? (still ? 1.5 : seconds - spell.at) : 0;
    const force = spell ? clamp(Math.min(age / 0.4, (SPELL_SECONDS - age) / 0.8)) : 0;
    const on = (name: Spell) => (spell?.name === name ? force : 0);

    ctx.fillStyle = palette.ink;
    ctx.fillRect(0, 0, w, h);
    const put = (img: CanvasImageSource & { width: number; height: number }, cx: number, base: number) =>
      ctx.drawImage(img, Math.round(cx - img.width / 2), Math.round(base - img.height));
    const room = (img: HTMLImageElement, cx: number, sconces: number[][]) => {
      for (let c = cx - ROOM.w; c < w + ROOM.w; c += ROOM.w) {
        put(img, c, bottom);
        for (const [lx, ly] of sconces) lights.push({ x: c + lx, y: bottom + ly, r: 58, k: 0.95 });
      }
    };

    let wx = 0;
    let foot = 0;
    let behind = () => {};
    let front = () => {};
    if (floor === 1) {
      room(art['room-robing'], Math.round(w / 2), roomLights.robing);
      const mx = Math.round(wide ? w * 0.13 : 42);
      const base = bottom - (wide ? 36 : 22);
      wx = Math.round(wide ? w * 0.3 : 112);
      foot = bottom - (wide ? 26 : 14);
      behind = () => {
        if (!wide) put(art.gallery, w / 2, bottom - 140);
        spots.robes.forEach((box, i) => ctx.drawImage(this.stands[ROBE_IDS[i]], box.x, box.y + sink));
        if (wide) put(art['staff-rack'], w * 0.92, bottom - 52);
        this.reflect(mx, base, tick, lift);
      };
    } else if (floor === 2) {
      room(art['room-library'], Math.round(w / 2), roomLights.library);
      wx = Math.round(wide ? w * 0.27 : 74);
      foot = bottom - (wide ? 24 : 16);
      behind = () => {
        if (wide) put(art.ledge, w * 0.66, bottom - 36);
        else ctx.drawImage(art.ledge, 0, 0, art.ledge.width, 12, Math.round(w / 2 - art.ledge.width / 2), bottom - 181, art.ledge.width, 12);
        books.forEach((name, i) => ctx.drawImage(art[name], spots.tomes[i].x, spots.tomes[i].y + sink));
        lights.push({ x: spots.tomes[1].x + 25, y: spots.tomes[1].y + sink - 6, r: 90, k: 0.6 });
      };
    } else if (floor === 3) {
      const cx = Math.round(wide ? w * 0.4 : 112);
      room(art['room-lab'], cx, on('snuff') ? [] : roomLights.lab);
      wx = Math.round(wide ? w * 0.18 : 42);
      foot = bottom - (wide ? 22 : 14);
      const up = Math.round(on('float') * (26 + 3 * Math.sin(time * 2.4)));
      const base = bottom - (wide ? 18 : 10) - up;
      behind = () => on('snuff') < 0.5 && this.fire(cx, bottom - 70, tick);
      front = () => {
        if (up) this.shadow(cx, bottom - (wide ? 18 : 10), 30);
        put(art.cauldron, cx, base);
        this.brew(cx, base - 60, time, on('smoke'), on('sparks'), age);
        lights.push({ x: cx, y: base - 64, r: 40, k: -0.9 });
      };
    } else {
      this.openSky(time, sink);
      room(art['room-summit'], Math.round(w / 2), []);
      wx = Math.round(w / 2);
      foot = bottom - 30;
      behind = () => {
        put(art.circle, wx, bottom - 4);
        runeNames.forEach((name, i) => {
          const box = spots.runes[i];
          const y = box.y + sink + Math.round(1.6 * Math.sin(time * 1.4 + i * 2));
          ctx.drawImage(art[name], box.x, y);
          lights.push({ x: box.x + 23, y: y + 29, r: 40, k: -0.55 });
        });
        lights.push({ x: wx, y: bottom - 30, r: 96, k: -0.8 });
      };
    }

    behind();
    const raise = Math.max(lift, force);
    const frame = raise === 0 ? tick % 8 : raise < 1 ? 8 + Math.floor(raise * 4) : 12 + (tick % 8);
    const footY = foot - sink - Math.round(lift * 30);
    if (lift < 0.5) this.shadow(wx, foot, 26);
    ctx.drawImage(this.wizards[this.robe], frame * FRAME.w, 0, FRAME.w, FRAME.h, wx - FRAME.w / 2, footY - FRAME.foot, FRAME.w, FRAME.h);
    const crystal = { x: wx + 26 + Math.round(2 * raise), y: footY - 92 - Math.round(8 * raise) };
    front();
    this.sparks(crystal, wx, footY, lift, time);

    const image = ctx.getImageData(0, 0, w, h);
    const px = new Uint32Array(image.data.buffer);
    if (on('frost')) this.glow(px, w / 2, h, h * 1.6 * on('frost'), 1.7, FROST, 0);
    if (on('snuff')) this.glow(px, w / 2, h / 2, 4000, on('snuff'), DARK, 0);
    lights.forEach((l, i) => this.glow(px, l.x, l.y, l.r, Math.abs(l.k) * (1 - 0.12 * hash(tick + i * 31)) * (l.k > 0 ? 1 - on('snuff') : 1), l.k > 0 ? WARM : SPELL, 0));
    if (on('light')) this.glow(px, crystal.x, crystal.y, 420 * on('light'), 1.5, WARM, 0);
    this.glow(px, crystal.x, crystal.y, 40 + 26 * raise, 0.95 + 0.12 * Math.sin(time * 3.1), SPELL, 0);
    if (on('frost')) this.snow(px, time, on('frost'));
    if (wipe.close) this.wipe(px, crystal, wipe.close, wipe.time, false);
    if (wipe.open !== undefined && wipe.open < 1) this.wipe(px, crystal, wipe.open, wipe.time, true);
    ctx.putImageData(image, 0, 0);
  }

  /** The wizard, mirrored, inside the glass. */
  private reflect(cx: number, base: number, tick: number, lift: number) {
    const { glass, art, ctx } = this;
    const g = glass.getContext('2d')!;
    const frame = lift === 0 ? tick % 8 : 12 + (tick % 8);
    g.globalCompositeOperation = 'source-over';
    g.clearRect(0, 0, glass.width, glass.height);
    g.drawImage(art['mirror-glass'], 0, 0);
    g.globalCompositeOperation = 'source-atop';
    g.save();
    g.scale(-1, 1);
    g.drawImage(this.wizards[this.robe], frame * FRAME.w, 0, FRAME.w, FRAME.h, -(glass.width / 2 + FRAME.w / 2 + 4), 4 - Math.round(lift * 60), FRAME.w, FRAME.h);
    g.restore();
    const x = Math.round(cx - glass.width / 2);
    ctx.drawImage(glass, x, base - glass.height);
    ctx.drawImage(art.mirror, x, base - glass.height);
  }

  private openSky(time: number, sink: number) {
    const { ctx, art, w, h } = this;
    for (let x = 0; x < w; x += art.sky.width) ctx.drawImage(art.sky, x, h - SKY_H + Math.round(sink * 0.2));
    ctx.drawImage(art.moon, Math.round(w * (this.wide ? 0.36 : 0.22)) - 52, Math.round(h * (this.wide ? 0.16 : 0.48)));
    const strip = (img: HTMLImageElement, y: number, speed: number, gap: number) => {
      const step = img.width - gap;
      const from = Math.floor((time * speed) % step) - step;
      for (let x = from; x < w; x += step) ctx.drawImage(img, x, Math.round(y + sink * 0.4));
    };
    strip(art['cloud-b'], h - 168, 1.4, 40);
    strip(art['cloud-a'], h - 140, 2.2, 70);
    strip(art['cloud-b'], h - 118, 3, 60);
  }

  private shadow(cx: number, y: number, r: number) {
    const { ctx } = this;
    ctx.fillStyle = palette.ink;
    for (let i = -2; i < 3; i++) {
      const half = Math.round(r * Math.sqrt(1 - (i / 3) ** 2));
      for (let x = -half; x < half; x++) if ((x + i) & 1 || Math.abs(x) < half - 4) ctx.fillRect(cx + x, Math.round(y) - 1 + i, 1, 1);
    }
  }

  private fire(cx: number, base: number, tick: number) {
    const { ctx } = this;
    const layers = [[1, palette.wood3], [0.78, palette.gold1], [0.56, palette.gold2], [0.34, palette.gold3], [0.16, palette.gold4]] as const;
    for (let x = -36; x <= 36; x++) {
      const body = Math.sqrt(1 - (x / 38) ** 2);
      const lick = 0.55 + 0.3 * Math.sin(x * 0.34 + tick * 0.9) + 0.25 * Math.sin(x * 0.71 - tick * 1.3) + 0.1 * hash(x + tick * 7);
      for (const [part, colour] of layers) {
        const tall = Math.round(40 * body * lick * part);
        if (tall < 1) continue;
        ctx.fillStyle = colour;
        ctx.fillRect(cx + x, base - tall, 1, tall);
      }
    }
  }

  /** Bubbles always; smoke and sparks when cast. */
  private brew(cx: number, y: number, time: number, smoke: number, sparks: number, age: number) {
    const { ctx } = this;
    for (let i = 0; i < 9; i++) {
      const t = fract(time * (0.5 + hash(i) * 0.5) + hash(i + 40));
      const x = Math.round(cx + (hash(i + Math.floor(time * 0.7 + hash(i))) - 0.5) * 58);
      ctx.fillStyle = t < 0.6 ? palette.spell3 : palette.spell2;
      const s = t < 0.5 ? 2 : 1;
      ctx.fillRect(x, Math.round(y - t * 13), s, s);
    }
    // Shaded in three passes over all puffs, so they merge into one cloud instead of separate balls.
    const tones = [palette.stone1, palette.stone2, palette.stone3];
    for (let k = 0; k < 3 && smoke; k++) {
      ctx.fillStyle = tones[k];
      for (let i = 0; i < 64; i++) {
        const t = (age / 2.6 - hash(i) * 0.9) % 1;
        if (t <= 0) continue;
        const r = Math.round((5 + 24 * t) * (0.5 + hash(i + 3) * 0.6)) - k * 4;
        const px = Math.round(cx + (hash(i + 7) - 0.5) * (50 + 330 * t) + 5 * Math.sin(time + i)) - k * 2;
        const py = Math.round(y - 190 * t * (0.45 + hash(i + 11) * 0.75)) - k * 3;
        for (let j = -r; j <= r; j++) {
          const half = Math.floor(Math.sqrt(r * r - j * j) + 2 * hash(i * 31 + j) - 1);
          for (let q = -half; q <= half; q++) {
            const xx = px + q;
            const yy = py + j;
            if (smoke * (1.3 - t) * (k && j > r * 0.2 ? 0.45 : 1) > BAYER[(yy & 3) * 4 + (xx & 3)]) ctx.fillRect(xx, yy, 1, 1);
          }
        }
      }
    }
    for (let i = 0; i < 90 && sparks; i++) {
      const t = fract(age * 0.8 + hash(i));
      const vx = (hash(i + 5) - 0.5) * 210;
      const vy = 270 + hash(i + 9) * 190;
      ctx.fillStyle = t < 0.3 ? palette.gold4 : t < 0.55 ? palette.gold3 : t < 0.8 ? palette.gold2 : palette.gold1;
      const s = t < 0.45 && i % 3 === 0 ? 2 : 1;
      ctx.fillRect(Math.round(cx + vx * t), Math.round(y - vy * t + 210 * t * t), s, s);
    }
  }

  private snow(px: Uint32Array, time: number, amount: number) {
    const { w, h } = this;
    for (let i = 0; i < 160 * amount; i++) {
      const x = Math.floor(fract(hash(i) + 0.03 * Math.sin(time + i)) * w);
      const y = Math.floor(fract(hash(i + 300) + time * (0.12 + 0.12 * hash(i + 90))) * h);
      px[y * w + x] = pixel(i % 3 ? 'stone4' : 'parch4');
    }
  }

  /** Dithered pool of light. The dither is locked to the world, not the screen, so it does not crawl. */
  private glow(px: Uint32Array, cx: number, cy: number, radius: number, strength: number, table: Map<number, number>, top: number) {
    const { w, h } = this;
    const x0 = Math.max(0, Math.floor(cx - radius));
    const x1 = Math.min(w, Math.ceil(cx + radius));
    const y1 = Math.min(h, Math.ceil(cy + radius));
    for (let y = Math.max(0, Math.floor(cy - radius)); y < y1; y++) {
      const row = ((y + top) & 3) * 4;
      for (let x = x0; x < x1; x++) {
        const d = Math.hypot(x - cx, y - cy) / radius;
        if (d < 1 && (1 - d) * strength > BAYER[row + (x & 3)]) {
          const lit = table.get(px[y * w + x]);
          if (lit !== undefined) px[y * w + x] = lit;
        }
      }
    }
  }

  /** The spell leaves the staff as a turning ring and covers the screen; opening, the same ring uncovers it. */
  private wipe(px: Uint32Array, from: { x: number; y: number }, amount: number, time: number, open: boolean) {
    const { w, h } = this;
    const reach = Math.hypot(Math.max(from.x, w - from.x), Math.max(from.y, h - from.y));
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const dx = x - from.x;
        const dy = y - from.y;
        const d = Math.hypot(dx, dy) / reach;
        const swirl = 0.05 * Math.sin(Math.atan2(dy, dx) * 7 + d * 16 - time * 4);
        const edge = d + swirl * Math.min(1, d * 5);
        const v = (open ? edge - amount * 1.2 : amount * 1.75 - edge) * 7 + BAYER[(y & 3) * 4 + (x & 3)] - 0.5;
        if (v > 0) px[y * w + x] = WIPE[Math.min(4, Math.floor(v < 0.5 ? 0 : 0.4 + v * 0.85))];
      }
    }
  }

  private sparks(crystal: { x: number; y: number }, wx: number, footY: number, lift: number, time: number) {
    const { ctx } = this;
    const colours = [palette.spell4, palette.spell3, palette.spell3, palette.spell2, palette.spell1];
    const count = 9 + Math.round(34 * lift);
    for (let i = 0; i < count; i++) {
      const life = 1.1 + hash(i) * 1.3;
      const age = fract(time / life + hash(i + 50));
      const seed = i + Math.floor(time / life + hash(i + 50)) * 97;
      ctx.fillStyle = colours[Math.floor(age * colours.length)];
      const trail = i >= 9;
      const x = trail ? wx - 24 + hash(seed) * 42 - age * 16 : crystal.x + (hash(seed) - 0.5) * 12 - age * 12;
      const y = trail ? footY - 6 + hash(seed + 7) * 8 + age * 40 : crystal.y - age * 22 + (hash(seed + 7) - 0.5) * 8;
      const size = age < 0.3 && hash(seed + 3) > 0.6 ? 2 : 1;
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
