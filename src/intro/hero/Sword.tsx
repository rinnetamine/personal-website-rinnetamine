import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import { type Fx, LAST, SWORD_STOP, camZAt, smooth, useStage } from '../journey';
import { type Palette } from '../variants';

// The sword's stop: the katana hangs upside down, tip to the ground, turning slowly, and a
// sakura tree of glowing particles grows up around it as the camera arrives, its trunks winding
// round the blade into a crown of blossom about the hilt, with petals falling through it. Out of
// this stop the next one opens as a portal from the tip of the blade (see Split).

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
    g.rotation.z = -Math.PI / 2; // upside down: the tip points at the ground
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
    c += sc * (1.0 - f) * 2.5;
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

function Sakura({ narrow, light, form, volume }: { narrow: boolean; light: boolean; form: React.MutableRefObject<number>; volume: [number, number, number] }) {
  const n = narrow ? 110 : 220;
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
      base.set([(Math.random() - 0.5) * 2 * volume[0], (Math.random() - 0.5) * 2 * volume[1], (Math.random() - 0.5) * 2 * volume[2]], i * 3);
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
        uVolume: { value: new THREE.Vector3(...volume) },
        uPink: { value: new THREE.Color(light ? '#e0708f' : '#ffb7cd') },
        uWhite: { value: new THREE.Color(light ? '#ffd9e4' : '#fff1f5') },
      },
      side: THREE.DoubleSide,
      transparent: true,
      depthWrite: false,
    });
    return { geo: g, mat: m };
  }, [n, light, volume]);
  useFrame((state) => {
    mat.uniforms.uTime.value = state.clock.elapsedTime;
    mat.uniforms.uForm.value = form.current;
  });
  return <mesh geometry={geo} material={mat} frustumCulled={false} />;
}

/* ------------------------------------------------------------------------ tree */

// The tree is grown once on the CPU as a set of branches; particles are scattered along them.
// Each particle keeps the moment the growth reaches it (0 at the roots, 1 at the last blossom),
// so a single uniform grows the whole tree.
function buildTree(narrow: boolean) {
  const rand = (a: number, b: number) => a + Math.random() * (b - a);
  type Seg = { a: THREE.Vector3; b: THREE.Vector3; t0: number; t1: number; r: number };
  const segs: Seg[] = [];
  const tips: { p: THREE.Vector3; t: number }[] = [];
  // three trunks wind up round the blade from the ground
  const H = 4.6;
  for (let k = 0; k < 3; k++) {
    const a0 = (k / 3) * Math.PI * 2 + 0.4;
    let prev: THREE.Vector3 | null = null;
    const steps = 18;
    for (let i = 0; i <= steps; i++) {
      const u = i / steps;
      const r = 0.95 - 0.55 * Math.sin(u * Math.PI * 0.9) + 0.25 * u;
      const a = a0 + u * 2.2;
      const p = new THREE.Vector3(Math.cos(a) * r, -2.6 + u * H, Math.sin(a) * r * 0.8);
      if (prev) segs.push({ a: prev, b: p, t0: (u - 1 / steps) * 0.5, t1: u * 0.5, r: 0.09 * (1 - u * 0.6) });
      prev = p;
      // branches leave the upper half of each trunk
      if (u > 0.45 && i % 3 === 0) branch(p.clone(), new THREE.Vector3(Math.cos(a) * 0.8, 0.9, Math.sin(a) * 0.8).normalize(), 1.2, 2, u * 0.5);
    }
    tips.push({ p: prev!, t: 0.55 });
  }
  function branch(from: THREE.Vector3, dir: THREE.Vector3, len: number, depth: number, t0: number) {
    const to = from.clone().addScaledVector(dir, len);
    const t1 = t0 + 0.12 + len * 0.05;
    segs.push({ a: from, b: to, t0, t1, r: 0.03 + depth * 0.015 });
    if (depth === 0) {
      tips.push({ p: to, t: t1 });
      return;
    }
    for (let j = 0; j < 2; j++) {
      const d = dir.clone().add(new THREE.Vector3(rand(-0.7, 0.7), rand(-0.1, 0.5), rand(-0.7, 0.7))).normalize();
      branch(to, d, len * rand(0.55, 0.75), depth - 1, t1);
    }
    tips.push({ p: to, t: t1 });
  }

  const bark: number[] = [];
  const barkT: number[] = [];
  const total = segs.reduce((n, q) => n + q.a.distanceTo(q.b), 0);
  const nBark = narrow ? 2600 : 5200;
  for (const q of segs) {
    const m = Math.max(2, Math.round((q.a.distanceTo(q.b) / total) * nBark));
    for (let i = 0; i < m; i++) {
      const u = Math.random();
      const p = q.a.clone().lerp(q.b, u).add(new THREE.Vector3(rand(-1, 1), rand(-1, 1), rand(-1, 1)).multiplyScalar(q.r));
      bark.push(p.x, p.y, p.z);
      barkT.push(q.t0 + (q.t1 - q.t0) * u);
    }
  }
  const bloom: number[] = [];
  const bloomT: number[] = [];
  const nBloom = narrow ? 2200 : 4400;
  for (let i = 0; i < nBloom; i++) {
    const tip = tips[Math.floor(Math.random() * tips.length)];
    // soft clusters round the branch ends
    const r = Math.pow(Math.random(), 0.7) * 0.55;
    const v = new THREE.Vector3(rand(-1, 1), rand(-0.6, 1), rand(-1, 1)).normalize().multiplyScalar(r);
    const p = tip.p.clone().add(v);
    bloom.push(p.x, p.y, p.z);
    bloomT.push(Math.min(1, tip.t + 0.05 + Math.random() * 0.25));
  }
  const max = Math.max(...barkT, ...bloomT);
  return {
    bark: new Float32Array(bark),
    barkT: Float32Array.from(barkT, (t) => t / max),
    bloom: new Float32Array(bloom),
    bloomT: Float32Array.from(bloomT, (t) => t / max),
  };
}

const treeVertex = /* glsl */ `
  attribute float aT;
  attribute float aSeed;
  uniform float uGrow;
  uniform float uTime;
  uniform float uScale;
  uniform float uSize;
  varying float vA;
  varying float vSeed;
  void main() {
    // each particle appears when the growth reaches it, with a small swell
    float g = smoothstep(aT, aT + 0.04, uGrow);
    vec3 p = position;
    // the crown sways a little
    float h = clamp((p.y + 1.0) / 3.5, 0.0, 1.0);
    p.x += sin(uTime * 0.6 + p.y * 0.8 + aSeed * 2.0) * 0.05 * h;
    p.z += cos(uTime * 0.5 + p.x * 0.7) * 0.04 * h;
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    float pop = 1.0 + 0.8 * (1.0 - g) * g * 4.0;
    gl_PointSize = uSize * (0.6 + aSeed * 0.8) * pop * g * uScale / -mv.z;
    vA = g;
    vSeed = aSeed;
  }`;

const treeFragment = /* glsl */ `
  uniform vec3 uColor;
  uniform vec3 uColor2;
  uniform float uGain;
  varying float vA;
  varying float vSeed;
  void main() {
    float r = length(gl_PointCoord * 2.0 - 1.0);
    float a = smoothstep(1.0, 0.0, r);
    gl_FragColor = vec4(mix(uColor, uColor2, vSeed) * uGain, a * a * vA);
  }`;

function TreePoints({ pos, t, color, color2, size, gain, light, grow }: { pos: Float32Array; t: Float32Array; color: string; color2: string; size: number; gain: number; light: boolean; grow: React.MutableRefObject<number> }) {
  const { geometry, material } = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('aT', new THREE.BufferAttribute(t, 1));
    g.setAttribute('aSeed', new THREE.BufferAttribute(Float32Array.from({ length: t.length }, () => Math.random()), 1));
    const m = new THREE.ShaderMaterial({
      vertexShader: treeVertex,
      fragmentShader: treeFragment,
      uniforms: {
        uGrow: { value: 0 },
        uTime: { value: 0 },
        uScale: { value: 1 },
        uSize: { value: size },
        uColor: { value: new THREE.Color() },
        uColor2: { value: new THREE.Color() },
        uGain: { value: 1 },
      },
      transparent: true,
      depthWrite: false,
    });
    return { geometry: g, material: m };
  }, [pos, t, size]);
  useFrame((state) => {
    const u = material.uniforms;
    u.uTime.value = state.clock.elapsedTime;
    const cam = state.camera as THREE.PerspectiveCamera;
    u.uScale.value = (state.size.height * state.viewport.dpr) / (2 * Math.tan(THREE.MathUtils.degToRad(cam.fov) / 2));
    u.uColor.value.set(color);
    u.uColor2.value.set(color2);
    u.uGain.value = light ? 1 : gain;
    material.blending = light ? THREE.NormalBlending : THREE.AdditiveBlending;
  });
  // the growth is set per stop, so it is read when the points are drawn
  return <points geometry={geometry} material={material} frustumCulled={false} onBeforeRender={() => (material.uniforms.uGrow.value = grow.current)} />;
}

/* ----------------------------------------------------------------------- stop */

export function Sword({ fx, narrow, reduced, palette }: { fx: Fx; narrow: boolean; reduced: boolean; palette: Palette }) {
  const root = useRef<THREE.Group>(null!);
  const sword = useRef<THREE.Group>(null!);
  const grow = useRef(0);
  const form = useRef(0);
  const idle = useRef(0);
  const tree = useMemo(() => buildTree(narrow), [narrow]);
  // in front of the camera at the sword's stop, to the left of the note
  const at = useMemo(() => new THREE.Vector3(narrow ? 0 : -2.1, 0.1, camZAt(SWORD_STOP / LAST) - 11), [narrow]);
  const K = 1.15; // sword scale: 2.9 * K long
  const tipLocal = useMemo(() => new THREE.Vector3(0, -1.45, 0), []);

  useFrame((_, dt) => {
    if (!reduced) idle.current += dt;
  });
  useStage(fx, (t) => {
    const x = t * LAST;
    // this stop's world only
    const here = Math.round(x) === SWORD_STOP;
    root.current.visible = here;
    if (!here) return;
    grow.current = reduced ? 1 : smooth(0.68, 1.0, x);
    form.current = reduced ? 1 : smooth(0.75, 1.05, x);
    root.current.position.copy(at);
    sword.current.rotation.set(0, idle.current * 0.25 + 0.6, 0);
    sword.current.scale.setScalar(K);
    root.current.updateMatrixWorld(true);
    fx.tip.copy(tipLocal);
    sword.current.localToWorld(fx.tip);
  });

  const blossom = palette.light ? '#e0708f' : '#ffb7cd';
  const blossom2 = palette.light ? '#ffd9e4' : '#fff1f5';
  return (
    <group ref={root} visible={false}>
      <group ref={sword}>
        <SwordModel />
      </group>
      <group scale={narrow ? 0.55 : 0.7} position={[0, -0.35, 0]}>
        <TreePoints pos={tree.bark} t={tree.barkT} color={palette.light ? '#5a4036' : '#7a4a3c'} color2={palette.a} size={0.045} gain={0.6} light={!!palette.light} grow={grow} />
        <TreePoints pos={tree.bloom} t={tree.bloomT} color={blossom} color2={blossom2} size={0.07} gain={0.75} light={!!palette.light} grow={grow} />
      </group>
      <group scale={0.55}>
        <Sakura narrow={narrow} light={!!palette.light} form={form} volume={[4.5, 5, 3]} />
      </group>
    </group>
  );
}
