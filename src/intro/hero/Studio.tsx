import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { useGLTF, useScroll } from '@react-three/drei';
import * as THREE from 'three';
import { GLSL_GLYPH, glyphAtlas } from '../ascii';
import { camZAt, smooth } from '../journey';
import { LogoParticles } from './LogoParticles';
import { type HeroProps, place } from './place';

// One long road for the camera: a field of drifting ASCII glyphs that settles into a skyline
// of towers, breaks up roughly into a big mark with the name, and ends on a katana standing in
// a fall of sakura petals. The glyph field and the petals are shaders; the sword is modelled
// here from a few simple parts.
const T_CITY: [number, number] = [0.1, 0.3]; // the field settles into towers
const T_BREAK: [number, number] = [0.41, 0.5]; // ...and breaks apart again
const zAt = (t: number) => camZAt(t);

/* ------------------------------------------------------------ glyph field + skyline */

function buildField(n: number) {
  const a = new Float32Array(n * 3); // drifting cloud
  const b = new Float32Array(n * 3); // on the towers
  const seed = new Float32Array(n * 4);
  // towers on both sides of a street running away from the camera
  type Box = { x: number; z: number; w: number; d: number; h: number };
  const boxes: Box[] = [];
  for (const side of [-1, 1]) {
    let z = 4;
    while (z > -20) {
      const w = 1.1 + Math.random() * 1.6;
      const d = 1.2 + Math.random() * 1.2;
      const h = 2.5 + Math.pow(Math.random(), 1.8) * 8;
      boxes.push({ x: side * (3.0 + w / 2 + Math.random() * 1.4), z: z - d / 2, w, d, h });
      z -= d + 0.15 + Math.random() * 0.5;
    }
  }
  const area = boxes.map((q) => q.h * (q.w + q.d) * 2 + q.w * q.d);
  const total = area.reduce((x, y) => x + y, 0);
  const snap = (v: number, s: number) => Math.round(v / s) * s;
  for (let i = 0; i < n; i++) {
    a.set([(Math.random() - 0.5) * 18, (Math.random() - 0.5) * 9, 6 - Math.random() * 16], i * 3);
    let r = Math.random() * total;
    let k = 0;
    while (k < boxes.length - 1 && r > area[k]) r -= area[k++];
    const q = boxes[k];
    const u = Math.random();
    const y = -2.6 + Math.random() * q.h;
    let x = q.x;
    let z = q.z;
    if (u < 0.45) { x = q.x + (q.x > 0 ? -q.w / 2 : q.w / 2); z = q.z + (Math.random() - 0.5) * q.d; } // street face
    else if (u < 0.8) { x = q.x + (Math.random() - 0.5) * q.w; z = q.z + q.d / 2; } // face towards the camera
    else if (u < 0.9) { x = q.x + (Math.random() - 0.5) * q.w; z = q.z - q.d / 2; }
    else { x = q.x + (Math.random() - 0.5) * q.w; z = q.z + (Math.random() - 0.5) * q.d; }
    // snapped to a grid so the faces read as windows
    b.set([snap(x, 0.22), snap(y, 0.34), snap(z, 0.22)], i * 3);
    seed.set([Math.random(), Math.random(), Math.random(), Math.random()], i * 4);
  }
  return { a, b, seed };
}

const fieldVertex = /* glsl */ `
  attribute vec3 aB;
  attribute vec4 aSeed;
  uniform float uTime;
  uniform float uScale;
  uniform float uCity;
  uniform float uBreak;
  uniform vec2 uPointer;
  uniform float uAspect;
  uniform vec3 uTrail[24]; // where the pointer has been: ndc x, ndc y, seconds ago
  uniform vec2 uTrailV[24]; // and how fast it was going there (ndc per second)
  uniform vec4 uDrift; // sprung drift of the whole field (xy) and its speed (zw)
  varying float vLevel;
  varying float vMix;
  varying float vA;
  void main() {
    float s = aSeed.x;
    // drifting field: one coherent stream. Every glyph rides the same slow current (a little
    // faster or slower by its own seed), carried along a wave that travels with it, so the
    // symbols flow instead of jiggling.
    vec3 p = position;
    float speed = 0.45 + s * 0.5;
    p.x = mod(p.x + 9.0 + uTime * speed, 18.0) - 9.0;
    p.y += sin(p.x * 0.35 + p.z * 0.2 + uTime * 0.25) * 0.7 + sin(p.x * 0.17 - uTime * 0.12) * 0.5;
    p.z += cos(p.x * 0.25 + uTime * 0.2) * 0.8;
    float edge = smoothstep(9.0, 7.0, abs(p.x));
    // settle into the towers, each glyph a little late
    float m = smoothstep(0.0, 1.0, clamp(uCity * 1.8 - s * 0.8, 0.0, 1.0));
    vec3 q = mix(p, aB, m);
    // rough break: glyphs get thrown outwards in a jagged way
    vec3 dir = normalize(vec3(aSeed.y - 0.5, aSeed.z - 0.5, aSeed.w - 0.5) + 1e-3);
    float br = smoothstep(0.0, 1.0, clamp(uBreak * 1.6 - aSeed.w * 0.6, 0.0, 1.0));
    q += dir * br * (4.0 + aSeed.x * 14.0);
    // momentum: the outer glyphs trail behind the pointer on a spring, light ones the most,
    // and stretch a little along the way it is going
    float outer = smoothstep(1.5, 9.0, length(q.xy));
    float light = 0.45 + aSeed.w * 0.9;
    q.xy += (uDrift.xy * 3.2 + uDrift.zw * 0.9) * outer * light * (1.0 - m * 0.7);
    vec4 mv = modelViewMatrix * vec4(q, 1.0);
    vec4 clip = projectionMatrix * mv;
    vec2 ndc = clip.xy / clip.w;
    // water: the pointer drags the glyphs around it along with it, a wide soft wake that keeps
    // carrying them a little further and then lets go, so they speed up and slow down with momentum
    vec2 push = vec2(0.0);
    float lit = 0.0;
    for (int i = 0; i < 24; i++) {
      vec3 tp = uTrail[i];
      vec2 d = (ndc - tp.xy) * vec2(uAspect, 1.0);
      float age = tp.z;
      float life = exp(-age * 1.1) * smoothstep(4.0, 2.5, age) * smoothstep(0.0, 0.25, age + 0.1);
      float wake = exp(-dot(d, d) * 5.5) * life;
      push += uTrailV[i] * wake * 0.07;
      lit += wake * min(length(uTrailV[i]), 2.0) * 0.18;
    }
    clip.xy += push * vec2(1.0 / uAspect, 1.0) * clip.w * (1.0 - br);
    gl_Position = clip;
    float near = smoothstep(0.5, 3.0, -mv.z);
    gl_PointSize = clamp((0.11 + aSeed.y * 0.08) * uScale / -mv.z, 3.0, 17.0);
    vLevel = clamp(0.25 + lit * 0.35 + 0.75 * fract(aSeed.z * 7.0 + uTime * 0.03 * (1.0 - m) + m * (q.y + 3.0) * 0.05), 0.0, 0.999);
    vMix = aSeed.y;
    vA = near * mix(edge, 1.0, m) * (1.0 - br) * clamp(0.5 + 0.5 * aSeed.z + lit * 0.6, 0.0, 1.4);
  }`;

const fieldFragment = /* glsl */ `
  uniform sampler2D uAtlas;
  uniform vec3 uA;
  uniform vec3 uB;
  varying float vLevel;
  varying float vMix;
  varying float vA;
  ${GLSL_GLYPH}
  void main() {
    float g = glyph(floor(vLevel * 9.0), gl_PointCoord);
    gl_FragColor = vec4(mix(uA, uB, vMix) * 1.25, g * vA);
  }`;

function GlyphField({ narrow, palette, scroll }: { narrow: boolean; palette: HeroProps['palette']; scroll: { offset: number } }) {
  const n = narrow ? 5000 : 10000;
  const { geometry, material } = useMemo(() => {
    const { a, b, seed } = buildField(n);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(a, 3));
    g.setAttribute('aB', new THREE.BufferAttribute(b, 3));
    g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 4));
    const m = new THREE.ShaderMaterial({
      vertexShader: fieldVertex,
      fragmentShader: fieldFragment,
      uniforms: {
        uAtlas: { value: glyphAtlas() },
        uTime: { value: 0 },
        uScale: { value: 1 },
        uCity: { value: 0 },
        uBreak: { value: 0 },
        uAspect: { value: 1 },
        uPointer: { value: new THREE.Vector2(9, 9) },
        uDrift: { value: new THREE.Vector4() },
        uTrail: { value: Array.from({ length: 24 }, () => new THREE.Vector3(9, 9, 99)) },
        uTrailV: { value: Array.from({ length: 24 }, () => new THREE.Vector2()) },
        uA: { value: new THREE.Color() },
        uB: { value: new THREE.Color() },
      },
      transparent: true,
      depthWrite: false,
    });
    return { geometry: g, material: m };
  }, [n]);

  const trail = useMemo(() => ({ last: new THREE.Vector2(9, 9), lastT: 0, head: 0, pos: new THREE.Vector2(), vel: new THREE.Vector2() }), []);
  useFrame((state, dt) => {
    const t = scroll.offset;
    const u = material.uniforms;
    // age the pointer trail, and drop a new point whenever the pointer has moved far enough
    const pts = u.uTrail.value as THREE.Vector3[];
    pts.forEach((v) => (v.z += dt));
    // a loose spring: the field follows the pointer late, overshoots a little, and settles
    const step = Math.min(dt, 0.05);
    const px = state.pointer.x < 5 ? state.pointer.x : 0;
    const py = state.pointer.x < 5 ? state.pointer.y : 0;
    trail.vel.x += ((px - trail.pos.x) * 9 - trail.vel.x * 2.6) * step;
    trail.vel.y += ((py - trail.pos.y) * 9 - trail.vel.y * 2.6) * step;
    trail.pos.addScaledVector(trail.vel, step);
    u.uDrift.value.set(trail.pos.x, trail.pos.y, trail.vel.x, trail.vel.y);
    const moved = trail.last.distanceTo(state.pointer);
    if (moved > 0.02 && state.pointer.x < 5) {
      const secs = Math.max(0.016, state.clock.elapsedTime - trail.lastT);
      const v = u.uTrailV.value as THREE.Vector2[];
      trail.head = (trail.head + 1) % 24;
      pts[trail.head].set(state.pointer.x, state.pointer.y, 0);
      v[trail.head].set((state.pointer.x - trail.last.x) / secs, (state.pointer.y - trail.last.y) / secs).clampLength(0, 3);
      trail.last.copy(state.pointer);
      trail.lastT = state.clock.elapsedTime;
    }
    u.uTime.value = state.clock.elapsedTime;
    u.uCity.value = smooth(T_CITY[0], T_CITY[1], t);
    u.uBreak.value = smooth(T_BREAK[0], T_BREAK[1], t);
    u.uPointer.value.set(state.pointer.x, state.pointer.y);
    u.uAspect.value = state.size.width / state.size.height;
    const cam = state.camera as THREE.PerspectiveCamera;
    u.uScale.value = (state.size.height * state.viewport.dpr) / (2 * Math.tan(THREE.MathUtils.degToRad(cam.fov) / 2));
    u.uA.value.set(palette.a);
    u.uB.value.set(palette.b);
    material.blending = palette.light ? THREE.NormalBlending : THREE.AdditiveBlending;
  });
  // the glyph field is positioned in world space, so it needs no frustum culling
  return <points geometry={geometry} material={material} frustumCulled={false} />;
}

/* ------------------------------------------------------------------------ katana */

// The Senbonzakura model (blade runs along x in the file): stood upright, 2.9 units long.
function SwordModel() {
  const { scene } = useGLTF('/models/senbonzakura.glb');
  const obj = useMemo(() => {
    const o = scene.clone(true);
    o.traverse((m) => {
      const mesh = m as THREE.Mesh;
      if (mesh.isMesh) {
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        mats.forEach((mt) => { (mt as THREE.MeshStandardMaterial).envMapIntensity = 1.6; });
      }
    });
    const box = new THREE.Box3().setFromObject(o);
    const c = box.getCenter(new THREE.Vector3());
    const k = 2.9 / (box.max.x - box.min.x);
    o.position.set(-c.x, -c.y, -c.z);
    const g = new THREE.Group();
    g.add(o);
    g.scale.setScalar(k);
    g.rotation.z = Math.PI / 2;
    const outer = new THREE.Group();
    outer.add(g);
    return outer;
  }, [scene]);
  return <primitive object={obj} />;
}

/* ---------------------------------------------------------------------- sakura */

const petalVertex = /* glsl */ `
  attribute vec3 aBase;
  attribute vec4 aSeed;
  uniform float uTime;
  uniform vec3 uVolume;
  uniform float uForm;
  varying vec2 vUv;
  varying float vShade;
  mat3 rot(vec3 a) {
    vec3 c = cos(a), s = sin(a);
    mat3 rx = mat3(1.0, 0.0, 0.0, 0.0, c.x, s.x, 0.0, -s.x, c.x);
    mat3 ry = mat3(c.y, 0.0, -s.y, 0.0, 1.0, 0.0, s.y, 0.0, c.y);
    mat3 rz = mat3(c.z, s.z, 0.0, -s.z, c.z, 0.0, 0.0, 0.0, 1.0);
    return rz * ry * rx;
  }
  void main() {
    vec3 v = uVolume;
    float fall = uTime * (0.35 + aSeed.x * 0.45);
    vec3 c = aBase;
    c.y = mod(aBase.y - fall + v.y, 2.0 * v.y) - v.y;
    c.x = mod(aBase.x + uTime * 0.25 + sin(uTime * 0.5 + aSeed.y * 6.28) * 0.7 + v.x, 2.0 * v.x) - v.x;
    c.z += sin(uTime * 0.4 + aSeed.z * 6.28) * 0.6;
    vec3 ang = vec3(uTime * (0.6 + aSeed.x) + aSeed.w * 6.28, uTime * (0.9 + aSeed.y) + aSeed.z * 6.28, aSeed.w * 6.28);
    // petals gather out of fine dust: tiny and scattered first, then they open and settle
    float f = smoothstep(0.0, 1.0, clamp(uForm * 1.7 - aSeed.w * 0.7, 0.0, 1.0));
    vec3 sc = normalize(vec3(aSeed.y - 0.5, aSeed.z - 0.5, aSeed.x - 0.5) + 1e-3);
    c += sc * (1.0 - f) * 5.0;
    vec3 p = position;
    p.z += pow(abs(p.x), 2.0) * 3.0 * 0.4; // a little cup, so the petal is not flat
    p = rot(ang) * (p * (0.55 + aSeed.z * 0.45) * (0.1 + 0.9 * f));
    vec4 mv = modelViewMatrix * vec4(c + p, 1.0);
    gl_Position = projectionMatrix * mv;
    vUv = uv;
    vShade = 0.65 + 0.35 * abs((rot(ang) * vec3(0.0, 0.0, 1.0)).z);
  }`;

const petalFragment = /* glsl */ `
  uniform vec3 uPink;
  uniform vec3 uWhite;
  varying vec2 vUv;
  varying float vShade;
  void main() {
    vec3 col = mix(uWhite, uPink, smoothstep(0.0, 0.8, vUv.y));
    gl_FragColor = vec4(col * vShade, 0.92);
  }`;

function Sakura({ narrow, light, form }: { narrow: boolean; light: boolean; form: React.MutableRefObject<number> }) {
  const n = narrow ? 160 : 380;
  const { geo, mat } = useMemo(() => {
    // a petal: a rounded leaf with a small notch at the tip
    const s = new THREE.Shape();
    s.moveTo(0, -0.1);
    s.bezierCurveTo(0.12, -0.08, 0.13, 0.1, 0.035, 0.15);
    s.lineTo(0, 0.12);
    s.lineTo(-0.035, 0.15);
    s.bezierCurveTo(-0.13, 0.1, -0.12, -0.08, 0, -0.1);
    const petal = new THREE.ShapeGeometry(s, 6);
    const pos = petal.getAttribute('position');
    const uv = new Float32Array(pos.count * 2);
    for (let i = 0; i < pos.count; i++) { uv[i * 2] = pos.getX(i) * 4 + 0.5; uv[i * 2 + 1] = (pos.getY(i) + 0.1) / 0.25; }
    petal.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    const g = new THREE.InstancedBufferGeometry().copy(petal as unknown as THREE.InstancedBufferGeometry);
    g.instanceCount = n;
    const base = new Float32Array(n * 3);
    const seed = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) {
      base.set([(Math.random() - 0.5) * 18, (Math.random() - 0.5) * 12, (Math.random() - 0.5) * 9], i * 3);
      seed.set([Math.random(), Math.random(), Math.random(), Math.random()], i * 4);
    }
    g.setAttribute('aBase', new THREE.InstancedBufferAttribute(base, 3));
    g.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seed, 4));
    const m = new THREE.ShaderMaterial({
      vertexShader: petalVertex,
      fragmentShader: petalFragment,
      uniforms: {
        uTime: { value: 0 },
        uForm: { value: 0 },
        uVolume: { value: new THREE.Vector3(9, 6, 4) },
        uPink: { value: new THREE.Color(light ? '#e0708f' : '#ffb7cd') },
        uWhite: { value: new THREE.Color(light ? '#ffd9e4' : '#fff1f5') },
      },
      side: THREE.DoubleSide,
      transparent: true,
      depthWrite: false,
    });
    return { geo: g, mat: m };
  }, [n, light]);
  useFrame((state) => {
    mat.uniforms.uTime.value = state.clock.elapsedTime;
    mat.uniforms.uForm.value = form.current;
  });
  return <mesh geometry={geo} material={mat} frustumCulled={false} />;
}

/* ------------------------------------------------------------------- glass slabs */

// Scenes are told apart by big tilted slabs of glass standing across the road: the camera
// flies through each one on the way from one scene to the next.
const SLABS: { t: number; rot: [number, number, number]; x: number; y: number; s: number }[] = [
  { t: 0.355, rot: [0.1, 0.5, -0.12], x: 0.4, y: 0.1, s: 1 },
  { t: 0.355, rot: [-0.12, -0.55, 0.1], x: -0.6, y: -0.2, s: 0.7 },
  { t: 0.545, rot: [0.15, -0.45, 0.14], x: -0.3, y: 0.1, s: 1 },
  { t: 0.545, rot: [-0.1, 0.5, -0.08], x: 0.8, y: -0.1, s: 0.65 },
  { t: 0.73, rot: [0.08, 0.55, 0.1], x: 0.2, y: 0.0, s: 1 },
  { t: 0.73, rot: [-0.14, -0.5, -0.12], x: -0.7, y: 0.2, s: 0.7 },
];

function Slabs({ palette, narrow }: { palette: HeroProps['palette']; narrow: boolean }) {
  const refs = useRef<(THREE.Group | null)[]>([]);
  const { fill, rim, edge } = useMemo(() => {
    const w = 3.6, h = 2.1, r = 0.34;
    const sh = new THREE.Shape();
    sh.moveTo(-w + r, -h);
    sh.lineTo(w - r, -h); sh.quadraticCurveTo(w, -h, w, -h + r);
    sh.lineTo(w, h - r); sh.quadraticCurveTo(w, h, w - r, h);
    sh.lineTo(-w + r, h); sh.quadraticCurveTo(-w, h, -w, h - r);
    sh.lineTo(-w, -h + r); sh.quadraticCurveTo(-w, -h, -w + r, -h);
    const fill = new THREE.ShapeGeometry(sh, 8);
    const pts = sh.getPoints(12).map((v) => new THREE.Vector3(v.x, v.y, 0));
    const rim = new THREE.BufferGeometry().setFromPoints(pts);
    return { fill, rim, edge: 1 };
  }, []);
  void edge;
  const fillMat = useMemo(() => new THREE.MeshBasicMaterial({ color: palette.b, transparent: true, opacity: 0.035, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }), [palette.b]);
  const rimMat = useMemo(() => new THREE.LineBasicMaterial({ color: palette.a, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending }), [palette.a]);
  useFrame((state) => {
    const camZ = state.camera.position.z;
    SLABS.forEach((sl, i) => {
      const g = refs.current[i];
      if (!g) return;
      const ahead = camZ - zAt(sl.t) + i * 0.0;
      const k = smooth(26, 10, ahead) * smooth(-2, 1, ahead);
      g.visible = k > 0.01;
      g.scale.setScalar(sl.s * (narrow ? 0.55 : 1) * (0.85 + 0.15 * k));
      g.position.set(sl.x * (narrow ? 0.3 : 1), sl.y, zAt(sl.t) - (i % 2) * 1.2);
      g.rotation.set(sl.rot[0], sl.rot[1] + (1 - k) * 0.5 * Math.sign(sl.rot[1]), sl.rot[2]);
    });
    fillMat.opacity = 0.035;
    rimMat.opacity = 0.55;
  });
  return (
    <>
      {SLABS.map((_, i) => (
        <group key={i} ref={(el) => (refs.current[i] = el)} visible={false}>
          <mesh geometry={fill} material={fillMat} />
          <lineLoop geometry={rim} material={rimMat} />
        </group>
      ))}
    </>
  );
}

/* ----------------------------------------------------------------------- scene */

export function Studio({ group, fx, narrow, reduced, palette }: HeroProps) {
  const scroll = useScroll();
  const logo = useRef<THREE.Group>(null!);
  const sword = useRef<THREE.Group>(null!);
  const petals = useRef<THREE.Group>(null!);
  const idle = useRef(0);
  const form = useRef(0);
  const zLogo = zAt(0.6) - 7;
  const zSword = -37;

  useFrame((state, dt) => {
    place(group.current, state.clock, scroll.offset, fx, narrow, 1);
    if (!reduced) idle.current += dt;
    const t = scroll.offset;
    const camZ = zAt(t);
    // the mark: swells in as the glyphs break up, goes once the camera has passed
    const aheadLogo = camZ - zLogo;
    logo.current.visible = aheadLogo < 11 && aheadLogo > -2;
    logo.current.scale.setScalar(narrow ? 1.2 : 1.9 * smooth(11, 7, aheadLogo) * smooth(2, 5, aheadLogo));
    logo.current.rotation.y = Math.sin(idle.current * 0.3) * 0.25 - state.pointer.x * 0.15;
    // the sword rises into view and then turns slowly
    const aheadSword = camZ - zSword;
    const grow = smooth(22, 14, aheadSword) * smooth(0.5, 2.5, aheadSword);
    sword.current.visible = grow > 0.01;
    // the camera goes down the blade: the sword is long, stands on end and slides up as the scroll
    // ends, so the view runs from the tip to the hilt while the blade turns; petals gather around it
    const k = narrow ? 2.0 : 3.1;
    const half = 1.45 * k;
    const d = smooth(0.8, 1.0, t);
    sword.current.scale.setScalar(k * grow);
    sword.current.position.set(narrow ? 0 : 1.3, 1.5 - half + (2 * half - 3.0) * d - (1 - grow) * 1.5, zSword);
    sword.current.rotation.set(0.0, idle.current * 0.3 + 0.6 + d * Math.PI * 3, 0.1 - state.pointer.x * 0.05);
    form.current = smooth(21, 12, aheadSword);
    petals.current.visible = aheadSword < 24;
    petals.current.position.set(0, 0, zSword);
  });

  return (
    <>
      <group ref={group} />
      <GlyphField narrow={narrow} palette={palette} scroll={scroll} />
      <Slabs palette={palette} narrow={narrow} />
      <group ref={logo} position={[0, 0, zLogo]} visible={false}>
        <LogoParticles palette={palette} narrow={narrow} scale={1} />
      </group>
      <group ref={sword}>
        <SwordModel />
      </group>
      <group ref={petals} visible={false}>
        <Sakura narrow={narrow} light={!!palette.light} form={form} />
      </group>
    </>
  );
}
