import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import {
  Environment,
  Lightformer,
  PerformanceMonitor,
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
import { Atmosphere } from './Atmosphere';
import { CardClouds } from './CardClouds';
import { Hero } from './hero';
import { GLSL_GLYPH, GLSL_HASH, cellSize, glyphAtlas } from './ascii';
import { type Fx, LAST, SECTION_COUNT, camZAt, newFx, smooth } from './journey';
import { Scramble } from './Scramble';
import { Split, worldOf } from './Split';
import { MOTIONS, PALETTES, type Motion, type Palette, paletteVars, readColor, readMotion } from './variants';
import './intro.css';

export type Destination = 'about' | 'projects';

const LEAVE_MS = 1100;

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
    u.uFade.value = (0.12 + 0.88 * smooth(11, 7, ahead)) * smooth(22, 14, -ahead + 22) * smooth(1.2, 3.6, ahead);
    u.uHover.value = THREE.MathUtils.damp(u.uHover.value, hovered ? 1 : 0, 6, dt);
    // Decode into the picture once the card has arrived, or on hover.
    const arrived = (ahead < 9 && ahead > 3) || hovered;
    u.uResolve.value = THREE.MathUtils.damp(u.uResolve.value, arrived ? 1 : 0, 3.5, dt);

    // Fit the card to the screen width on phones.
    const visW = viewport.getCurrentViewport(camera, [0, 0, z]).width;
    const s = narrow ? Math.min(1, (visW * 0.88) / CARD_W) : 1;
    m.scale.setScalar(s);
    // The card slides in from the side (from below on phones) while it decodes, and swings flat as it settles.
    const enter = smooth(5.5, 17, ahead);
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
    uniform vec3 uPaper;
    uniform vec3 uHot;
    uniform vec3 uHot2;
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
      vec3 hot = mix(uHot, uHot2, edge * edge);
      vec3 col = mix(uPaper, hot, g);
      gl_FragColor = vec4(col, max(max(burnt, edge * g), scorch * 0.75));
    }`,
};

// Camera framing per stop: sideways drift, height, and roll in radians.
const VIEWS: [number, number, number][] = [
  [0, 0, 0],
  [-0.25, 0.2, 0.03],
  [0.25, -0.15, -0.035],
  [-0.25, 0.15, 0.035],
  [0.25, 0.25, -0.03],
  [0, 0, 0],
];

function Rig({
  leaving,
  onLeft,
  narrow,
  reduced,
  fx,
  palette,
  split,
}: {
  leaving: { to: Destination; at: number } | null;
  onLeft: (to: Destination) => void;
  narrow: boolean;
  reduced: boolean;
  fx: Fx;
  palette: Palette;
  split?: Split;
}) {
  const scroll = useScroll();
  const { camera } = useThree();
  const cam = camera as THREE.PerspectiveCamera;
  const veil = useRef<THREE.Mesh>(null!);
  const parallax = useMemo(() => new THREE.Vector2(), []);
  const view = useMemo(() => new THREE.Vector3(), []);
  const want = useMemo(() => new THREE.Vector3(), []);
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
          uPaper: { value: new THREE.Color() },
          uHot: { value: new THREE.Color() },
          uHot2: { value: new THREE.Color() },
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
    // Every stop has its own framing: the camera drifts to a side, up or down, and tilts a little.
    const frameAt = (tc: number, out: THREE.Vector3) => {
      const x = tc * LAST;
      const i = Math.min(Math.floor(x), LAST - 1);
      const f = THREE.MathUtils.smootherstep(x - i, 0, 1);
      const [ax, ay, ar] = VIEWS[i % VIEWS.length];
      const [bx, by, br] = VIEWS[(i + 1) % VIEWS.length];
      return reduced ? out.set(0, 0, 0) : out.set(ax + (bx - ax) * f, ay + (by - ay) * f, ar + (br - ar) * f);
    };
    const aim = (c: THREE.PerspectiveCamera, v: THREE.Vector3, camZ: number, fov: number) => {
      c.position.set(v.x + parallax.x * 0.28 + Math.sin(age * 70) * shake, v.y + parallax.y * 0.16 + Math.cos(age * 63) * shake, camZ);
      c.lookAt(v.x * 0.4 + parallax.x * 0.08, v.y * 0.4 + parallax.y * 0.05, camZ - 10);
      c.rotateZ(THREE.MathUtils.clamp(-fx.vel * 0.5, -0.05, 0.05) + v.z);
      if (Math.abs(c.fov - fov) > 0.01 || c.aspect !== cam.aspect) {
        c.fov = fov;
        c.aspect = cam.aspect;
        c.updateProjectionMatrix();
      }
    };
    const fov = 34 + dive * 36 + speed * 7;

    if (split) {
      // Separate worlds (see Split): inside one, its camera follows the scroll; across the stop
      // where one world ends and the next begins, both are on screen, each camera gliding a little.
      split.parallax.copy(parallax);
      split.shake.set(Math.sin(age * 70) * shake, Math.cos(age * 63) * shake);
      split.roll = THREE.MathUtils.clamp(-fx.vel * 0.5, -0.05, 0.05);
      split.fov = fov;
      split.dive = dive;
      split.aspect = cam.aspect;
      split.velocity = speed;
      const x = t * LAST;
      const i = Math.min(Math.floor(x), LAST - 1);
      const f = x - i;
      const wa = worldOf(i, LAST);
      const wb = worldOf(i + 1, LAST);
      split.a = wa;
      split.b = wb;
      if (wa !== wb) {
        const GLIDE = 0.3;
        split.progress = reduced ? (f < 0.5 ? 0 : 1) : THREE.MathUtils.smoothstep(f, 0.08, 0.92);
        split.side = wa % 2 === 0 ? 1 : -1;
        split.x[wa] = i + GLIDE * f;
        split.x[wb] = i + 1 - GLIDE * (1 - f);
      } else {
        split.progress = 0;
        split.x[wa] = x;
      }
    } else {
      frameAt(t, want);
      view.x = THREE.MathUtils.damp(view.x, want.x, 2.2, dt);
      view.y = THREE.MathUtils.damp(view.y, want.y, 2.2, dt);
      view.z = THREE.MathUtils.damp(view.z, want.z, 2.2, dt);
      aim(cam, view, z, fov);
    }
    veil.current.visible = p > 0;
    const u = material.uniforms;
    u.uP.value = p;
    u.uRes.value.set(state.size.width * state.viewport.dpr, state.size.height * state.viewport.dpr);
    u.uCell.value = (cellSize(narrow) + 3) * state.viewport.dpr;
    u.uTime.value = state.clock.elapsedTime;
    u.uPaper.value.set(palette.bg);
    u.uHot.value.set(palette.accent);
    u.uHot2.value.set(palette.light ? palette.ink : '#fff3dc');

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

const LOAD_NAME = 'ARTJOMS DVILS';
const LOAD_GLYPHS = '.:-=+*#%@';

function Loader({ onDone }: { onDone: () => void }) {
  const { active, progress } = useProgress();
  const [shown, setShown] = useState(0);
  const [tick, setTick] = useState(0);
  const [gone, setGone] = useState(false);
  const ready = !active && progress === 100;
  const target = useRef(0);
  target.current = ready ? 100 : Math.min(progress, 92);
  useEffect(() => {
    const id = window.setInterval(() => {
      setTick((t) => t + 1);
      setShown((v) => v + Math.max(0.6, (target.current - v) * 0.12) * (v < target.current ? 1 : 0));
    }, 60);
    return () => window.clearInterval(id);
  }, []);
  const full = shown >= 99.5;
  useEffect(() => {
    if (!full) return;
    const id = window.setTimeout(() => setGone(true), 900);
    return () => window.clearTimeout(id);
  }, [full]);
  useEffect(() => {
    const id = window.setTimeout(() => setGone(true), 6000);
    return () => window.clearTimeout(id);
  }, []);
  useEffect(() => {
    if (gone) onDone();
  }, [gone, onDone]);
  if (gone) return null;
  const pct = Math.min(100, Math.floor(shown));
  const solved = Math.floor((pct / 100) * LOAD_NAME.length * 1.15);
  const name = [...LOAD_NAME]
    .map((c, i) => (c === ' ' ? ' ' : i < solved ? c : LOAD_GLYPHS[(tick * 3 + i * 7) % LOAD_GLYPHS.length]))
    .join('');
  const field = Array.from({ length: 7 }, (_, r) =>
    Array.from({ length: 46 }, (_, c) => {
      const v = Math.sin(c * 0.45 + tick * 0.18 + r * 1.3) + Math.sin(c * 0.17 - tick * 0.11 + r * 0.7);
      const lvl = Math.max(0, Math.min(LOAD_GLYPHS.length - 1, Math.floor(((v + 2) / 4) * LOAD_GLYPHS.length * (0.35 + pct / 110))));
      return LOAD_GLYPHS[lvl];
    }).join(''),
  );
  return (
    <div className={`intro-loader${full ? ' is-done' : ''}`} aria-hidden="true">
      <i className="intro-loader__half intro-loader__half--t" />
      <i className="intro-loader__half intro-loader__half--b" />
      <div className="intro-loader__body">
        <pre className="intro-loader__field">{field.join('\n')}</pre>
        <span className="intro-loader__name">{name}</span>
        <span className="intro-loader__bar"><b style={{ transform: `scaleX(${pct / 100})` }} /></span>
        <span className="intro-mono intro-loader__pct">{String(pct).padStart(3, '0')}</span>
      </div>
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
  const [color, setColor] = useState(readColor);
  const [motion] = useState(readMotion); // the motion is fixed; ?m= only for development
  // If frames get slow, the scene gets lighter by itself: fewer particles, then a lower pixel ratio.
  const [quality, setQuality] = useState(0);
  const palette = PALETTES[color];
  const motionId = MOTIONS[motion].id;
  const pick = (i: number) => {
    setColor(i);
    const url = new URL(window.location.href);
    url.searchParams.set('c', String(i + 1));
    history.replaceState(null, '', url);
  };
  const fx = useMemo(newFx, []);
  // Studio changes scenes by dividing the screen between two cameras.
  const split = useMemo(() => (motionId === 'studio' ? new Split() : undefined), [motionId]);
  useEffect(() => () => split?.dispose(), [split]);
  const onLoaded = useCallback(() => setReady(true), []);

  const go = (to: Destination) => {
    if (leaving) return;
    if (reduced) onEnter(to);
    else setLeaving({ to, at: performance.now() });
  };

  return (
    <div className={`intro intro--${motionId}${leaving ? ' is-leaving' : ''}`} style={paletteVars(palette)}>
      <Canvas
        camera={{ position: [0, 0, 6], fov: 40, near: 0.1, far: 200 }}
        dpr={[1, quality === 0 ? 1.5 : 1]}
        gl={{ antialias: true, powerPreference: 'high-performance' }}
        className="intro-canvas"
      >
        <Suspense fallback={null}>
          <PerformanceMonitor onDecline={() => setQuality((q) => Math.min(2, q + 1))} />
          {/* Studio softboxes for the polished metal to reflect, in the palette's colours. */}
          <Environment key={palette.name} resolution={256}>
            <Lightformer form="rect" intensity={5} color={palette.env[0]} position={[0, 5, 3]} scale={[12, 2.5, 1]} target={[0, 0, 0]} />
            <Lightformer form="rect" intensity={7} color={palette.env[1]} position={[-5, 1, 3]} scale={[2.5, 9, 1]} target={[0, 0, 0]} />
            <Lightformer form="rect" intensity={6} color={palette.env[2]} position={[5, 0, 2]} scale={[2.5, 9, 1]} target={[0, 0, 0]} />
            <Lightformer form="rect" intensity={2.5} color="#ffffff" position={[0, -4, 3]} scale={[9, 2, 1]} target={[0, 0, 0]} />
            <Lightformer form="rect" intensity={3} color={palette.env[0]} position={[0, 3, -5]} scale={[8, 2, 1]} target={[0, 0, 0]} />
          </Environment>
          <ScrollControls pages={SECTION_COUNT} damping={reduced ? 0 : 0.18} style={{ scrollbarWidth: 'none' }}>
            <World narrow={narrow} reduced={reduced} fx={fx} palette={palette} motion={motionId} quality={quality} split={split} onOpen={() => go('projects')} />
            <Rig leaving={leaving} onLeft={onEnter} narrow={narrow} reduced={reduced} fx={fx} palette={palette} split={split} />
            <Scroll html style={{ width: '100%' }}>
              <Sections onGo={go} ready={ready} studio={motionId === 'studio'} />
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
      {/* Prototype only: compare colours. */}
      <div className="intro-variants">
        <div role="group" aria-label="Colour">
          {PALETTES.map((p, i) => (
            <button key={p.name} type="button" title={p.name} aria-label={p.name} aria-pressed={color === i} onClick={() => pick(i)}>
              <span style={{ background: `linear-gradient(135deg, ${p.a} 50%, ${p.b} 50%)`, borderColor: p.light ? '#1f1b26' : '#ffffff' }} />
            </button>
          ))}
        </div>
        <span className="intro-mono">
          {palette.name}
        </span>
      </div>
      <Loader onDone={onLoaded} />
    </div>
  );
}

// Quiet ASCII ink and glowing particles behind, the hero (one of five), the project cards.
function World({
  narrow,
  reduced,
  fx,
  palette,
  motion,
  quality,
  split,
  onOpen,
}: {
  narrow: boolean;
  reduced: boolean;
  fx: Fx;
  palette: Palette;
  motion: Motion;
  quality: number;
  split?: Split;
  onOpen: () => void;
}) {
  const hero = useRef<THREE.Group>(null!);
  return (
    <>
      <AsciiWorld hero={hero} fx={fx} narrow={narrow} reduced={reduced} palette={palette} grid={motion === 'studio'} split={split} />
      {motion !== 'studio' && <Atmosphere narrow={narrow} reduced={reduced} fx={fx} hero={hero} palette={palette} quality={quality} />}
      <Hero key={motion} motion={motion} group={hero} fx={fx} narrow={narrow} reduced={reduced} palette={palette} split={split} />
      {motion !== 'studio' && <CardClouds narrow={narrow} light={!!palette.light} tint2={palette.b} />}
      {motion !== 'studio' && PROJECTS.map((p, i) => <ProjectCard key={p.id} index={i} narrow={narrow} onOpen={onOpen} />)}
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

// Fixed to the page, outside the scrolling layer: a bracketed counter, ticks, and a line that
// sweeps across the screen each time the scroll crosses into a new section.
function Rail({ active, tear }: { active: number; tear: boolean }) {
  const first = useRef(active);
  const root = document.querySelector('.intro');
  if (!root) return null;
  const num = (n: number) => String(n + 1).padStart(2, '0');
  return createPortal(
    <>
      <div className="intro-rail" aria-hidden="true">
        <span className="intro-mono intro-rail__n">[{num(active)}]</span>
        <span className="intro-rail__ticks">
          {Array.from({ length: LAST + 1 }, (_, k) => (
            <i key={k} className={k === active ? 'is-on' : k < active ? 'is-past' : ''} />
          ))}
        </span>
        <span className="intro-mono intro-rail__n intro-rail__n--dim">{num(LAST)}</span>
      </div>
      {tear && active !== first.current && <div key={active} className="intro-tear" aria-hidden="true" />}
    </>,
    root,
  );
}

function Sections({ onGo, ready, studio }: { onGo: (to: Destination) => void; ready: boolean; studio: boolean }) {
  const active = useActiveSection();
  const on = (k: number) => ready && active === k;
  const cls = (k: number, extra: string) => `intro-section ${extra}${on(k) ? ' is-active' : ''}`;
  const end = LAST;
  if (studio) {
    // No project text at all: the scenes speak, and the name arrives with the big mark.
    return (
      <main className="intro-sections">
        <Rail active={active} tear={false} />
        {Array.from({ length: SECTION_COUNT }, (_, k) => (
          <section key={k} className={cls(k, k === 3 ? 'intro-section--name' : k === end ? 'intro-section--end' : 'intro-section--blank')}>
            {k === 0 && (
              <p className="intro-mono intro-scroll" aria-hidden="true">
                Scroll to roll
              </p>
            )}
            {k === 3 && (
              <h1 className="intro-title intro-title--name">
                <Scramble className="intro-line" text="Artjoms" on={on(3)} duration={800} />
                <Scramble className="intro-line" text="Dvils" on={on(3)} duration={800} />
              </h1>
            )}
            {k === end && (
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
            )}
          </section>
        ))}
      </main>
    );
  }
  return (
    <main className="intro-sections">
      <Rail active={active} tear />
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
        <Scramble as="p" className="intro-mono intro-eyebrow" text="Two ways in" on={on(end)} />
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
