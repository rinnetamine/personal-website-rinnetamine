import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import {
  Environment,
  Lightformer,
  Scroll,
  ScrollControls,
  useProgress,
  useScroll,
  useTexture,
} from '@react-three/drei';
import * as THREE from 'three';
import { PROJECTS } from '../data/projects';
import { career } from '../data/characterSheet';
import { AsciiWorld } from './AsciiWorld';
import { GLSL_GLYPH, GLSL_HASH, cellSize, glyphAtlas } from './ascii';
import { type Fx, LAST, SECTION_COUNT, camZAt, landAt, newFx, smooth } from './journey';
import { Scramble } from './Scramble';
import './intro.css';

export type Destination = 'about' | 'projects';

const LEAVE_MS = 1100;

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
  [1.4, 0.3, -6, 1.2],
  [-1.85, 0, -6, 1.2],
  ...PROJECTS.map((): Key => [0, 0.25, -12, 1.25]),
  [0, 0.42, -6, 1.15],
];
const DIE_NARROW: Key[] = [
  [0, 0.75, -7.5, 0.9],
  [0, 1.0, -7.5, 0.82],
  ...PROJECTS.map((): Key => [0, 2.9, -12, 0.85]),
  [0, 0.85, -7, 0.85],
];

function sampleKeys(keys: Key[], t: number): Key {
  const x = t * LAST;
  const i = Math.min(Math.floor(x), LAST - 1);
  const f = THREE.MathUtils.smootherstep(x - i, 0, 1);
  return keys[i].map((v, k) => v + (keys[i + 1][k] - v) * f) as Key;
}

function D20({
  group,
  fx,
  narrow,
  reduced,
}: {
  group: React.MutableRefObject<THREE.Group>;
  fx: Fx;
  narrow: boolean;
  reduced: boolean;
}) {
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
      kick: new THREE.Quaternion(),
      e: new THREE.Euler(),
      axis: new THREE.Vector3(0.35, 1, 0.2).normalize(),
      spin: 0,
      idle: 0,
    }),
    [],
  );
  // The die lives on layer 2: the ASCII pass renders it alone and turns it into glyphs.
  useEffect(() => {
    group.current.traverse((o) => o.layers.set(2));
  }, [group]);

  useFrame((state, dt) => {
    const t = scroll.offset;
    const [x, y, z, s] = sampleKeys(narrow ? DIE_NARROW : DIE_WIDE, t);
    const g = group.current;
    g.position.set(x, y, camZAt(t) + z);
    // Every beat punches the die up a little, then it settles.
    const age = state.clock.elapsedTime - fx.at;
    g.scale.setScalar(s * (1 + 0.16 * Math.min(fx.strength, 2) * Math.exp(-age * 5)));

    const land = landAt(t);
    if (!reduced) tmp.idle += dt * (1 - land);
    tmp.e.set(t * 7.3 + tmp.idle * 0.17, t * 5.1 + tmp.idle * 0.29, t * 2.7);
    tmp.tumble.setFromEuler(tmp.e);
    // ...and gives it an extra turn, one more per section.
    tmp.spin = THREE.MathUtils.damp(tmp.spin, reduced ? 0 : fx.spin, 3, dt);
    tmp.tumble.multiply(tmp.kick.setFromAxisAngle(tmp.axis, tmp.spin)).slerp(landed, land);
    tmp.e.set(-state.pointer.y * 0.22, state.pointer.x * 0.32, 0);
    tmp.tilt.slerp(tmp.aim.setFromEuler(tmp.e), 1 - Math.exp(-dt * 4));
    g.quaternion.copy(tmp.tilt).multiply(tmp.tumble);

    // The 20 starts to glow as it lands.
    twenty.current.color.setScalar(1 + land * 1.6 + Math.exp(-age * 3) * 0.5 * fx.strength * land);
  });

  return (
    <group ref={group}>
      <mesh geometry={geo}>
        <meshStandardMaterial color="#ffb877" emissive="#7a3a10" emissiveIntensity={0.25} roughness={0.35} metalness={0.15} flatShading envMapIntensity={1.2} />
      </mesh>
      <lineSegments geometry={edges} scale={1.002}>
        <lineBasicMaterial color="#ffd9a0" transparent opacity={0.95} toneMapped={false} />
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
    </group>
  );
}

// Three lights only for the die (layer 2): a warm key, a cyan rim from behind, a soft fill.
// Lit facets are what the ASCII pass reads, so contrast between them is what makes the die readable.
function DieLights() {
  const refs = useRef<THREE.DirectionalLight[]>([]);
  useEffect(() => {
    refs.current.forEach((l) => l.layers.set(2));
  }, []);
  const set = (i: number) => (l: THREE.DirectionalLight | null) => {
    if (l) refs.current[i] = l;
  };
  return (
    <>
      <directionalLight ref={set(0)} position={[-3, 4, 5]} intensity={1.5} color="#ffb877" />
      <directionalLight ref={set(1)} position={[4, -1.5, -3]} intensity={1.4} color="#6fdcff" />
      <directionalLight ref={set(2)} position={[2, 1, 4]} intensity={0.25} color="#fff1dc" />
    </>
  );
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
    uniform sampler2D uAtlas;
    uniform float uHover;
    uniform float uFade;
    uniform float uResolve;
    uniform vec3 uTint;
    uniform vec2 uSize;
    varying vec2 vUv;
    ${GLSL_HASH}
    ${GLSL_GLYPH}
    float sdRound(vec2 p, vec2 b, float r) {
      vec2 q = abs(p) - b + r;
      return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
    }
    void main() {
      vec2 p = (vUv - 0.5) * uSize;
      float d = sdRound(p, uSize * 0.5 - 0.04, 0.1);
      float inside = smoothstep(0.006, -0.006, d);
      float rim = smoothstep(0.04, 0.0, abs(d));
      // Until the card arrives, the screenshot is ASCII: brighter areas get denser glyphs.
      vec2 grid = vec2(64.0, 64.0 * uSize.y / uSize.x);
      vec2 cell = floor(vUv * grid);
      vec3 src = texture2D(uMap, (cell + 0.5) / grid, 2.0).rgb;
      float lum = dot(src, vec3(0.299, 0.587, 0.114));
      float g = glyph(floor(clamp(lum * 0.95, 0.0, 0.999) * 9.0), fract(vUv * grid));
      vec3 ascii = mix(vec3(0.03, 0.03, 0.045), mix(uTint, src, 0.35) * 0.95, g);

      float shift = 0.002 + 0.01 * uHover;
      vec3 img = vec3(
        texture2D(uMap, vUv + vec2(shift, 0.0)).r,
        texture2D(uMap, vUv).g,
        texture2D(uMap, vUv - vec2(shift, 0.0)).b
      );
      img *= 0.93 + 0.07 * sin(vUv.y * 1600.0);
      img *= mix(0.72, 1.0, uHover);
      // cells flip from ASCII to the picture in random order
      vec3 col = mix(ascii, img, step(hash(cell), uResolve * 1.04 - 0.02));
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
          uAtlas: { value: glyphAtlas() },
          uHover: { value: 0 },
          uFade: { value: 0 },
          uResolve: { value: 0 },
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
    // Decode into the picture once the card has arrived, or on hover.
    const arrived = Math.abs(ahead - 5.5) < 1.3 || hovered;
    u.uResolve.value = THREE.MathUtils.damp(u.uResolve.value, arrived ? 1 : 0, 3.5, dt);

    // Fit the card to the screen width on phones.
    const visW = viewport.getCurrentViewport(camera, [0, 0, z]).width;
    const s = narrow ? Math.min(1, (visW * 0.88) / CARD_W) : 1;
    m.scale.setScalar(s);
    // The card slides in from the side (from below on phones) while it decodes, and swings flat as it settles.
    const enter = smooth(5.5, 9, ahead);
    m.position.set(
      narrow ? 0 : side * (1.55 + 3.4 * enter),
      narrow ? 0.55 - 2.6 * enter : 0.05 + Math.sin(state.clock.elapsedTime * 0.7 + index) * 0.06,
      z,
    );
    const h = u.uHover.value;
    m.rotation.set(
      -state.pointer.y * 0.18 * h,
      (narrow ? 0 : -side * (0.22 + 0.7 * enter)) + state.pointer.x * 0.25 * h,
      side * enter * 0.3,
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
    uniform vec2 uRes;
    uniform float uCell;
    uniform float uTime;
    uniform sampler2D uAtlas;
    ${GLSL_HASH}
    ${GLSL_GLYPH}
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
      // Burn cell by cell, like the ASCII ink: the screen chars in from the edges.
      vec2 px = gl_FragCoord.xy;
      vec2 cell = floor(px / uCell);
      vec2 c = ((cell + 0.5) * uCell / uRes - 0.5) * vec2(uRes.x / uRes.y, 1.0);
      float field = length(c) * 0.85 + fbm(c * 3.0) * 0.45 + fbm(c * 16.0) * 0.1;
      float d = field - (1.3 - uP * 1.6) + (hash(cell + floor(uTime * 14.0)) - 0.5) * 0.03; // > 0: burnt
      float burnt = step(0.0, d);
      float edge = smoothstep(0.08, 0.0, abs(d));
      float ember = smoothstep(0.22, 0.0, d) * burnt; // dying glyphs just behind the edge
      float scorch = smoothstep(-0.2, 0.0, d) * (1.0 - burnt);
      float heat = max(edge, max(ember * 0.55, scorch * 0.4));
      float g = glyph(floor(clamp(heat, 0.0, 0.999) * 9.0), fract(px / uCell)) * step(0.05, heat);
      vec3 hot = mix(vec3(1.0, 0.5, 0.18), vec3(1.0, 0.92, 0.78), edge * edge);
      vec3 col = mix(vec3(0.027, 0.031, 0.043), hot, g);
      gl_FragColor = vec4(col, max(max(burnt, edge * g), scorch * 0.75));
    }`,
};

function Rig({
  leaving,
  onLeft,
  narrow,
  reduced,
  fx,
}: {
  leaving: { to: Destination; at: number } | null;
  onLeft: (to: Destination) => void;
  narrow: boolean;
  reduced: boolean;
  fx: Fx;
}) {
  const scroll = useScroll();
  const { camera } = useThree();
  const cam = camera as THREE.PerspectiveCamera;
  const veil = useRef<THREE.Mesh>(null!);
  const parallax = useMemo(() => new THREE.Vector2(), []);
  const done = useRef(false);
  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        ...warpShader,
        uniforms: {
          uP: { value: 0 },
          uRes: { value: new THREE.Vector2() },
          uCell: { value: 7 },
          uTime: { value: 0 },
          uAtlas: { value: glyphAtlas() },
        },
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
    // Scrolling fast stretches the view and rolls it; every beat gives it a short shake.
    const speed = reduced ? 0 : Math.min(1, Math.abs(fx.vel) * 14);
    const age = state.clock.elapsedTime - fx.at;
    const shake = reduced ? 0 : Math.exp(-age * 8) * 0.05 * fx.strength;
    cam.position.set(parallax.x * 0.28 + Math.sin(age * 70) * shake, parallax.y * 0.16 + Math.cos(age * 63) * shake, z);
    cam.lookAt(parallax.x * 0.08, parallax.y * 0.05, z - 10);
    cam.rotateZ(THREE.MathUtils.clamp(-fx.vel * 0.5, -0.05, 0.05));
    const fov = 40 + dive * 30 + speed * 7;
    if (Math.abs(cam.fov - fov) > 0.01) {
      cam.fov = fov;
      cam.updateProjectionMatrix();
    }

    veil.current.visible = p > 0;
    const u = material.uniforms;
    u.uP.value = p;
    u.uRes.value.set(state.size.width * state.viewport.dpr, state.size.height * state.viewport.dpr);
    u.uCell.value = (cellSize(narrow) + 3) * state.viewport.dpr;
    u.uTime.value = state.clock.elapsedTime;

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

function Loader({ onDone }: { onDone: () => void }) {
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
  useEffect(() => {
    if (gone) onDone();
  }, [gone, onDone]);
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

  const [ready, setReady] = useState(false);
  const fx = useMemo(newFx, []);
  const onLoaded = useCallback(() => setReady(true), []);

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
            <World narrow={narrow} reduced={reduced} fx={fx} onOpen={() => go('projects')} />
            <Rig leaving={leaving} onLeft={onEnter} narrow={narrow} reduced={reduced} fx={fx} />
            <Scroll html style={{ width: '100%' }}>
              <Sections onGo={go} ready={ready} />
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
          <HoverButton label="About" onClick={() => go('about')} />
          <span className="intro-pill__line" aria-hidden="true" />
          <HoverButton label="Projects" onClick={() => go('projects')} />
        </nav>
      </header>

      <div className="intro-vignette" aria-hidden="true" />
      <Loader onDone={onLoaded} />
    </div>
  );
}

// The ASCII ink behind everything, the die drawn in glyphs on top of it, the project cards.
function World({ narrow, reduced, fx, onOpen }: { narrow: boolean; reduced: boolean; fx: Fx; onOpen: () => void }) {
  const die = useRef<THREE.Group>(null!);
  return (
    <>
      <AsciiWorld die={die} fx={fx} narrow={narrow} reduced={reduced} />
      <DieLights />
      <D20 group={die} fx={fx} narrow={narrow} reduced={reduced} />
      {PROJECTS.map((p, i) => (
        <ProjectCard key={p.id} index={i} narrow={narrow} onOpen={onOpen} />
      ))}
    </>
  );
}

function HoverButton({ label, onClick, className }: { label: string; onClick: () => void; className?: string }) {
  const [replay, setReplay] = useState(0);
  return (
    <button
      type="button"
      className={className}
      onClick={onClick}
      onPointerEnter={() => setReplay((r) => r + 1)}
      onFocus={() => setReplay((r) => r + 1)}
    >
      <Scramble text={label} replay={replay} duration={380} />
    </button>
  );
}

// Which section the scroll is on: the one nearest the middle of the screen.
function useActiveSection() {
  const scroll = useScroll();
  const [active, setActive] = useState(0);
  useEffect(() => {
    let raf = 0;
    const tick = () => {
      setActive(Math.round(scroll.offset * LAST));
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [scroll]);
  return active;
}

function Sections({ onGo, ready }: { onGo: (to: Destination) => void; ready: boolean }) {
  const active = useActiveSection();
  const on = (k: number) => ready && active === k;
  const cls = (k: number, extra: string) => `intro-section ${extra}${on(k) ? ' is-active' : ''}`;
  const end = LAST;
  return (
    <main className="intro-sections">
      <section className={cls(0, 'intro-section--hero')}>
        <Scramble as="p" className="intro-mono intro-eyebrow" text={career.location} on={on(0)} />
        <h1 className="intro-title">
          <Scramble className="intro-line" text="Artjoms" on={on(0)} duration={900} />
          <Scramble className="intro-line" text="Dvils" on={on(0)} duration={900} />
        </h1>
        <p className="intro-mono intro-hero__side">
          <Scramble className="intro-line" text={career.title} on={on(0)} />
          <Scramble className="intro-line" text={career.background} on={on(0)} duration={1000} />
        </p>
        <p className="intro-mono intro-scroll" aria-hidden="true">
          Scroll to roll
        </p>
      </section>

      <section className={cls(1, 'intro-section--right')}>
        <div className="intro-block">
          <Scramble as="p" className="intro-mono intro-eyebrow" text="Lv 19 · Tinkerer" on={on(1)} />
          <h2 className="intro-h2">
            {career.note.map((line) => (
              <Scramble key={line} className="intro-line" text={line} on={on(1)} />
            ))}
          </h2>
          <button type="button" className="intro-link" onClick={() => onGo('about')}>
            Read the character sheet
          </button>
        </div>
      </section>

      {PROJECTS.map((p, i) => (
        <section key={p.id} className={cls(2 + i, i % 2 === 0 ? 'intro-section--left' : 'intro-section--right')}>
          <div className="intro-block" style={{ '--tint': p.color } as React.CSSProperties}>
            <Scramble
              as="p"
              className="intro-mono intro-eyebrow"
              text={`Quest ${String(i + 1).padStart(2, '0')} / ${String(PROJECTS.length).padStart(2, '0')} · ${p.category}`}
              on={on(2 + i)}
            />
            <Scramble as="h2" className="intro-h2 intro-h2--project" text={p.title} on={on(2 + i)} />
            <ul className="intro-mono intro-list">
              {p.highlights.map((h) => (
                <Scramble as="li" key={h} text={h} on={on(2 + i)} duration={900} />
              ))}
            </ul>
            <button type="button" className="intro-link" onClick={() => onGo('projects')}>
              Load the disc
            </button>
          </div>
        </section>
      ))}

      <section className={cls(end, 'intro-section--end')}>
        <Scramble as="p" className="intro-mono intro-eyebrow" text="Natural 20" on={on(end)} />
        <Scramble as="h2" className="intro-h2 intro-h2--end" text="Pick a door." on={on(end)} />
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
