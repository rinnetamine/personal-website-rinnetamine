import { createContext, useContext, useEffect, useMemo, useRef } from 'react';
import { createPortal, useFrame } from '@react-three/fiber';
import { Environment, Lightformer, useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import { GLSL_GLYPH, glyphAtlas } from '../ascii';
import { smooth } from '../journey';
import { type Split } from '../Split';
import { LogoParticles } from './LogoParticles';
import { type HeroProps } from './place';

// Four worlds in a row: the ASCII water, a city of glyph towers, the big mark with the name,
// and a katana standing in a fall of sakura petals. The glyph field and the petals are shaders;
// the sword is a real model.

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
  uniform float uCalm; // home screen: the flying glyphs stay faint behind the mesh
  uniform vec2 uPointer;
  uniform float uAspect;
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
    vec4 mv = modelViewMatrix * vec4(q, 1.0);
    vec4 clip = projectionMatrix * mv;
    vec2 ndc = clip.xy / clip.w;
    vec2 push = vec2(0.0);
    float lit = 0.0;
    clip.xy += push * vec2(1.0 / uAspect, 1.0) * clip.w * (1.0 - br);
    gl_Position = clip;
    float near = smoothstep(0.5, 3.0, -mv.z);
    gl_PointSize = clamp((0.11 + aSeed.y * 0.08) * uScale / -mv.z, 3.0, 17.0);
    vLevel = clamp(0.25 + lit * 0.35 + 0.75 * fract(aSeed.z * 7.0 + uTime * 0.03 * (1.0 - m) + m * (q.y + 3.0) * 0.05), 0.0, 0.999);
    vMix = aSeed.y;
    vA = near * uCalm * mix(edge, 1.0, m) * (1.0 - br) * clamp(0.5 + 0.5 * aSeed.z + lit * 0.6, 0.0, 1.4);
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

type FieldLook = { city: number; brk: number; calm: number };

function GlyphField({ narrow, palette, look, share = 1 }: { narrow: boolean; palette: HeroProps['palette']; look: () => FieldLook; share?: number }) {
  const n = Math.round((narrow ? 5000 : 10000) * share);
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
        uCalm: { value: 1 },
        uAspect: { value: 1 },
        uPointer: { value: new THREE.Vector2(9, 9) },
        uA: { value: new THREE.Color() },
        uB: { value: new THREE.Color() },
      },
      transparent: true,
      depthWrite: false,
    });
    return { geometry: g, material: m };
  }, [n]);

  useFrame((state) => {
    const u = material.uniforms;
    const l = look();
    u.uTime.value = state.clock.elapsedTime;
    u.uCity.value = l.city;
    u.uBreak.value = l.brk;
    u.uCalm.value = l.calm;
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

/* ---------------------------------------------------------------------- worlds */

// Four separate worlds, each its own scene with its own camera and background (see Split):
// the ASCII water, the glyph city at night, the mark with the name, the sword at dusk. Each one
// reads the scroll stop it should show from split.x and moves its camera itself. Stops: 0 water,
// 1-2 city, 3 mark, 4-5 sword.

function useWorld(split: Split | undefined, index: number, ink: boolean, bg: string | null, mix: number) {
  const world = useMemo(() => {
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 200);
    return { scene, camera, ink, bg: null as THREE.Color | null };
  }, [ink]);
  const { palette } = useStudio();
  useEffect(() => {
    world.bg = bg ? new THREE.Color(palette.bg).lerp(new THREE.Color(bg), mix) : null;
    if (split) split.worlds[index] = world;
    return () => {
      if (split && split.worlds[index] === world) split.worlds[index] = undefined;
    };
  }, [split, index, world, bg, mix, palette.bg]);
  return world;
}

const StudioContext = createContext<{ palette: HeroProps['palette']; narrow: boolean; split?: Split }>(null!);
const useStudio = () => useContext(StudioContext);

const pos = new THREE.Vector3();
const look = new THREE.Vector3();

// 0: the water. The ASCII mesh is drawn under it; only faint glyphs drift behind.
function WaterWorld() {
  const { palette, narrow, split } = useStudio();
  const w = useWorld(split, 0, true, null, 0);
  useFrame(() => {
    if (!split) return;
    const x = split.x[0];
    split.aim(w.camera, pos.set(0, 0, 6 - x * 4), look.set(0, 0, -4 - x * 4));
  });
  return createPortal(<GlyphField narrow={narrow} palette={palette} share={0.6} look={() => ({ city: 0, brk: 0, calm: 0.3 })} />, w.scene, { camera: w.camera });
}

// 1: the city. The glyphs flow into towers as the camera arrives, then it flies along the street
// above the roofs, looking down across them.
function CityWorld() {
  const { palette, narrow, split } = useStudio();
  const w = useWorld(split, 1, false, palette.b, palette.light ? 0.08 : 0.03);
  const field = useRef<FieldLook>({ city: 0, brk: 0, calm: 1 });
  useFrame(() => {
    if (!split) return;
    const x = split.x[1];
    const k = smooth(0.7, 2.3, x);
    field.current.city = smooth(0.7, 1.2, x);
    field.current.brk = smooth(2.05, 2.3, x) * 0.35;
    split.aim(w.camera, pos.set(Math.sin(x * 1.7) * 0.6, 1.5 + k * 6.5, 9 - k * 14), look.set(0, -0.5 + k * 1.5, -6 - k * 14), Math.sin(x * 1.3) * 0.03);
  });
  return createPortal(<GlyphField narrow={narrow} palette={palette} look={() => field.current} />, w.scene, { camera: w.camera });
}

// 2: the mark, with the name over it (the name is page text, shown on this stop).
function MarkWorld() {
  const { palette, narrow, split } = useStudio();
  const w = useWorld(split, 2, false, palette.a, palette.light ? 0.06 : 0.025);
  const logo = useRef<THREE.Group>(null!);
  useFrame((state) => {
    if (!split) return;
    const x = split.x[2];
    split.aim(w.camera, pos.set(0, 0.1, 7 - (x - 3) * 3.5), look.set(0, 0.1, -3));
    logo.current.rotation.y = Math.sin(state.clock.elapsedTime * 0.3) * 0.25 - state.pointer.x * 0.15;
  });
  return createPortal(
    <>
      <GlyphField narrow={narrow} palette={palette} share={0.3} look={() => ({ city: 0, brk: 0, calm: 0.35 })} />
      <group ref={logo} scale={narrow ? 1.2 : 1.9}>
        <LogoParticles palette={palette} narrow={narrow} scale={1} />
      </group>
    </>,
    w.scene,
    { camera: w.camera },
  );
}

// 3: the sword at dusk. Petals gather out of dust as the camera arrives; then the camera goes
// down the blade while it turns.
function SwordWorld({ reduced }: { reduced: boolean }) {
  const { palette, narrow, split } = useStudio();
  const w = useWorld(split, 3, false, '#ff9fbf', palette.light ? 0.1 : 0.03);
  const sword = useRef<THREE.Group>(null!);
  const form = useRef(0);
  const idle = useRef(0);
  useFrame((state, dt) => {
    if (!split) return;
    if (!reduced) idle.current += dt;
    const x = split.x[3];
    split.aim(w.camera, pos.set(0, 0, 9 + (1 - smooth(3.7, 4.2, x)) * 1.5), look.set(0, 0, 0));
    const k = narrow ? 2.0 : 3.1;
    const half = 1.45 * k;
    const d = smooth(4, 5, x);
    sword.current.scale.setScalar(k);
    sword.current.position.set(0, 1.5 - half + (2 * half - 3.0) * d, 0);
    sword.current.rotation.set(0.0, idle.current * 0.3 + 0.6 + d * Math.PI * 3, 0.1 - state.pointer.x * 0.05);
    form.current = smooth(3.7, 4.3, x);
  });
  return createPortal(
    <>
      <Environment key={palette.name} resolution={256}>
        <Lightformer form="rect" intensity={5} color={palette.env[0]} position={[0, 5, 3]} scale={[12, 2.5, 1]} target={[0, 0, 0]} />
        <Lightformer form="rect" intensity={7} color={palette.env[1]} position={[-5, 1, 3]} scale={[2.5, 9, 1]} target={[0, 0, 0]} />
        <Lightformer form="rect" intensity={6} color={palette.env[2]} position={[5, 0, 2]} scale={[2.5, 9, 1]} target={[0, 0, 0]} />
        <Lightformer form="rect" intensity={2.5} color="#ffffff" position={[0, -4, 3]} scale={[9, 2, 1]} target={[0, 0, 0]} />
        <Lightformer form="rect" intensity={3} color={palette.env[0]} position={[0, 3, -5]} scale={[8, 2, 1]} target={[0, 0, 0]} />
      </Environment>
      <group ref={sword}>
        <SwordModel />
      </group>
      <Sakura narrow={narrow} light={!!palette.light} form={form} />
    </>,
    w.scene,
    { camera: w.camera },
  );
}

export function Studio({ group, narrow, reduced, palette, split }: HeroProps) {
  const ctx = useMemo(() => ({ palette, narrow, split }), [palette, narrow, split]);
  return (
    <StudioContext.Provider value={ctx}>
      <group ref={group} />
      <WaterWorld />
      <CityWorld />
      <MarkWorld />
      <SwordWorld reduced={reduced} />
    </StudioContext.Provider>
  );
}
