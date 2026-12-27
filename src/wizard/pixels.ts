import palette from './palette.json';

export type Name = keyof typeof palette;

/** Palette colour as a little-endian canvas pixel. */
export const pixel = (name: Name) => {
  const v = parseInt(palette[name].slice(1), 16);
  return (0xff000000 | ((v & 0xff) << 16) | (v & 0xff00) | (v >> 16)) >>> 0;
};
export const ramp = (...names: Name[]) => names.map(pixel);

/** Light swaps a colour for a brighter palette colour, so lit pixels never leave the palette. */
const swap = (pairs: Partial<Record<Name, Name>>) =>
  new Map(Object.entries(pairs).map(([from, to]) => [pixel(from as Name), pixel(to as Name)]));

export const WARM = swap({
  night1: 'wood1', night2: 'wood1', night3: 'wood2', night4: 'parch1', stone1: 'parch1', stone2: 'parch2', stone3: 'parch3', stone4: 'parch4',
  robe1: 'robe2', robe2: 'robe3', robe3: 'robe4', moss1: 'moss2', wood1: 'wood2', wood2: 'wood3',
});
/** Close to the dragon's own fire. */
export const EMBERS = swap({ wood1: 'wood2', wood2: 'blood', blood: 'gold1', gold1: 'gold2', gold2: 'gold3', parch2: 'parch3', parch3: 'parch4', stone1: 'parch1' });
export const SPELL = swap({
  ink: 'night2', night1: 'spell1', night2: 'spell1', night3: 'spell1', night4: 'spell2', stone1: 'spell2', stone2: 'spell2', stone3: 'spell3', stone4: 'spell4',
  robe1: 'robe2', robe2: 'robe3', robe3: 'robe4', robe4: 'robe5', wood1: 'wood2', wood2: 'wood3', moss1: 'moss2', moss2: 'spell2',
});
export const DARK = swap({
  night1: 'ink', night2: 'ink', night3: 'night1', night4: 'night1', stone1: 'night2', stone2: 'night3', stone3: 'night4', stone4: 'stone1',
  robe2: 'robe1', robe3: 'robe1', robe4: 'robe2', robe5: 'robe3', wood1: 'ink', wood2: 'ink', wood3: 'wood1', gold1: 'wood1', gold2: 'wood2', gold3: 'wood3', gold4: 'gold1',
  parch1: 'wood1', parch2: 'wood2', parch3: 'parch1', parch4: 'parch2', moss1: 'ink', moss2: 'moss1', blood: 'wood2',
});

/** Ordered 4x4 dither. Index it with world coordinates, so the pattern stays on the stones and does not crawl. */
export const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);

export const clamp = (v: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
export const smooth = (v: number) => v * v * (3 - 2 * v);
export const fract = (v: number) => v - Math.floor(v);
export const hash = (n: number) => fract(Math.sin(n * 127.1) * 43758.5453);
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;

/** The pixels of an image, for sprites that are drawn by hand into the frame. */
export function read(img: HTMLImageElement) {
  const c = document.createElement('canvas');
  c.width = img.width;
  c.height = img.height;
  const ctx = c.getContext('2d', { willReadFrequently: true })!;
  ctx.drawImage(img, 0, 0);
  return { w: img.width, h: img.height, px: new Uint32Array(ctx.getImageData(0, 0, c.width, c.height).data.buffer) };
}
export type Pixels = ReturnType<typeof read>;

/** What is being drawn into: the frame, its size and the world row at its top. */
export type Frame = { px: Uint32Array; w: number; h: number; top: number };
