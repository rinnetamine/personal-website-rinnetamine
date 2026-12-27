import palette from './palette.json';
import lights from './lights.json';

/** Everything here is in art pixels. One art pixel is `scale` CSS pixels, everywhere on the site. */
const WORLD_H = 840;
const TOWER_W = 380;
const GROUND_Y = 772;
const SKY_H = 440;
const FOOT_Y = 800;
const FRAME = { w: 104, h: 116, foot: 108 };
const ANIM_FPS = 10;

const NAMES = ['sky', 'moon', 'cloud-a', 'cloud-b', 'peaks', 'forest-far', 'forest-near', 'ground', 'tower', 'wizard'] as const;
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
const WIPE = (['spell4', 'spell3', 'spell2', 'spell1', 'ink'] as const).map(pixel);

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);

const clamp = (v: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
const smooth = (v: number) => v * v * (3 - 2 * v);
const fract = (v: number) => v - Math.floor(v);
const hash = (n: number) => fract(Math.sin(n * 127.1) * 43758.5453);

/** Scroll progress at which the spell starts to cover the screen. */
const WIPE_FROM = 0.72;

export class Scene {
  readonly scale: number;
  readonly ascent: number;
  /** Room for the title beside the tower; otherwise it sits on top of it. */
  readonly wide: boolean;
  private readonly w: number;
  private readonly h: number;
  private readonly towerX: number;
  private readonly wizardX: number;
  /** Extra courtyard below the wizard on narrow screens, where the start button sits. */
  private readonly below: number;
  private readonly ctx: CanvasRenderingContext2D;
  private drawn = '';

  constructor(private readonly canvas: HTMLCanvasElement, private readonly art: Art, cssW: number, cssH: number) {
    this.scale = Math.max(2, Math.min(Math.round(cssH / 300), Math.floor(cssW / 190)));
    this.w = Math.ceil(cssW / this.scale);
    this.h = Math.ceil(cssH / this.scale) + 1; // spare row for the sub-pixel camera
    this.wide = this.w >= 300;
    const wide = this.wide;
    this.below = wide ? 0 : 20;
    this.ascent = Math.max(0, Math.min(340 + this.below, WORLD_H + this.below - this.h));
    this.towerX = Math.round(this.w * (wide ? 0.69 : 0.62));
    this.wizardX = this.towerX - (wide ? 74 : 68);
    canvas.width = this.w;
    canvas.height = this.h;
    canvas.style.width = `${this.w * this.scale}px`;
    canvas.style.height = `${this.h * this.scale}px`;
    this.ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  }

  /** progress: 0 at the gate, 1 when the spell has covered the screen. */
  render(progress: number, seconds: number) {
    const cam = this.ascent * clamp(progress / 0.9);
    const camPx = Math.floor(cam);
    // Whole art pixels are drawn; the remainder moves the canvas itself, so the climb is smooth on one grid.
    this.canvas.style.transform = `translate3d(0, ${(cam - camPx - 1) * this.scale}px, 0)`;
    const tick = Math.floor(seconds * ANIM_FPS);
    const wipe = clamp((progress - WIPE_FROM) / (1 - WIPE_FROM));
    const key = `${tick}|${camPx}|${wipe.toFixed(3)}`;
    if (key === this.drawn) return;
    this.drawn = key;
    this.draw(camPx, tick, progress, wipe);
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
      ctx.fillStyle = palette.ink;
      const r = Math.round(26 * (1 - lift));
      for (let i = -2; i < 3; i++) {
        const half = Math.round(r * Math.sqrt(1 - (i / 3) ** 2));
        for (let x = -half; x < half; x++) if ((x + i) & 1 || Math.abs(x) < half - 4) ctx.fillRect(wx + x, FOOT_Y - top - 1 + i, 1, 1);
      }
    }
    ctx.drawImage(art.wizard, frame * FRAME.w, 0, FRAME.w, FRAME.h, wx - FRAME.w / 2, footY - FRAME.foot, FRAME.w, FRAME.h);
    const crystal = { x: wx + 26 + Math.round(2 * lift), y: footY - 92 - Math.round(8 * lift) };

    this.sparks(crystal, wx, footY, lift, time, top);

    const image = ctx.getImageData(0, 0, w, h);
    const px = new Uint32Array(image.data.buffer);
    for (let i = 0; i < lights.length; i++) {
      const [lx, ly] = lights[i];
      const lantern = i >= lights.length - 2;
      const flicker = 1 - 0.12 * hash(tick + i * 31);
      this.glow(px, lx + towerX - TOWER_W / 2, ly - top, lantern ? 46 : 38, (lantern ? 1.15 : 0.62) * flicker, WARM, top);
    }
    this.glow(px, crystal.x, crystal.y, 44 + 26 * lift, 1.05 + 0.12 * Math.sin(time * 3.1), SPELL, top);
    if (wipe > 0) this.wipe(px, crystal, wipe, time);
    ctx.putImageData(image, 0, 0);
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

  /** The spell leaves the staff as a turning ring and closes over the screen. */
  private wipe(px: Uint32Array, from: { x: number; y: number }, amount: number, time: number) {
    const { w, h } = this;
    const reach = Math.hypot(Math.max(from.x, w - from.x), Math.max(from.y, h - from.y));
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const dx = x - from.x;
        const dy = y - from.y;
        const d = Math.hypot(dx, dy) / reach;
        const swirl = 0.05 * Math.sin(Math.atan2(dy, dx) * 7 + d * 16 - time * 4);
        const v = (amount * 1.75 - d - swirl * Math.min(1, d * 5)) * 7 + BAYER[(y & 3) * 4 + (x & 3)] - 0.5;
        if (v > 0) px[y * w + x] = WIPE[Math.min(4, Math.floor(v < 0.5 ? 0 : 0.4 + v * 0.85))];
      }
    }
  }

  private sparks(crystal: { x: number; y: number }, wx: number, footY: number, lift: number, time: number, top: number) {
    const { ctx, w } = this;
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
    // fireflies over the grass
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
