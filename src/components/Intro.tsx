import { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import {
  Environment,
  Lightformer,
  MeshTransmissionMaterial,
  Scroll,
  ScrollControls,
  useProgress,
  useScroll,
  useTexture,
} from '@react-three/drei';
import * as THREE from 'three';
import { PROJECTS } from '../data/projects';
import { career } from '../data/characterSheet';
import '../intro.css';

export type Destination = 'about' | 'projects';

// Scroll sections: hero, note, one per project, the landing roll.
const SECTION_COUNT = 3 + PROJECTS.length;
const LAST = SECTION_COUNT - 1;
const TRAVEL = 34; // how far the camera flies down -z over the whole scroll
const camZAt = (t: number) => 6 - t * TRAVEL;
const LEAVE_MS = 1100;

// GLSL-style smoothstep: works with a > b too (fades out instead of in).
const smooth = (a: number, b: number, x: number) => {
  const t = THREE.MathUtils.clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

/* ------------------------------------------------------------------ d20 */

interface Face {
  center: THREE.Vector3;
  normal: THREE.Vector3;
  up: THREE.Vector3;
  n: number;
}

function buildD20() {
  const geo = new THREE.IcosahedronGeometry(1, 0);
  const pos = geo.getAttribute('position');
  const faces: Face[] = [];
  for (let i = 0; i < pos.count; i += 3) {
    const a = new THREE.Vector3().fromBufferAttribute(pos, i);
    const b = new THREE.Vector3().fromBufferAttribute(pos, i + 1);
    const c = new THREE.Vector3().fromBufferAttribute(pos, i + 2);
    const center = a.clone().add(b).add(c).divideScalar(3);
    const normal = center.clone().normalize();
    const up = a.clone().sub(center);
    up.sub(normal.clone().multiplyScalar(up.dot(normal))).normalize();
    faces.push({ center, normal, up, n: 0 });
  }
  // Like a real d20: opposite faces add up to 21.
  let next = 1;
  for (const f of faces) {
    if (f.n) continue;
    const opposite = faces.find((g) => !g.n && g !== f && g.normal.dot(f.normal) < -0.99)!;
    f.n = next;
    opposite.n = 21 - next;
    next++;
  }
  // Rotation that turns the 20 towards the camera, upright.
  const f20 = faces.find((f) => f.n === 20)!;
  const toCamera = new THREE.Quaternion().setFromUnitVectors(f20.normal, new THREE.Vector3(0, 0, 1));
  const up = f20.up.clone().applyQuaternion(toCamera);
  const landed = new THREE.Quaternion()
    .setFromAxisAngle(new THREE.Vector3(0, 0, 1), Math.atan2(up.x, up.y))
    .multiply(toCamera);
  return { geo, faces, landed, edges: new THREE.EdgesGeometry(geo) };
}

function numberTexture(n: number) {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#ffe2b0';
  ctx.font = `700 ${n > 9 ? 50 : 56}px Georgia, 'Times New Roman', serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(n), size / 2, size / 2 + 6);
  if (n === 6 || n === 9) ctx.fillRect(size / 2 - 13, size / 2 + 32, 26, 4);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

// Die offset from the camera at each section, then scale.
type Key = [x: number, y: number, z: number, s: number];
const DIE_WIDE: Key[] = [
  [1.25, 0.3, -6, 1],
  [-1.75, 0, -6, 1],
  ...PROJECTS.map((): Key => [0, 4.6, -22, 0.9]),
  [0, 0.42, -6, 0.9],
];
const DIE_NARROW: Key[] = [
  [0, 0.75, -7.5, 0.8],
  [0, 1.0, -7.5, 0.72],
  ...PROJECTS.map((): Key => [0, 5.2, -22, 0.8]),
  [0, 0.85, -7, 0.75],
];

function sampleKeys(keys: Key[], t: number): Key {
  const x = t * LAST;
  const i = Math.min(Math.floor(x), LAST - 1);
  const f = THREE.MathUtils.smootherstep(x - i, 0, 1);
  return keys[i].map((v, k) => v + (keys[i + 1][k] - v) * f) as Key;
}

function D20({ narrow, reduced }: { narrow: boolean; reduced: boolean }) {
  const group = useRef<THREE.Group>(null!);
  const twenty = useRef<THREE.MeshBasicMaterial>(null!);
  const scroll = useScroll();
  const { geo, faces, landed, edges } = useMemo(buildD20, []);
  const textures = useMemo(() => faces.map((f) => numberTexture(f.n)), [faces]);
  const numberMatrices = useMemo(
    () =>
      faces.map((f) => {
        const x = new THREE.Vector3().crossVectors(f.up, f.normal);
        const m = new THREE.Matrix4().makeBasis(x, f.up, f.normal);
        m.setPosition(f.center.clone().addScaledVector(f.normal, 0.004));
        return m;
      }),
    [faces],
  );
  const tmp = useMemo(
    () => ({
      tumble: new THREE.Quaternion(),
      tilt: new THREE.Quaternion(),
      aim: new THREE.Quaternion(),
      e: new THREE.Euler(),
      idle: 0,
    }),
    [],
  );
  const { size } = useThree();
  const isMobile = size.width < 700;

  useFrame((state, dt) => {
    const t = scroll.offset;
    const [x, y, z, s] = sampleKeys(narrow ? DIE_NARROW : DIE_WIDE, t);
    const g = group.current;
    g.position.set(x, y, camZAt(t) + z);
    g.scale.setScalar(s);

    const land = smooth(0.84, 0.985, t);
    if (!reduced) tmp.idle += dt * (1 - land);
    tmp.e.set(t * 7.3 + tmp.idle * 0.17, t * 5.1 + tmp.idle * 0.29, t * 2.7);
    tmp.tumble.setFromEuler(tmp.e).slerp(landed, land);
    tmp.e.set(-state.pointer.y * 0.22, state.pointer.x * 0.32, 0);
    tmp.tilt.slerp(tmp.aim.setFromEuler(tmp.e), 1 - Math.exp(-dt * 4));
    g.quaternion.copy(tmp.tilt).multiply(tmp.tumble);

    // The 20 starts to glow as it lands.
    twenty.current.color.setScalar(1 + land * 1.6);
  });

  return (
    <group ref={group}>
      <mesh geometry={geo}>
        <MeshTransmissionMaterial
          samples={isMobile ? 6 : 8}
          resolution={isMobile ? 384 : 512}
          thickness={1.1}
          roughness={0.04}
          ior={1.45}
          chromaticAberration={0.4}
          anisotropicBlur={0.1}
          distortion={0.25}
          distortionScale={0.4}
          temporalDistortion={reduced ? 0 : 0.08}
          color="#fff1dc"
          attenuationColor="#ffc890"
          attenuationDistance={4}
        />
      </mesh>
      <lineSegments geometry={edges} scale={1.002}>
        <lineBasicMaterial color="#ffc97a" transparent opacity={0.5} toneMapped={false} />
      </lineSegments>
      {faces.map((f, i) => (
        <mesh key={f.n} matrix={numberMatrices[i]} matrixAutoUpdate={false}>
          <planeGeometry args={[0.36, 0.36]} />
          <meshBasicMaterial
            ref={f.n === 20 ? twenty : undefined}
            map={textures[i]}
            transparent
            depthWrite={false}
            toneMapped={false}
          />
        </mesh>
      ))}
      <Spark />
    </group>
  );
}

// A soft ember in the middle of the die, seen through the glass.
function Spark() {
  const tex = useMemo(() => {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const ctx = c.getContext('2d')!;
    const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, 'rgba(255,214,150,1)');
    g.addColorStop(0.35, 'rgba(255,140,60,0.35)');
    g.addColorStop(1, 'rgba(255,120,40,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 64);
    return new THREE.CanvasTexture(c);
  }, []);
  return (
    <sprite scale={0.75}>
      <spriteMaterial map={tex} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
    </sprite>
  );
}

/* --------------------------------------------------------------- world */

const backdropShader = {
  vertexShader: /* glsl */ `
    varying vec3 vDir;
    void main() {
      vDir = normalize(position);
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }`,
  fragmentShader: /* glsl */ `
    varying vec3 vDir;
    void main() {
      vec3 d = normalize(vDir);
      float warm = pow(max(dot(d, normalize(vec3(-0.65, 0.55, -0.55))), 0.0), 3.0);
      float cold = pow(max(dot(d, normalize(vec3(0.7, -0.5, -0.5))), 0.0), 4.0);
      vec3 col = vec3(0.027, 0.031, 0.043);
      col += vec3(1.0, 0.55, 0.22) * warm * 0.2;
      col += vec3(0.13, 0.83, 0.93) * cold * 0.09;
      gl_FragColor = vec4(col, 1.0);
    }`,
};

function Backdrop() {
  const ref = useRef<THREE.Mesh>(null!);
  useFrame(({ camera }) => ref.current.position.copy(camera.position));
  return (
    <mesh ref={ref} renderOrder={-1}>
      <sphereGeometry args={[80, 32, 16]} />
      <shaderMaterial args={[backdropShader]} side={THREE.BackSide} depthWrite={false} />
    </mesh>
  );
}

const emberShader = {
  vertexShader: /* glsl */ `
    uniform float uTime;
    uniform float uPixel;
    attribute vec4 aSeed; // phase, rise speed, size, hue
    varying float vAlpha;
    varying float vHue;
    void main() {
      vec3 p = position;
      p.y = mod(p.y + uTime * aSeed.y + 6.0, 12.0) - 6.0;
      p.x += sin(uTime * 0.6 + aSeed.x * 6.283) * 0.25;
      p.z += cos(uTime * 0.5 + aSeed.x * 4.0) * 0.25;
      vec4 mv = modelViewMatrix * vec4(p, 1.0);
      gl_Position = projectionMatrix * mv;
      float dist = -mv.z;
      gl_PointSize = min(aSeed.z * uPixel * 14.0 / dist, 70.0 * uPixel);
      float flicker = 0.6 + 0.4 * sin(uTime * (2.0 + aSeed.x * 3.0) + aSeed.x * 30.0);
      vAlpha = flicker * smoothstep(38.0, 8.0, dist) * smoothstep(0.4, 2.0, dist);
      vHue = aSeed.w;
    }`,
  fragmentShader: /* glsl */ `
    varying float vAlpha;
    varying float vHue;
    void main() {
      float r = length(gl_PointCoord - 0.5);
      float a = smoothstep(0.5, 0.0, r);
      a *= a;
      vec3 col = mix(vec3(1.0, 0.6, 0.24), vec3(0.4, 0.86, 1.0), step(0.87, vHue));
      gl_FragColor = vec4(col, a * vAlpha);
    }`,
};

function Embers({ count, reduced }: { count: number; reduced: boolean }) {
  const { gl } = useThree();
  const [geometry, material] = useMemo(() => {
    const pos = new Float32Array(count * 3);
    const seed = new Float32Array(count * 4);
    for (let i = 0; i < count; i++) {
      pos.set([(Math.random() - 0.5) * 20, (Math.random() - 0.5) * 12, 10 - Math.random() * 56], i * 3);
      seed.set([Math.random(), 0.08 + Math.random() * 0.25, 0.4 + Math.random() ** 3 * 2.6, Math.random()], i * 4);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 4));
    const m = new THREE.ShaderMaterial({
      ...emberShader,
      uniforms: { uTime: { value: 0 }, uPixel: { value: gl.getPixelRatio() } },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    return [g, m];
  }, [count, gl]);
  useFrame((_, dt) => {
    if (!reduced) material.uniforms.uTime.value += dt;
  });
  return <points geometry={geometry} material={material} frustumCulled={false} />;
}

/* -------------------------------------------------------- project cards */

const cardShader = {
  vertexShader: /* glsl */ `
    uniform float uHover;
    varying vec2 vUv;
    void main() {
      vUv = uv;
      vec3 p = position;
      p.z -= p.x * p.x * 0.035 * (1.0 - uHover);
      gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
    }`,
  fragmentShader: /* glsl */ `
    uniform sampler2D uMap;
    uniform float uHover;
    uniform float uFade;
    uniform vec3 uTint;
    uniform vec2 uSize;
    varying vec2 vUv;
    float sdRound(vec2 p, vec2 b, float r) {
      vec2 q = abs(p) - b + r;
      return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
    }
    void main() {
      vec2 p = (vUv - 0.5) * uSize;
      float d = sdRound(p, uSize * 0.5 - 0.04, 0.1);
      float inside = smoothstep(0.006, -0.006, d);
      float rim = smoothstep(0.04, 0.0, abs(d));
      float shift = 0.002 + 0.01 * uHover;
      vec3 col = vec3(
        texture2D(uMap, vUv + vec2(shift, 0.0)).r,
        texture2D(uMap, vUv).g,
        texture2D(uMap, vUv - vec2(shift, 0.0)).b
      );
      col *= 0.93 + 0.07 * sin(vUv.y * 1600.0);
      col *= mix(0.62, 1.0, uHover);
      col = mix(col, uTint * rim * 1.4, rim * 0.85);
      gl_FragColor = vec4(col, max(inside, rim * 0.9) * uFade);
    }`,
};

const CARD_W = 2.9;
const CARD_H = CARD_W * (540 / 960);

function ProjectCard({ index, narrow, onOpen }: { index: number; narrow: boolean; onOpen: () => void }) {
  const project = PROJECTS[index];
  const map = useTexture(project.shots[0].src!);
  const ref = useRef<THREE.Mesh>(null!);
  const [hovered, setHovered] = useState(false);
  const scroll = useScroll();
  const { viewport, camera } = useThree();
  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        ...cardShader,
        uniforms: {
          uMap: { value: map },
          uHover: { value: 0 },
          uFade: { value: 0 },
          uTint: { value: new THREE.Color(project.color) },
          uSize: { value: new THREE.Vector2(CARD_W, CARD_H) },
        },
        transparent: true,
        depthWrite: false,
      }),
    [map, project.color],
  );

  const section = 2 + index;
  const z = camZAt(section / LAST) - 5.5;
  const side = index % 2 === 0 ? 1 : -1;

  useEffect(() => {
    document.body.style.cursor = hovered ? 'pointer' : '';
    return () => {
      document.body.style.cursor = '';
    };
  }, [hovered]);

  useFrame((state, dt) => {
    const m = ref.current;
    const ahead = camZAt(scroll.offset) - z;
    const u = material.uniforms;
    u.uFade.value = smooth(9.5, 7, ahead) * smooth(1.2, 3.6, ahead);
    u.uHover.value = THREE.MathUtils.damp(u.uHover.value, hovered ? 1 : 0, 6, dt);

    // Fit the card to the screen width on phones.
    const visW = viewport.getCurrentViewport(camera, [0, 0, z]).width;
    const s = narrow ? Math.min(1, (visW * 0.88) / CARD_W) : 1;
    m.scale.setScalar(s);
    m.position.set(narrow ? 0 : side * 1.55, narrow ? 0.55 : 0.05 + Math.sin(state.clock.elapsedTime * 0.7 + index) * 0.06, z);
    const h = u.uHover.value;
    m.rotation.set(
      -state.pointer.y * 0.18 * h,
      (narrow ? 0 : -side * 0.22) + state.pointer.x * 0.25 * h,
      0,
    );
  });

  return (
    <mesh
      ref={ref}
      material={material}
      onPointerOver={(e) => {
        e.stopPropagation();
        setHovered(true);
      }}
      onPointerOut={() => setHovered(false)}
      onClick={(e) => {
        e.stopPropagation();
        onOpen();
      }}
    >
      <planeGeometry args={[CARD_W, CARD_H, 32, 1]} />
    </mesh>
  );
}

/* ---------------------------------------------- camera + leave transition */

const warpShader = {
  // A screen-space quad: covers the whole view whatever the camera does.
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = vec4(position.xy, 0.0, 1.0);
    }`,
  fragmentShader: /* glsl */ `
    uniform float uP;
    uniform vec2 uAspect;
    varying vec2 vUv;
    float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float noise(vec2 p) {
      vec2 i = floor(p), f = fract(p);
      vec2 u = f * f * (3.0 - 2.0 * f);
      return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y);
    }
    float fbm(vec2 p) {
      float v = 0.0, a = 0.5;
      for (int i = 0; i < 4; i++) { v += a * noise(p); p *= 2.03; a *= 0.5; }
      return v;
    }
    void main() {
      vec2 c = (vUv - 0.5) * uAspect;
      // The screen burns in from the edges, like paper held to a candle.
      float field = length(c) * 0.85 + fbm(c * 3.0) * 0.45 + fbm(c * 16.0) * 0.1;
      float d = field - (1.3 - uP * 1.6); // > 0: burnt
      float burnt = smoothstep(-0.004, 0.004, d);
      float glow = smoothstep(0.045, 0.0, abs(d));
      float scorch = smoothstep(-0.16, 0.0, d) * (1.0 - burnt);
      vec3 hot = mix(vec3(1.0, 0.45, 0.12), vec3(1.0, 0.85, 0.6), glow * glow);
      vec3 col = mix(vec3(0.03, 0.02, 0.015), hot * 1.5, glow);
      col = mix(col, vec3(0.027, 0.027, 0.04), burnt * (1.0 - glow));
      gl_FragColor = vec4(col, max(max(burnt, glow), scorch * 0.7));
    }`,
};

function Rig({
  leaving,
  onLeft,
  reduced,
}: {
  leaving: { to: Destination; at: number } | null;
  onLeft: (to: Destination) => void;
  reduced: boolean;
}) {
  const scroll = useScroll();
  const { camera, size } = useThree();
  const cam = camera as THREE.PerspectiveCamera;
  const veil = useRef<THREE.Mesh>(null!);
  const parallax = useMemo(() => new THREE.Vector2(), []);
  const done = useRef(false);
  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        ...warpShader,
        uniforms: { uP: { value: 0 }, uAspect: { value: new THREE.Vector2(1, 1) } },
        transparent: true,
        depthTest: false,
        depthWrite: false,
      }),
    [],
  );

  useFrame((state, dt) => {
    const t = scroll.offset;
    const p = leaving ? Math.min(1, (performance.now() - leaving.at) / LEAVE_MS) : 0;
    const dive = p * p;

    parallax.lerp(state.pointer, 1 - Math.exp(-dt * (reduced ? 1 : 3)));
    const z = camZAt(t) - dive * 4.5;
    cam.position.set(parallax.x * 0.28, parallax.y * 0.16, z);
    cam.lookAt(parallax.x * 0.08, parallax.y * 0.05, z - 10);
    const fov = 40 + dive * 30;
    if (Math.abs(cam.fov - fov) > 0.01) {
      cam.fov = fov;
      cam.updateProjectionMatrix();
    }

    veil.current.visible = p > 0;
    material.uniforms.uP.value = p;
    material.uniforms.uAspect.value.set(size.width / size.height, 1);

    if (leaving && p >= 1 && !done.current) {
      done.current = true;
      onLeft(leaving.to);
    }
  });

  return (
    <mesh ref={veil} material={material} renderOrder={10} visible={false} frustumCulled={false}>
      <planeGeometry args={[2, 2]} />
    </mesh>
  );
}

/* ----------------------------------------------------------------- page */

function usePrefersReducedMotion() {
  return useMemo(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches, []);
}

function Loader() {
  const { active, progress } = useProgress();
  const [roll, setRoll] = useState(1);
  const [gone, setGone] = useState(false);
  const ready = !active && progress === 100;
  useEffect(() => {
    if (ready) {
      setRoll(20);
      const id = window.setTimeout(() => setGone(true), 700);
      return () => window.clearTimeout(id);
    }
    const id = window.setInterval(() => setRoll(1 + Math.floor(Math.random() * 19)), 80);
    return () => window.clearInterval(id);
  }, [ready]);
  useEffect(() => {
    const id = window.setTimeout(() => setGone(true), 5000);
    return () => window.clearTimeout(id);
  }, []);
  if (gone) return null;
  return (
    <div className={`intro-loader${ready ? ' is-done' : ''}`} aria-hidden="true">
      <span className="intro-mono">rolling</span>
      <span className="intro-loader__n">{roll}</span>
    </div>
  );
}

export function Intro({ onEnter }: { onEnter: (to: Destination) => void }) {
  const reduced = usePrefersReducedMotion();
  const [leaving, setLeaving] = useState<{ to: Destination; at: number } | null>(null);
  const [narrow, setNarrow] = useState(() => window.innerWidth / window.innerHeight < 0.8);
  useEffect(() => {
    const on = () => setNarrow(window.innerWidth / window.innerHeight < 0.8);
    window.addEventListener('resize', on);
    return () => window.removeEventListener('resize', on);
  }, []);

  const go = (to: Destination) => {
    if (leaving) return;
    if (reduced) onEnter(to);
    else setLeaving({ to, at: performance.now() });
  };

  return (
    <div className={`intro${leaving ? ' is-leaving' : ''}`}>
      <Canvas
        camera={{ position: [0, 0, 6], fov: 40, near: 0.1, far: 200 }}
        dpr={[1, 1.75]}
        gl={{ antialias: true, powerPreference: 'high-performance' }}
        className="intro-canvas"
      >
        <Suspense fallback={null}>
          <Environment resolution={256}>
            <Lightformer form="rect" intensity={4} color="#ffb366" position={[-4, 3, 3]} scale={[5, 2, 1]} target={[0, 0, 0]} />
            <Lightformer form="rect" intensity={2} color="#22d3ee" position={[4, -2.5, 1]} scale={[4, 2, 1]} target={[0, 0, 0]} />
            <Lightformer form="ring" intensity={2.5} color="#fff1dc" position={[0, 4, -4]} scale={2.5} target={[0, 0, 0]} />
          </Environment>
          <ScrollControls pages={SECTION_COUNT} damping={reduced ? 0 : 0.18} style={{ scrollbarWidth: 'none' }}>
            <Backdrop />
            <Embers count={narrow ? 700 : 1500} reduced={reduced} />
            <D20 narrow={narrow} reduced={reduced} />
            {PROJECTS.map((p, i) => (
              <ProjectCard key={p.id} index={i} narrow={narrow} onOpen={() => go('projects')} />
            ))}
            <Rig leaving={leaving} onLeft={onEnter} reduced={reduced} />
            <Scroll html style={{ width: '100%' }}>
              <Sections onGo={go} />
            </Scroll>
          </ScrollControls>
        </Suspense>
      </Canvas>

      <header className="intro-bar">
        <span className="intro-brand">
          <img src="/favicon.svg" alt="" width={22} height={22} />
          <span className="intro-mono">{career.name}</span>
        </span>
        <nav className="intro-pill" aria-label="Primary">
          <button type="button" onClick={() => go('about')}>
            About
          </button>
          <span className="intro-pill__line" aria-hidden="true" />
          <button type="button" onClick={() => go('projects')}>
            Projects
          </button>
        </nav>
      </header>

      <div className="intro-grain" aria-hidden="true" />
      <div className="intro-vignette" aria-hidden="true" />
      <Loader />
    </div>
  );
}

function Sections({ onGo }: { onGo: (to: Destination) => void }) {
  return (
    <main className="intro-sections">
      <section className="intro-section intro-section--hero">
        <p className="intro-mono intro-eyebrow">{career.location}</p>
        <h1 className="intro-title">
          Artjoms
          <br />
          Dvils
        </h1>
        <p className="intro-mono intro-hero__side">
          {career.title}
          <br />
          {career.background}
        </p>
        <p className="intro-mono intro-scroll" aria-hidden="true">
          Scroll to roll
        </p>
      </section>

      <section className="intro-section intro-section--right">
        <div className="intro-block">
          <p className="intro-mono intro-eyebrow">Lv 19 · Tinkerer</p>
          <h2 className="intro-h2">
            {career.note.map((line) => (
              <span key={line}>{line}</span>
            ))}
          </h2>
          <button type="button" className="intro-link" onClick={() => onGo('about')}>
            Read the character sheet
          </button>
        </div>
      </section>

      {PROJECTS.map((p, i) => (
        <section key={p.id} className={`intro-section ${i % 2 === 0 ? 'intro-section--left' : 'intro-section--right'}`}>
          <div className="intro-block" style={{ '--tint': p.color } as React.CSSProperties}>
            <p className="intro-mono intro-eyebrow">
              Quest {String(i + 1).padStart(2, '0')} / {String(PROJECTS.length).padStart(2, '0')} · {p.category}
            </p>
            <h2 className="intro-h2 intro-h2--project">{p.title}</h2>
            <ul className="intro-mono intro-list">
              {p.highlights.map((h) => (
                <li key={h}>{h}</li>
              ))}
            </ul>
            <button type="button" className="intro-link" onClick={() => onGo('projects')}>
              Load the disc
            </button>
          </div>
        </section>
      ))}

      <section className="intro-section intro-section--end">
        <p className="intro-mono intro-eyebrow">Natural 20</p>
        <h2 className="intro-h2 intro-h2--end">Pick a door.</h2>
        <div className="intro-doors">
          <button type="button" className="intro-door" onClick={() => onGo('about')}>
            <span className="intro-mono">About me</span>
            The tavern
          </button>
          <button type="button" className="intro-door" onClick={() => onGo('projects')}>
            <span className="intro-mono">Projects</span>
            The console
          </button>
        </div>
      </section>
    </main>
  );
}
