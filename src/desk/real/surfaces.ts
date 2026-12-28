/** What everything is made of. Grain and weave are drawn here, prints are loaded. All sizes are millimetres. */
import * as THREE from 'three';

// ---- grain ----

function canvas(size: number, draw: (g: CanvasRenderingContext2D, rnd: () => number) => void) {
  const c = Object.assign(document.createElement('canvas'), { width: size, height: size });
  let s = 7;
  draw(c.getContext('2d', { willReadFrequently: true })!, () => (s = (s * 16807) % 2147483647) / 2147483647);
  return c;
}
/** Turns a height picture that repeats into a normal map. */
function normals(source: HTMLCanvasElement, strength: number) {
  const n = source.width, h = source.getContext('2d')!.getImageData(0, 0, n, n).data;
  return canvas(n, (g) => {
    const out = g.createImageData(n, n);
    const at = (x: number, y: number) => h[(((y + n) % n) * n + ((x + n) % n)) * 4] / 255;
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const dx = (at(x - 1, y) - at(x + 1, y)) * strength, dy = (at(x, y + 1) - at(x, y - 1)) * strength, l = Math.hypot(dx, dy, 1), i = (y * n + x) * 4;
      out.data[i] = (dx / l) * 127 + 128; out.data[i + 1] = (dy / l) * 127 + 128; out.data[i + 2] = (1 / l) * 127 + 128; out.data[i + 3] = 255;
    }
    g.putImageData(out, 0, 0);
  });
}
const noise = (rough: number) => canvas(256, (g, rnd) => {
  // Two sizes of random dots, wrapped at the edges.
  g.fillStyle = '#808080'; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 9000; i++) {
    const x = rnd() * 256, y = rnd() * 256, r = 0.7 + rnd() * rough;
    g.fillStyle = rnd() > 0.5 ? 'rgba(255,255,255,.13)' : 'rgba(0,0,0,.13)';
    for (const dx of [0, -256, 256]) for (const dy of [0, -256, 256]) if (x + dx > -4 && x + dx < 260 && y + dy > -4 && y + dy < 260) { g.beginPath(); g.arc(x + dx, y + dy, r, 0, 7); g.fill(); }
  }
});
/** Loose knitted wool: short bent fibres over soft rows. `tint` draws it as colour instead of height. */
const wool = (tint: boolean) => canvas(512, (g, rnd) => {
  g.fillStyle = tint ? '#8b8b8d' : '#606060'; g.fillRect(0, 0, 512, 512);
  g.lineCap = 'round';
  for (let i = 0; i < 9000; i++) {
    const row = Math.floor(rnd() * 32), x = rnd() * 512, y = row * 16 + rnd() * 13, a = (rnd() - 0.5) * 1.5 + (row % 2 ? 0.4 : -0.4), l = 8 + rnd() * 18, light = tint ? 70 + rnd() * 130 : 40 + rnd() * 215;
    g.strokeStyle = `rgba(${light},${light},${light + (tint ? 3 : 0)},${tint ? 0.42 : 0.5})`; g.lineWidth = 0.7 + rnd() * 1.6;
    for (const dx of [0, -512, 512]) for (const dy of [0, -512, 512]) { if (x + dx < -40 || x + dx > 552 || y + dy < -40 || y + dy > 552) continue; g.beginPath(); g.moveTo(x + dx, y + dy); g.quadraticCurveTo(x + dx + Math.cos(a) * l * 0.5 + rnd() * 5, y + dy + Math.sin(a) * l * 0.5 - rnd() * 5, x + dx + Math.cos(a) * l, y + dy + Math.sin(a) * l); g.stroke(); }
  }
});
/** How long the fibre is at each spot, as brightness: thin hairs that stand in uneven tufts. */
const hairs = () => canvas(512, (g, rnd) => {
  g.fillStyle = '#000'; g.fillRect(0, 0, 512, 512);
  const tufts = Array.from({ length: 60 }, () => [rnd() * 512, rnd() * 512, 30 + rnd() * 50, rnd()]);
  for (let i = 0; i < 15000; i++) {
    const x = rnd() * 512, y = rnd() * 512, a = rnd() * 7, l = 3 + rnd() * 9;
    let tall = 0.42;
    for (const [tx, ty, r, h] of tufts) if (Math.hypot(((x - tx + 768) % 512) - 256, ((y - ty + 768) % 512) - 256) < r) tall = Math.max(tall, 0.35 + h * 0.65);
    const v = Math.round(255 * tall * (0.3 + 0.7 * rnd()));
    g.strokeStyle = `rgb(${v},${v},${v})`; g.lineWidth = 1.6 + rnd() * 1.4;
    for (const dx of [0, -512, 512]) for (const dy of [0, -512, 512]) { if (x + dx < -14 || x + dx > 526 || y + dy < -14 || y + dy > 526) continue; g.beginPath(); g.moveTo(x + dx, y + dy); g.lineTo(x + dx + Math.cos(a) * l, y + dy + Math.sin(a) * l); g.stroke(); }
  }
});
const weave = () => canvas(128, (g) => {
  g.fillStyle = '#000'; g.fillRect(0, 0, 128, 128);
  for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { const l = g.createLinearGradient(0, y * 16, 0, y * 16 + 16); l.addColorStop(0, '#222'); l.addColorStop(0.5, (x + y) % 2 ? '#fff' : '#999'); l.addColorStop(1, '#222'); g.fillStyle = l; g.fillRect(x * 16 + 1, y * 16, 14, 16); }
});
const knurl = () => canvas(128, (g) => {
  g.fillStyle = '#222'; g.fillRect(0, 0, 128, 128);
  for (let y = 0; y <= 4; y++) for (let x = 0; x <= 4; x++) for (const o of [0, 16]) { const cx = x * 32 + o, cy = y * 32 + o, r = g.createRadialGradient(cx, cy, 1, cx, cy, 14); r.addColorStop(0, '#fff'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(cx - 16, cy - 16, 32, 32); }
});
/** Fine parallel lines, as spun or brushed metal has. */
const brushed = () => canvas(256, (g, rnd) => {
  g.fillStyle = '#808080'; g.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y++) { g.fillStyle = `rgba(${rnd() > 0.5 ? '255,255,255' : '0,0,0'},${rnd() * 0.25})`; g.fillRect(0, y, 256, 1); }
});
/** A sheet that was brushed one way, then scratched every way by years in a pocket. */
const streaks = (base = '#808080', deep = 1) => canvas(1024, (g, rnd) => {
  g.fillStyle = base; g.fillRect(0, 0, 1024, 1024);
  for (let i = 0; i < 12000; i++) {
    const x = rnd() * 1024, l = 30 + rnd() * 160, y = rnd() * 1024;
    g.fillStyle = `rgba(${rnd() > 0.5 ? '255,255,255' : '0,0,0'},${rnd() * 0.22 * (deep < 1 ? 0.6 : 1)})`;
    g.fillRect(x, y, l, 1); g.fillRect(x - 1024, y, l, 1);
  }
  for (let i = 0; i < 260; i++) {
    const x = rnd() * 1024, y = rnd() * 1024, a = rnd() * 7, l = 12 + rnd() * rnd() * 260, bend = (rnd() - 0.5) * l * 0.3;
    g.strokeStyle = deep < 1 && rnd() > 0.4 ? `rgba(255,255,255,${rnd() * 0.8})` : `rgba(0,0,0,${(0.25 + rnd() * 0.6) * deep})`; g.lineWidth = 0.8 + rnd() * 0.9;
    g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(a) * l / 2 - Math.sin(a) * bend, y + Math.sin(a) * l / 2 + Math.cos(a) * bend, x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke();
  }
});

function grain(source: HTMLCanvasElement, mm: number, colour = false) {
  const t = new THREE.CanvasTexture(source);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.setScalar(1 / mm);
  t.anisotropy = 8;
  if (colour) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
const once = <T,>(make: () => T) => { let made: T | undefined; return () => (made ??= make()); };
const G = {
  fine: once(() => grain(normals(noise(0.8), 2), 6)),
  matte: once(() => grain(normals(noise(1.6), 2.6), 14)),
  desk: once(() => grain(normals(noise(1.3), 1.5), 26)),
  wool: once(() => grain(normals(wool(false), 5), 16)),
  woolTint: once(() => grain(wool(true), 16, true)),
  hairs: once(() => grain(hairs(), 13)),
  weave: once(() => grain(normals(weave(), 3), 8)),
  knurl: once(() => grain(normals(knurl(), 3), 5)),
  streaks: once(() => grain(normals(streaks(), 0.9), 84)),
  streakTint: once(() => grain(streaks('#e8e8e8', 0.25), 84, true)),
  brushed: once(() => grain(normals(brushed(), 0.7), 9)),
};

// ---- materials ----

/** `bend`: real sheets are never quite flat. The surface leans this many degrees 50 mm out from the middle, so a reflection is a soft patch that travels as the device turns.
 * `rim`: how brightly rounded edges catch the lamp on the side that faces it, so that a black key stands out from a black case.
 * `fold`: a second half of the case has its middle this far up. */
type Look = THREE.MeshPhysicalMaterialParameters & { grain?: keyof typeof G; bump?: number; bend?: number; fold?: number; rim?: number };
const metal = (color: string, roughness: number, more: Look = {}): Look => ({ color, metalness: 1, roughness, ...more });
const plastic = (color: string, roughness: number, more: Look = {}): Look => ({ color, roughness, grain: 'fine', bump: 0.3, ...more });
/** Clear glass adds its reflections to what lies behind it and changes nothing else. */
const clear = (more: Look = {}): Look => ({ color: '#000', roughness: 0.02, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, ...more });

/** Black lacquer: what makes it black is that only its clear coat shines. */
const PIANO: Look = { color: '#050507', roughness: 0.6, specularIntensity: 0.15, clearcoat: 1, clearcoatRoughness: 0.09, grain: 'fine', bump: 0, bend: 24 };

const LOOKS: Record<string, Look> = {
  // camcorder
  plum: { color: '#46353c', metalness: 0.86, roughness: 0.38, clearcoat: 0.5, clearcoatRoughness: 0.22, grain: 'fine', bump: 0.3 },
  'plum-dark': { color: '#40323a', metalness: 0.86, roughness: 0.48, clearcoat: 0.45, clearcoatRoughness: 0.26, grain: 'fine', bump: 0.22 },
  black: plastic('#2b282c', 0.5), dark: { color: '#040405', roughness: 0.9 },
  gloss: { color: '#08080a', roughness: 0.08, clearcoat: 1, clearcoatRoughness: 0.03 },
  chrome: metal('#c9cacf', 0.16), 'chrome-dark': metal('#5a565c', 0.24), nickel: metal('#c4bfb2', 0.27),
  gunmetal: metal('#6b7073', 0.4, { grain: 'fine', bump: 0.25 }), 'gunmetal-shine': metal('#7f8588', 0.26), satin: metal('#a6a6a6', 0.36, { grain: 'fine', bump: 0.5, bend: 6 }), smoke: { color: '#2a2a26', roughness: 0.12, clearcoat: 1 }, charge: { color: '#5a5f66', roughness: 0.3 },
  rubber: plastic('#141416', 0.82, { grain: 'knurl', bump: 1 }), battery: plastic('#2a2b2e', 0.56, { grain: 'matte', bump: 0.5 }),
  felt: { color: '#b4b4b6', roughness: 1, sheen: 0.6, sheenRoughness: 0.8, sheenColor: '#77777c', grain: 'wool', bump: 1.5 },
  webbing: { color: '#17171a', roughness: 0.95, grain: 'weave', bump: 1 },
  'lens-black': { color: '#0c0c0e', metalness: 0.35, roughness: 0.34, grain: 'fine', bump: 0.15 }, 'lens-ring': metal('#77777c', 0.2), 'lens-inside': { color: '#050506', roughness: 0.5 },
  'glass-lens': clear({ roughness: 0.01, ior: 1.75, specularColor: '#30363f' }),
  'glass-inner': { color: '#03050b', roughness: 0.03, specularColor: '#434c5c' },
  'glass-screen': clear({ roughness: 0.05, ior: 1.42 }),
  bronze: metal('#7e6a5e', 0.3), screw: metal('#48474b', 0.35), 'screen-black': { color: '#030304', roughness: 0.1 },
  'jack-green': plastic('#0f7d44', 0.4), 'jack-red': plastic('#b32424', 0.4), amber: { color: '#8a6318', roughness: 0.35 }, 'led-wifi': { color: '#8a6318', roughness: 0.35 },
  // PO-33
  'pcb-green': plastic('#1f5b41', 0.42), 'pcb-edge': plastic('#5b513a', 0.75), switch: plastic('#111113', 0.5), 'switch-top': metal('#dcd6ce', 0.25, { grain: 'fine', bump: 0.15 }), plunger: plastic('#131315', 0.42),
  solder: metal('#cfd0d0', 0.22), 'solder-gold': metal('#c9a96a', 0.26), steel: metal('#dad6cf', 0.2, { grain: 'fine', bump: 0.08 }), shaft: metal('#c4c2bd', 0.24), cap: plastic('#e6e4de', 0.42),
  'lcd-body': { color: '#1b1c1f', roughness: 0.18, clearcoat: 1, clearcoatRoughness: 0.05 }, 'lcd-seal': { color: '#0b0b0d', roughness: 0.3 }, 'glass-clear': clear({ roughness: 0.02, ior: 1.52, opacity: 0.4 }),
  mic: metal('#8b7a45', 0.35), jack: plastic('#0f0f11', 0.42), plug: plastic('#1a1a1c', 0.5), wire: metal('#b9b4a8', 0.24),
  // the other devices
  screen: { color: '#000' }, 'led-lens': { color: '#4b4a46', roughness: 0.2 }, seam: { color: '#6d6a63', roughness: 1 },
  'shell-white': plastic('#cdc7ba', 0.5, { grain: 'matte', bump: 0.4 }), orange: plastic('#cd5203', 0.4, { bump: 0.2 }), 'flipper-glass': { color: '#24211c', roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.04 },
  coral: plastic('#c9474b', 0.48, { grain: 'matte', bump: 0.22 }), 'coral-gloss': { color: '#d0504f', roughness: 0.14, clearcoat: 0.6, clearcoatRoughness: 0.05 }, cream: plastic('#cfcabd', 0.4, { bump: 0.2 }), 'home-ring': plastic('#8f8c86', 0.4), stick: plastic('#1a1718', 0.6),
  silver: { color: '#d3d5d7', metalness: 0.95, roughness: 0.36, grain: 'fine', bump: 0.4, bend: 20, envMapIntensity: 1.5 }, 'silver-bright': { color: '#dcdfe0', metalness: 0.95, roughness: 0.27, grain: 'fine', bump: 0.12, bend: 20, envMapIntensity: 1.5 }, /* The steep walls of the wells under the cover have rounded depths that poke through it, so it is drawn about 3 mm nearer. */
  cover: { polygonOffset: true, polygonOffsetFactor: 0, polygonOffsetUnits: -30000, color: '#e2e4e6', metalness: 1, roughness: 0.3, anisotropy: 0.6, anisotropyRotation: Math.PI / 2, grain: 'streaks', bump: 0.55, bend: 24, envMapIntensity: 1.6 }, piano: { ...PIANO, color: '#0e0e11' }, 'seam-dark': { color: '#3c4043', roughness: 0.8 }, flash: { color: '#c9ced2', metalness: 0.5, roughness: 0.25, clearcoat: 1 },
  'piano-key': { ...PIANO, color: '#36373c', envMapIntensity: 1.5, bend: 40, rim: 0.55 }, 'cell-grey': plastic('#4b5057', 0.5), 'stick-duo': plastic('#1d2c55', 0.45), 'jack-amber': plastic('#c08a1e', 0.4), caddy: { color: '#8d9093', roughness: 0.3, clearcoat: 0.5 },
  'ds-ring': { ...PIANO, color: '#101013', bend: 26, fold: -75 }, 'ds-black': { ...PIANO, color: '#131316', envMapIntensity: 1.5, bend: 26, fold: -75 }, 'ds-lid': { ...PIANO, color: '#101014', envMapIntensity: 1.3, bend: 26, fold: -75 }, 'silver-dark': { color: '#84888b', metalness: 0.8, roughness: 0.34, grain: 'fine', bump: 0.15 }, 'pad-grey': plastic('#c5c2b8', 0.5, { bump: 0.2 }), 'led-blue': { color: '#24506e', roughness: 0.35 },
  // lamp
  aluminium: metal('#c2c2c6', 0.34, { grain: 'brushed', bump: 0.5 }), enamel: { color: '#26242b', roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.08, side: THREE.DoubleSide }, white: { color: '#efece4', roughness: 0.6 }, accent: plastic('#e8412c', 0.36),
};

export type Prints = Record<string, THREE.Texture>;
/** Printed sheets: picture, then how rough and how metallic the print is. */
const PRINTS: Record<string, [string, number, number]> = {
  'print-top': ['cam-top', 0.45, 0.2], 'print-left': ['cam-left', 0.5, 0], 'print-right': ['cam-right', 0.45, 0.2], 'print-back': ['cam-back', 0.5, 0], 'print-bottom': ['cam-bottom', 0.45, 0.1], 'print-lid': ['cam-lid', 0.28, 0.55], 'print-ring': ['cam-ring', 0.5, 0],
  ...Object.fromEntries(['fl-name', 'fl-back', 'fl-dish', 'fl-pins', 'fl-card', 'sw-front', 'sw-back', 'sw-top', 'sw-flap', 'cy-cover', 'cy-front', 'cy-lens', 'cy-back', 'cy-top', 'cy-bottom', 'psp-front', 'psp-back', 'psp-door', 'psp-disc', 'psp-top', 'psp-bottom', 'psp-left', 'ds-face', 'ds-lid', 'ds-back', 'ds-edge', 'ds-left', 'ds-right'].map((name) => [`print-${name}`, [name, 0.55, 0]])),
};

/** Every picture that prints.tsx makes. */
export const PRINTED = ['po33-front', 'po33-front-orm', 'po33-front-height', 'po33-back', 'po33-back-orm', 'po33-back-height', 'po33-cell', 'po33-cell-orm', ...Object.values(PRINTS).map(([picture]) => picture)];

export function makeMaterial(name: string, prints: Prints, ao?: THREE.Texture): THREE.Material {
  const base = name.replace(/\.\d+$/, '');
  if (PRINTS[base]) {
    const [picture, roughness, metalness] = PRINTS[base];
    const ink = new THREE.MeshPhysicalMaterial({ map: prints[picture], transparent: true, depthWrite: false, roughness, metalness, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: base === 'print-cy-cover' ? -31000 : -2 });
    // The Flipper's name is matt ink. Without glare, and never lit past its own colour, it stays orange from every side.
    if (base === 'print-fl-name') {
      ink.specularIntensity = 0;
      ink.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nvec3 lit = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse;\nfloat most = min(1., .82 / max(lit.r, .001));\nreflectedLight.directDiffuse *= most; reflectedLight.indirectDiffuse *= most; reflectedLight.directSpecular *= 0.; reflectedLight.indirectSpecular *= 0.;'); };
    }
    return ink;
  }
  if (base === 'pcb-front' || base === 'pcb-back') {
    const p = `po33-${base.slice(4)}`, orm = prints[`${p}-orm`];
    return new THREE.MeshPhysicalMaterial({ map: prints[p], roughnessMap: orm, metalnessMap: orm, metalness: 1, roughness: 1, bumpMap: prints[`${p}-height`], bumpScale: 1.6, aoMap: ao });
  }
  if (base === 'cell') return new THREE.MeshPhysicalMaterial({ map: prints['po33-cell'], roughnessMap: prints['po33-cell-orm'], metalnessMap: prints['po33-cell-orm'], metalness: 1, roughness: 1, clearcoat: 0.6, clearcoatRoughness: 0.12, aoMap: ao });
  const { grain: kind, bump = 0, bend, fold = 0, rim = 0, ...look } = LOOKS[base] ?? { color: '#888' };
  const material = new THREE.MeshPhysicalMaterial(look);
  if (ao && !look.transparent) material.aoMap = ao;
  if (kind) { material.normalMap = G[kind](); material.normalScale.setScalar(bump); }
  if (base === 'felt') material.map = G.woolTint();
  if (base === 'cover') material.map = G.streakTint();
  // A lamp is a point here, so a flat sheet of glass would flash white all over at one angle. Glass only shows the room.
  if (look.roughness! < 0.16 && !look.metalness) material.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.directSpecular *= 0.;\n#ifdef USE_CLEARCOAT\nclearcoatSpecularDirect *= 0.;\nclearcoatSpecularIndirect *= .28;\n#endif\nreflectedLight.indirectSpecular *= .28;'); };
  if (bend) material.onBeforeCompile = (s) => {
    const black = !look.metalness, mm = 1 / G[kind!]().repeat.x, slope = Math.tan(THREE.MathUtils.degToRad(bend)) / 50;
    // The parts are stored at another scale, so directions that go through the normal matrix need their length back.
    // How far a spot faces straight out of the device. Edges are found by this, so they stay the same as it turns.
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying float up_; varying vec3 east_, south_;').replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nup_ = normalize(objectNormal).y; east_ = normalize(normalMatrix * vec3(1., 0., 0.)); south_ = normalize(normalMatrix * vec3(0., 0., 1.));');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float up_; varying vec3 east_, south_;')
      // On long thin triangles the frame that is made from neighbouring pixels breaks into dots, so without a grain it is not used at all.
      .replace('#include <normal_fragment_maps>', bump ? '#include <normal_fragment_maps>' : '')
      .replace('#include <clearcoat_normal_fragment_maps>', `#include <clearcoat_normal_fragment_maps>
        vec2 out_ = vNormalMapUv * ${mm.toFixed(1)};
        out_ = clamp((out_ - vec2(0., out_.y < ${(fold / 2 - 0.1).toFixed(1)} ? ${fold.toFixed(1)} : 0.)) * ${slope.toFixed(5)}, -.8, .8);
        vec3 lean = abs(up_) > .8 ? east_ * out_.x + south_ * out_.y : tbn[0] * out_.x + tbn[1] * out_.y;
        normal = normalize(normal + lean);
        #ifdef USE_CLEARCOAT
        clearcoatNormal = normalize(clearcoatNormal + lean);
        #endif`)
      // Weak reflections drown in lacquer. On silver the glare levels off before it turns white and swallows the print.
      .replace('#include <lights_fragment_end>', black ? `#include <lights_fragment_end>
        clearcoatSpecularDirect *= 0.;
        clearcoatSpecularIndirect *= .55 * smoothstep(-.02, .28, clearcoatSpecularIndirect.g);
        reflectedLight.directSpecular *= 0.;
        // A row of tall soft windows behind the eye. They slide across the case as the device turns, so that one of them always lies on it, up to a steep angle.
        vec3 ray = reflect(-normalize(vViewPosition), clearcoatNormal);
        vec2 pane = ray.xy / max(.05, 1. + ray.z) - vec2(-.45, .16);
        float row = (pane.x + .45 * pane.y) / .8, across = abs(row - round(row)) * .8, bright = abs(row) < .5 ? .14 : .1;
        clearcoatSpecularIndirect = max(clearcoatSpecularIndirect, vec3(.92, .95, 1.) * RECIPROCAL_PI * iblIrradiance * bright * (1. - smoothstep(0., .4, across)) * (1. - smoothstep(.1, 1., abs(pane.y))) * (1. - smoothstep(1., 1.7, abs(pane.x))) * step(-.5, ray.z));
        float away = 1. - abs(up_);
        float facing = 0.;
        #if NUM_SPOT_LIGHTS > 0
        facing = max(0., dot(normal, normalize(spotLights[0].position + vViewPosition)));
        #endif
        reflectedLight.indirectDiffuse += ${rim.toFixed(2)} * RECIPROCAL_PI * iblIrradiance * smoothstep(.0, .3, away) * (1. - smoothstep(.3, .9, away)) * (.15 + smoothstep(.35, 1., facing));` : `#include <lights_fragment_end>
        vec3 glare = (reflectedLight.directSpecular + reflectedLight.indirectSpecular) / .78, level = inversesqrt(1. + glare * glare);
        reflectedLight.directSpecular *= level; reflectedLight.indirectSpecular *= level;`);
  };
  // The walls of a hole stand edge-on to the eye, and thin dark lines of them would show through the case. Steep faces go back a little.
  if (!material.polygonOffset && !look.transparent) { material.polygonOffset = true; material.polygonOffsetFactor = 1; }
  material.customProgramCacheKey = () => base;
  return material;
}

/** Wool that stands off its cloth: the same surface again and again, each copy a little further out and with fewer hairs left. */
export function fuzz(cloth: THREE.Mesh, reach = 2, count = 16) {
  return Array.from({ length: count }, (_, i) => {
    const h = (i + 1) / count, shell = new THREE.Mesh(cloth.geometry);
    const material = new THREE.MeshStandardMaterial({ color: new THREE.Color('#c4c4c4').multiplyScalar(0.4 + 1.3 * h * h), roughness: 1, map: G.woolTint(), alphaMap: G.hairs(), alphaTest: 0.08 + 0.86 * h, side: THREE.DoubleSide });
    // Sizes in the file are packed, so the way out is measured in the scene's millimetres.
    material.onBeforeCompile = (s) => {
      s.uniforms.out_ = { value: reach * h };
      s.vertexShader = `uniform float out_;\n${s.vertexShader}`.replace('#include <begin_vertex>', `#include <begin_vertex>
        transformed += normalize(normal) * out_ / length(modelMatrix[0].xyz) + vec3(0., 0., -out_ * out_ * .12 / length(modelMatrix[0].xyz));`);
    };
    shell.layers.mask = cloth.layers.mask;
    shell.receiveShadow = true;
    return Object.assign(shell, { material });
  });
}

/** The part of the desk whose shadows are drawn, in millimetres. */
export const SHADED = [860, 600];
/** The desk takes its shadows from a picture of them, so they can be as soft as they like at no cost per frame. */
export const deskMaterial = (shade: THREE.Texture) => {
  const material = new THREE.MeshPhysicalMaterial({ color: '#c6c1d3', roughness: 0.62, normalMap: G.desk() });
  material.normalScale.setScalar(0.35);
  material.onBeforeCompile = (s) => {
    s.uniforms.shade = { value: shade };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 mm;').replace('#include <begin_vertex>', '#include <begin_vertex>\nmm = position.xz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 mm; uniform sampler2D shade;')
      .replace('#include <lights_fragment_begin>', THREE.ShaderChunk.lights_fragment_begin.replace('getSpotLightInfo( spotLight, geometryPosition, directLight );', `getSpotLightInfo( spotLight, geometryPosition, directLight );
        vec2 on = mm / vec2(${SHADED.map((v) => v.toFixed(1))}) + .5;
        if (all(equal(on, clamp(on, 0., 1.)))) directLight.color *= texture2D(shade, on).r;`));
  };
  return material;
};

/** Draws those shadows from the lamp's depth picture: the lamp is a disc, so a shadow gets softer the further it falls. */
export const SHADE = {
  uniforms: { map: { value: null }, matrix: { value: new THREE.Matrix4() }, near: { value: 1 }, far: { value: 1 }, reach: { value: 1 } },
  vertexShader: 'varying vec2 at; void main() { at = uv; gl_Position = vec4(position.xy, 0., 1.); }',
  fragmentShader: `#include <packing>
    uniform sampler2D map; uniform mat4 matrix; uniform float near, far, reach; varying vec2 at;
    float deep(vec2 p) { return -perspectiveDepthToViewZ(unpackRGBAToDepth(textureLod(map, p, 0.)), near, far); }
    vec2 disc(int i, float n, float turn) { float a = float(i) * 2.39996 + turn; return vec2(cos(a), sin(a)) * sqrt((float(i) + .5) / n); }
    void main() {
      vec4 p = matrix * vec4((at.x - .5) * ${SHADED[0].toFixed(1)}, 0., (at.y - .5) * ${SHADED[1].toFixed(1)}, 1.);
      p.xyz /= p.w;
      gl_FragColor = vec4(1.);
      if (any(notEqual(p.xy, clamp(p.xy, 0., 1.)))) return;
      float own = -perspectiveDepthToViewZ(p.z, near, far), mm = 1. / (2. * own * reach);
      float turn = 6.2832 * fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))));
      float sum = 0., found = 0.;
      for (int i = 0; i < 32; i++) { float d = deep(p.xy + disc(i, 32., turn) * 15. * mm); if (d < own - 1.) { sum += d; found++; } }
      if (found == 0.) return;
      float d = sum / found, wide = max(.9, 30. * (own - d) / d) * mm, lit = 0.;
      for (int i = 0; i < 80; i++) lit += step(own - 1., deep(p.xy + disc(i, 80., turn) * wide));
      gl_FragColor = vec4(vec3(lit / 80.), 1.);
    }`,
};
