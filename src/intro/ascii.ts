import * as THREE from 'three';

// Faintest ink -> freshest ink.
export const CHARSET = '.:-=+*#%@';
export const GLYPHS = CHARSET.length;
export const cellSize = (narrow: boolean) => (narrow ? 8 : 7); // CSS px, as in the new tab prototype

const FONT = 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';

let atlas: THREE.CanvasTexture | null = null;

/** One 64px white-on-black square per character, shared by every ASCII shader. */
export function glyphAtlas() {
  if (atlas) return atlas;
  const canvas = document.createElement('canvas');
  canvas.width = 64 * GLYPHS;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, canvas.width, 64);
  ctx.fillStyle = '#fff';
  ctx.font = `700 ${Math.floor(64 * 0.95)}px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  [...CHARSET].forEach((ch, i) => ctx.fillText(ch, 64 * (i + 0.5), 34));
  atlas = new THREE.CanvasTexture(canvas);
  atlas.generateMipmaps = false;
  atlas.minFilter = THREE.LinearFilter;
  return atlas;
}

export const GLSL_HASH = /* glsl */ `
  float hash(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
  }`;

// Coverage of glyph `idx` at `local` (0..1 inside its cell). Needs uniform uAtlas.
export const GLSL_GLYPH = /* glsl */ `
  float glyph(float idx, vec2 local) {
    return texture2D(uAtlas, vec2((idx + local.x) / ${GLYPHS}.0, local.y)).r;
  }`;

// Three looks to compare on the preview: ?look=1, 2 or 3.
export const LOOKS = {
  1: { name: 'Ink', storm: false, asciiDie: false },
  2: { name: 'Storm', storm: true, asciiDie: false },
  3: { name: 'All ASCII', storm: true, asciiDie: true },
} as const;
export type Look = keyof typeof LOOKS;
export const readLook = (): Look => {
  const n = Number(new URLSearchParams(window.location.search).get('look'));
  return n === 2 || n === 3 ? n : 1;
};
