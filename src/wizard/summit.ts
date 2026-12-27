/** The top of the tower, as approved. The climb reaches it once the floors below it are built. */
type SummitArt = Record<'sky' | 'moon' | 'cloud-a' | 'cloud-b' | 'room-summit' | 'circle' | 'rune-email' | 'rune-linkedin' | 'rune-github', HTMLImageElement>;
type Light = { x: number; y: number; r: number; k: number };
const SKY_H = 440;
const RUNES = ['rune-email', 'rune-linkedin', 'rune-github'] as const;

/** Where the three runes hang, for the links that lie over them. */
export const runeSpots = (w: number, h: number) =>
  w >= 300
    ? (h > 240 ? [0.22, 0.5, 0.78] : [0.13, 0.3, 0.76]).map((f, i) => ({ x: Math.round(w * f - 23), y: Math.round(h * (i === 1 && h > 240 ? 0.1 : 0.3)), w: 46, h: 58 }))
    : [-1, 0, 1].map((i) => ({ x: Math.round(w / 2 + 62 * i - 23), y: Math.round(h * 0.44 - 58), w: 46, h: 58 }));

/** Draws everything but the wizard, who stands at (w / 2, h - 30), and returns the lights to lay over it. */
export function drawSummit(ctx: CanvasRenderingContext2D, art: SummitArt, w: number, h: number, time: number): Light[] {
  const wide = w >= 300;
  for (let x = 0; x < w; x += art.sky.width) ctx.drawImage(art.sky, x, h - SKY_H);
  ctx.drawImage(art.moon, Math.round(w * (wide ? 0.36 : 0.22)) - 52, Math.round(h * (wide ? 0.16 : 0.48)));
  const strip = (img: HTMLImageElement, y: number, speed: number, gap: number) => {
    const step = img.width - gap;
    for (let x = Math.floor((time * speed) % step) - step; x < w; x += step) ctx.drawImage(img, x, y);
  };
  strip(art['cloud-b'], h - 168, 1.4, 40);
  strip(art['cloud-a'], h - 140, 2.2, 70);
  strip(art['cloud-b'], h - 118, 3, 60);
  const room = art['room-summit'];
  const cx = Math.round(w / 2);
  for (let x = cx - room.width; x < w + room.width; x += room.width) ctx.drawImage(room, Math.round(x - room.width / 2), h - room.height);
  ctx.drawImage(art.circle, Math.round(cx - art.circle.width / 2), h - 4 - art.circle.height);
  const lights: Light[] = runeSpots(w, h).map((box, i) => {
    const y = box.y + Math.round(1.6 * Math.sin(time * 1.4 + i * 2));
    ctx.drawImage(art[RUNES[i]], box.x, y);
    return { x: box.x + 23, y: y + 29, r: 40, k: 0.55 };
  });
  return [...lights, { x: cx, y: h - 30, r: 96, k: 0.8 }];
}
