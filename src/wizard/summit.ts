type SummitArt = Record<'cloud-a' | 'cloud-b' | 'room-summit' | 'circle' | 'ship-far' | 'dragon-far' | 'rune-email' | 'rune-linkedin' | 'rune-github', HTMLImageElement>;
type Light = { x: number; y: number; r: number; k: number; warm: boolean };
const RUNES = ['rune-email', 'rune-linkedin', 'rune-github'] as const;
const BEAST = { w: 84, h: 64 };

/** Where the three runes hang, for the links that lie over them. */
export const runeSpots = (w: number, h: number) =>
  w >= 300
    ? (h > 240 ? [0.22, 0.5, 0.78] : [0.13, 0.3, 0.76]).map((f, i) => ({ x: Math.round(w * f - 23), y: Math.round(h * (i === 1 && h > 240 ? 0.1 : 0.3)), w: 46, h: 58 }))
    : [-1, 0, 1].map((i) => ({ x: Math.round(w / 2 + 62 * i - 23), y: Math.round(h * 0.44 - 58), w: 46, h: 58 }));

/** The roof of the tower and the sky over it, with whatever was set free on the way up. */
export class Terrace {
  /** Where the star hangs, once it is up here. */
  readonly star: { x: number; y: number };

  constructor(private readonly art: SummitArt, private readonly w: number, private readonly h: number) {
    this.star = w >= 300 ? { x: Math.round(w * 0.65), y: Math.round(h * 0.15) } : { x: Math.round(w * 0.74), y: Math.round(h * 0.15) };
  }

  /** below: rows still to climb. rim: screen row of the edge of the roof, which hides everything under it. */
  draw(ctx: CanvasRenderingContext2D, time: number, below: number, [dragon, ship, star]: boolean[], rim: number): Light[] {
    if (below > 460) return [];
    const { art, w, h } = this;
    const wide = w >= 300;
    const lights: Light[] = [];
    // The sky is far off, so it comes down slowly; the roof comes into view over its own edge.
    const above = Math.round(below * 0.7);
    if (dragon) {
      const a = time * 0.42 + 0.9;
      const speed = -Math.sin(a);
      const x = Math.round(w * 0.5 + w * (wide ? 0.36 : 0.32) * Math.cos(a));
      const y = Math.round(h * (wide ? 0.32 : 0.25) + 16 * Math.sin(a)) - above;
      const row = Math.abs(speed) > 0.62 ? 0 : Math.abs(speed) > 0.28 ? 1 : 2;
      ctx.save();
      if (speed < 0) ctx.setTransform(-1, 0, 0, 1, 2 * x, 0);
      ctx.drawImage(art['dragon-far'], (Math.floor(time * 7) % 8) * BEAST.w, row * BEAST.h, BEAST.w, BEAST.h, x - BEAST.w / 2, y - BEAST.h / 2, BEAST.w, BEAST.h);
      ctx.restore();
    }
    const strip = (img: HTMLImageElement, y: number, speed: number, gap: number) => {
      const step = img.width - gap;
      for (let x = Math.floor((time * speed) % step) - step; x < w; x += step) ctx.drawImage(img, x, y + Math.round(below * 0.3));
    };
    strip(art['cloud-b'], h - 168, 1.4, 40);
    if (ship) {
      const img = art['ship-far'];
      const size = img.width / 7;
      const x = Math.round(((time * 8 + w * 0.3) % (w + 60)) - 50);
      const y = h - 178 + Math.round(1.5 * Math.sin(time * 1.1) + below * 0.3);
      ctx.drawImage(img, (3 + Math.round(1.2 * Math.sin(time * 0.9))) * size, 0, size, img.height, x, y, size, img.height);
      lights.push({ x: x + 6, y: y + 22, r: 14, k: 0.7, warm: true }, { x: x + 35, y: y + 27, r: 12, k: 0.6, warm: true });
    }
    strip(art['cloud-a'], h - 140, 2.2, 70);
    strip(art['cloud-b'], h - 118, 3, 60);
    if (star) lights.push({ x: this.star.x, y: this.star.y - above, r: 74, k: 0.8, warm: true });

    const room = art['room-summit'];
    const cx = Math.round(w / 2);
    const y = h - room.height + Math.round(below * 0.45);
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, w, Math.max(0, Math.min(h, Math.round(rim))));
    ctx.clip();
    for (let x = cx - room.width; x < w + room.width; x += room.width) ctx.drawImage(room, Math.round(x - room.width / 2), y);
    ctx.drawImage(art.circle, Math.round(cx - art.circle.width / 2), y + room.height - 4 - art.circle.height);
    ctx.restore();
    runeSpots(w, h).forEach((box, i) => {
      const at = box.y + Math.round(1.6 * Math.sin(time * 1.4 + i * 2) - below * 1.2);
      ctx.drawImage(art[RUNES[i]], box.x, at);
      lights.push({ x: box.x + 23, y: at + 29, r: 40, k: 0.55, warm: false });
    });
    if (below < 60) lights.push({ x: cx, y: h - 30 + below, r: 96, k: 0.8 * (1 - below / 60), warm: false });
    return lights;
  }
}
