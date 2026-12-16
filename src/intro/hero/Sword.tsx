import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import { type Fx, LAST, SWORD_STOP, camZAt, smooth, useStage, worldOf } from '../journey';
import { type Palette } from '../variants';

// The sword's world, over two scroll stops: the katana hangs upside down right in front of the
// camera, much taller than the screen, and spins while it slides up past the view, so the
// camera travels from the handle down to the tip. Sakura petals drawn from glowing particles
// gather out of dust and swirl round the blade. Out of this world the next stop opens as a
// portal from the tip of the blade (see Split).

/* ------------------------------------------------------------------------ katana */

// The Senbonzakura model (blade runs along x in the file): stood on end, 2.9 units long.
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

/* ---------------------------------------------------------------------- petals */

// A petal is a couple of dozen points scattered inside a petal outline: a rounded leaf with a
// small notch at the outer end. The petals swirl round the blade in the vertex shader.
function petalPoints(m: number) {
  const out: number[] = [];
  while (out.length < m * 2) {
    const x = Math.random() * 2 - 1;
    const y = Math.random();
    const w = Math.pow(Math.sin(Math.PI * Math.min(y * 1.08, 1)), 0.7) * 0.5; // half width at y
    const notch = y > 0.86 && Math.abs(x) < (y - 0.86) * 1.6;
    if (Math.abs(x) < w && !notch) out.push(x * 0.6, y);
  }
  return out;
}

const petalVertex = /* glsl */ `
  attribute vec4 aPetal; // place along the blade, angle round it, distance from it, seed
  uniform float uTime;
  uniform float uForm;
  uniform float uScale;
  uniform float uSize;
  uniform float uLength;
  uniform float uPull; // drawn into the portal at the tip
  uniform vec3 uTip;
  varying float vY;
  varying float vA;
  mat3 rot(vec3 a) {
    vec3 c = cos(a), s = sin(a);
    mat3 rx = mat3(1.0, 0.0, 0.0, 0.0, c.x, s.x, 0.0, -s.x, c.x);
    mat3 ry = mat3(c.y, 0.0, -s.y, 0.0, 1.0, 0.0, s.y, 0.0, c.y);
    mat3 rz = mat3(c.z, s.z, 0.0, -s.z, c.z, 0.0, 0.0, 0.0, 1.0);
    return rz * ry * rx;
  }
  void main() {
    float seed = aPetal.w;
    // round the blade in a slow vortex, drifting down along it
    float a = aPetal.y + uTime * (0.35 + seed * 0.3);
    float half_ = uLength * 0.5 + 1.0;
    float y = mod(aPetal.x - uTime * (0.15 + seed * 0.15) + half_, 2.0 * half_) - half_;
    float r = aPetal.z * (1.0 + 0.15 * sin(uTime * 0.7 + seed * 9.0));
    vec3 c = vec3(cos(a) * r, y, sin(a) * r);
    // gathered out of fine dust as the camera arrives
    float f = smoothstep(0.0, 1.0, clamp(uForm * 1.7 - seed * 0.7, 0.0, 1.0));
    vec3 dir = normalize(vec3(fract(seed * 13.7) - 0.5, fract(seed * 7.3) - 0.5, fract(seed * 3.1) - 0.5) + 1e-3);
    c += dir * (1.0 - f) * 3.0;
    // as the portal opens they spiral in on the tip, tighter and smaller
    float k = clamp(uPull * 1.5 - seed * 0.5, 0.0, 1.0);
    k = k * k * (3.0 - 2.0 * k);
    float sa = a * 2.0 + uTime * 3.0;
    vec3 orbit = uTip + vec3(cos(sa), sin(sa) * 0.35, sin(sa)) * (1.0 - k) * 1.4;
    c = mix(c, orbit, k);
    vec3 ang = vec3(uTime * (0.5 + seed) + seed * 6.28, uTime * (0.8 + fract(seed * 5.0)) + seed * 3.0, seed * 6.28);
    vec3 p = vec3(position.x, position.y - 0.5, 0.0);
    p.z += p.x * p.x * 0.9; // a little cup, so the petal is not flat
    p = rot(ang) * (p * (0.16 + 0.1 * fract(seed * 17.0)) * (0.15 + 0.85 * f) * (1.0 - 0.85 * k));
    vec4 mv = modelViewMatrix * vec4(c + p, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = clamp(uSize * uScale / -mv.z, 1.0, 6.0);
    vY = position.y;
    vA = 0.35 + 0.65 * f;
  }`;

const petalFragment = /* glsl */ `
  uniform vec3 uPink;
  uniform vec3 uWhite;
  uniform float uGain;
  varying float vY;
  varying float vA;
  void main() {
    float r = length(gl_PointCoord * 2.0 - 1.0);
    float a = smoothstep(1.0, 0.1, r);
    gl_FragColor = vec4(mix(uWhite, uPink, smoothstep(0.0, 0.85, vY)) * uGain, a * vA);
  }`;

function Petals({ narrow, light, form, pull, length }: { narrow: boolean; light: boolean; form: React.MutableRefObject<number>; pull: React.MutableRefObject<number>; length: number }) {
  const n = narrow ? 150 : 280;
  const m = 42;
  const { geometry, material } = useMemo(() => {
    const pos = new Float32Array(n * m * 3);
    const petal = new Float32Array(n * m * 4);
    for (let i = 0; i < n; i++) {
      const shape = petalPoints(m);
      const along = (Math.random() - 0.5) * (length + 2);
      const angle = Math.random() * Math.PI * 2;
      const radius = 0.55 + Math.pow(Math.random(), 0.7) * 2.2;
      const seed = Math.random();
      for (let j = 0; j < m; j++) {
        pos.set([shape[j * 2], shape[j * 2 + 1], 0], (i * m + j) * 3);
        petal.set([along, angle, radius, seed], (i * m + j) * 4);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('aPetal', new THREE.BufferAttribute(petal, 4));
    const mat = new THREE.ShaderMaterial({
      vertexShader: petalVertex,
      fragmentShader: petalFragment,
      uniforms: {
        uTime: { value: 0 },
        uForm: { value: 0 },
        uScale: { value: 1 },
        uSize: { value: 0.04 },
        uLength: { value: length },
        uPull: { value: 0 },
        uTip: { value: new THREE.Vector3(0, -length / 2, 0) },
        uPink: { value: new THREE.Color() },
        uWhite: { value: new THREE.Color() },
        uGain: { value: 1 },
      },
      transparent: true,
      depthWrite: false,
    });
    return { geometry: g, material: mat };
  }, [n, length]);
  useFrame((state) => {
    const u = material.uniforms;
    u.uTime.value = state.clock.elapsedTime;
    const cam = state.camera as THREE.PerspectiveCamera;
    u.uScale.value = (state.size.height * state.viewport.dpr) / (2 * Math.tan(THREE.MathUtils.degToRad(cam.fov) / 2));
    u.uPink.value.set(light ? '#d9587d' : '#ff9fc0');
    u.uWhite.value.set(light ? '#f7c4d4' : '#fff0f5');
    u.uGain.value = light ? 1 : 0.9;
    material.blending = light ? THREE.NormalBlending : THREE.AdditiveBlending;
  });
  // how far the petals have gathered is set per stop, so it is read when they are drawn
  return <points geometry={geometry} material={material} frustumCulled={false} onBeforeRender={() => {
        material.uniforms.uForm.value = form.current;
        material.uniforms.uPull.value = pull.current;
      }}
    />;
}

/* ----------------------------------------------------------------------- world */

const K = 3.2; // the sword is 2.9 * K long: about two and a half screens
const LENGTH = 2.9 * K;
const DIST = 6; // from the camera

export function Sword({ fx, narrow, reduced, palette }: { fx: Fx; narrow: boolean; reduced: boolean; palette: Palette }) {
  const root = useRef<THREE.Group>(null!);
  const sword = useRef<THREE.Group>(null!);
  const form = useRef(0);
  const pull = useRef(0);
  const idle = useRef(0);
  const tipLocal = useMemo(() => new THREE.Vector3(0, -1.45, 0), []);

  useFrame((_, dt) => {
    if (!reduced) idle.current += dt;
  });
  useStage(fx, (t) => {
    const x = t * LAST;
    const here = worldOf(Math.round(x)) === SWORD_STOP;
    root.current.visible = here;
    if (!here) return;
    // from the handle (as the world comes in) to the tip (as the portal opens)
    const d = reduced ? smooth(SWORD_STOP, SWORD_STOP + 1, x) : smooth(SWORD_STOP - 0.3, SWORD_STOP + 1.3, x);
    const top = 1.7 - LENGTH / 2; // the end of the handle just above the screen
    const bottom = LENGTH / 2 - 0.35; // the tip a little below the middle
    root.current.position.set(narrow ? 0 : -0.55, THREE.MathUtils.lerp(top, bottom, d), camZAt(t) - DIST);
    sword.current.rotation.set(0, idle.current * 0.35 + d * Math.PI * 5, 0.04);
    sword.current.scale.setScalar(K);
    form.current = reduced ? 1 : smooth(SWORD_STOP - 0.3, SWORD_STOP + 0.1, x);
    pull.current = reduced ? 0 : smooth(SWORD_STOP + 1.02, SWORD_STOP + 1.28, x);
    root.current.updateMatrixWorld(true);
    fx.tip.copy(tipLocal);
    sword.current.localToWorld(fx.tip);
  });

  return (
    <group ref={root} visible={false}>
      <group ref={sword}>
        <SwordModel />
      </group>
      <Petals narrow={narrow} light={!!palette.light} form={form} pull={pull} length={LENGTH} />
    </group>
  );
}
