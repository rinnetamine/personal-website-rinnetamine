import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { useScroll } from '@react-three/drei';
import * as THREE from 'three';
import { GLSL_GLYPH, GLSL_HASH, GLYPHS, cellSize, glyphAtlas } from './ascii';
import { PROJECTS } from '../data/projects';
import { type Fx, LAST, SWORD_STOP, landAt, projectAt, stageAt, worldOf } from './journey';
import { type Split } from './Split';
import { type Palette } from './variants';

// The ASCII ink from the new tab prototype, kept quiet: a small stable-fluids simulation
// (velocity + two inks, amber and cyan) on the GPU, drawn as a grid of glyphs picked from how
// much ink each cell holds. Only the pointer, clicks, section beats and scrolling stir it, so
// most of the time the screen is calm. The ink is drawn on a transparent canvas, behind the
// particles and the 3D scene, which this component then renders on top.

const SIM = 180;
const FORCE = 1.6;
const INK_FADE = 0.94; // ink kept per 60 fps frame
const VEL_FADE = 0.85; // velocity kept per 60 fps frame
const PRESSURE_ITERS = 14;
const FAINT = 0.1; // ink level that maps to the faintest glyph
const MAX_SPLATS = 32;
// Velocity units are the prototype's: 1 unit moves ink 110 / SIM of the screen per second.
const UV_PER_SEC = SIM / 110;

const VERT = /* glsl */ `
  varying vec2 vUv;
  void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

// Fields are kept at 8-bit precision on purpose: rounding leaves faint ink and
// weak currents that never quite die, so old ink keeps drifting as it fades.
const QUANT = /* glsl */ `
  float qv(float v) { return (floor(clamp(v * 0.05 + 0.5, 0.0, 1.0) * 255.0 + 0.5) / 255.0 - 0.5) / 0.05; }
  vec2 qv(vec2 v) { return vec2(qv(v.x), qv(v.y)); }
  vec2 qi(vec2 v) { return floor(clamp(v, 0.0, 1.0) * 255.0 + 0.5) / 255.0; }`;

const SPLAT = /* glsl */ `
  ${QUANT}
  uniform sampler2D uField;
  uniform vec4 uPoint[${MAX_SPLATS}]; // x, y, radius, _
  uniform vec4 uAmount[${MAX_SPLATS}]; // velocity x, y, amber ink, cyan ink
  uniform int uCount;
  uniform float uAspect;
  uniform float uInk;
  uniform vec2 uStream; // scrolling: an uneven upward push
  uniform float uTime;
  uniform float uRelax; // home screen: how strongly the ink is pulled back to a drifting grid pattern
  varying vec2 vUv;
  void main() {
    vec4 f = texture2D(uField, vUv);
    vec2 add = vec2(0.0);
    for (int i = 0; i < ${MAX_SPLATS}; i++) {
      if (i >= uCount) break;
      vec2 d = vUv - uPoint[i].xy;
      d.x *= uAspect;
      float w = exp(-dot(d, d) / uPoint[i].z);
      add += (uInk > 0.5 ? uAmount[i].zw : uAmount[i].xy) * w;
    }
    if (uInk > 0.5) {
      // a mesh of symbols drifting like a net on water; the fluid shoves it, then it settles back
      vec2 g = vUv * vec2(uAspect, 1.0);
      float w = sin(g.x * 9.0 + uTime * 0.35 + sin(g.y * 6.0 - uTime * 0.25) * 1.8) + sin(g.y * 11.0 + g.x * 4.0 - uTime * 0.3);
      float pattern = 0.26 + 0.09 * w;
      vec2 base = mix(f.xy, vec2(pattern, 0.0), uRelax);
      gl_FragColor = vec4(qi(base + add), 0.0, 1.0);
    } else {
      float lane = 0.55 + 0.45 * sin(vUv.x * 23.0 + uTime * 0.8) * sin(vUv.x * 7.0 - uTime * 0.5);
      gl_FragColor = vec4(qv(f.xy + add + uStream * lane), 0.0, 1.0);
    }
  }`;

const ADVECT = /* glsl */ `
  ${QUANT}
  uniform sampler2D uVelocity;
  uniform sampler2D uSource;
  uniform float uTexel;
  uniform float uDt;
  uniform float uKeep;
  uniform float uInk;
  varying vec2 vUv;
  void main() {
    vec2 back = vUv - uDt * texture2D(uVelocity, vUv).xy * uTexel * 110.0;
    vec2 v = texture2D(uSource, clamp(back, 0.0, 1.0)).xy * uKeep;
    gl_FragColor = uInk > 0.5 ? vec4(qi(v), 0.0, 1.0) : vec4(qv(v), 0.0, 1.0);
  }`;

const DIVERGENCE = /* glsl */ `
  ${QUANT}
  uniform sampler2D uVelocity;
  uniform float uTexel;
  varying vec2 vUv;
  void main() {
    float l = texture2D(uVelocity, vUv - vec2(uTexel, 0.0)).x, r = texture2D(uVelocity, vUv + vec2(uTexel, 0.0)).x;
    float b = texture2D(uVelocity, vUv - vec2(0.0, uTexel)).y, t = texture2D(uVelocity, vUv + vec2(0.0, uTexel)).y;
    gl_FragColor = vec4(qv(0.5 * (r - l + t - b)), 0.0, 0.0, 1.0);
  }`;

const PRESSURE = /* glsl */ `
  ${QUANT}
  uniform sampler2D uPressure;
  uniform sampler2D uDivergence;
  uniform float uTexel;
  varying vec2 vUv;
  void main() {
    float s = texture2D(uPressure, vUv - vec2(uTexel, 0.0)).x + texture2D(uPressure, vUv + vec2(uTexel, 0.0)).x
            + texture2D(uPressure, vUv - vec2(0.0, uTexel)).x + texture2D(uPressure, vUv + vec2(0.0, uTexel)).x;
    gl_FragColor = vec4(qv((s - texture2D(uDivergence, vUv).x) * 0.25), 0.0, 0.0, 1.0);
  }`;

const PROJECT = /* glsl */ `
  ${QUANT}
  uniform sampler2D uPressure;
  uniform sampler2D uVelocity;
  uniform float uTexel;
  varying vec2 vUv;
  void main() {
    float l = texture2D(uPressure, vUv - vec2(uTexel, 0.0)).x, r = texture2D(uPressure, vUv + vec2(uTexel, 0.0)).x;
    float b = texture2D(uPressure, vUv - vec2(0.0, uTexel)).x, t = texture2D(uPressure, vUv + vec2(0.0, uTexel)).x;
    gl_FragColor = vec4(qv(texture2D(uVelocity, vUv).xy - 0.5 * vec2(r - l, t - b)), 0.0, 1.0);
  }`;

const DRAW = /* glsl */ `
  uniform sampler2D uInk;
  uniform sampler2D uAtlas;
  uniform vec2 uRes;
  uniform float uCell;
  uniform float uTime;
  uniform float uJitter;
  uniform vec3 uInkA;
  uniform vec3 uInkB;
  varying vec2 vUv;
  ${GLSL_HASH}
  ${GLSL_GLYPH}
  vec2 inkAt(vec2 uv) { return clamp(texture2D(uInk, uv).xy, 0.0, 1.0); }
  void main() {
    vec2 px = vUv * uRes;
    vec2 c = floor(px / uCell);
    vec2 cuv = (c + 0.5) * uCell / uRes;
    vec2 nb = vec2(uCell) / uRes;
    vec2 ink = inkAt(cuv);
    float d = min(ink.x + ink.y, 1.0);
    // soft halo from the neighbours
    float halo = d * 0.4 + 0.15 * (
      dot(inkAt(cuv + vec2(nb.x, 0.0)), vec2(1.0)) + dot(inkAt(cuv - vec2(nb.x, 0.0)), vec2(1.0)) +
      dot(inkAt(cuv + vec2(0.0, nb.y)), vec2(1.0)) + dot(inkAt(cuv - vec2(0.0, nb.y)), vec2(1.0)));
    halo = pow(clamp(halo, 0.0, 1.0), 1.35);
    // ink fades geometrically, so map its log to the glyph ramp: every glyph
    // then lasts about equally long as a patch of ink dies away
    float life = clamp(1.0 - log(max(d, 1e-4)) / log(${FAINT.toFixed(2)}), 0.0, 1.0);
    life = clamp(life + (hash(c + floor(uTime * 10.0)) - 0.5) * 0.13 * uJitter, 0.0, 1.0);
    float idx = min(floor(life * (${GLYPHS}.0 - 0.001)), ${GLYPHS}.0 - 1.0);
    float g = glyph(idx, fract(px / uCell)) * smoothstep(0.02, 0.12, d);

    vec3 inkColor = mix(uInkA, uInkB, ink.y / max(ink.x + ink.y, 1e-3));
    float a = clamp(max(g, halo * 0.18), 0.0, 1.0);
    gl_FragColor = vec4(inkColor * a, a); // premultiplied
  }`;

function simTarget() {
  return new THREE.WebGLRenderTarget(SIM, SIM, {
    type: THREE.HalfFloatType,
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
    depthBuffer: false,
  });
}

function pingPong() {
  return {
    read: simTarget(),
    write: simTarget(),
    swap() {
      [this.read, this.write] = [this.write, this.read];
    },
  };
}

export function AsciiWorld({
  hero,
  fx,
  narrow,
  reduced,
  palette,
  grid = false,
  split,
}: {
  grid?: boolean;
  split: Split;
  hero: React.RefObject<THREE.Group>;
  fx: Fx;
  narrow: boolean;
  reduced: boolean;
  palette: Palette;
}) {
  const scroll = useScroll();
  // Each stop's world has a faint tint of its own: the sword's pink, each project's colour,
  // the palette's main tint at the landing; the home stop has none.
  const tint = useMemo(() => Object.assign(new THREE.Color(), { alpha: 0 }), []);
  const tintAt = (t: number, out: THREE.Color & { alpha: number }) => {
    const k = Math.round(t * LAST);
    const c = k === 0 ? null : worldOf(k) === SWORD_STOP ? '#ff9fbf' : k === LAST ? palette.a : (PROJECTS[projectAt(k)]?.color ?? palette.b);
    out.set(c ?? palette.bg);
    out.alpha = c ? (palette.light ? 0.1 : 0.13) : 0;
  };
  const gpu = useMemo(() => {
    const mat = (fragmentShader: string, uniforms: Record<string, THREE.IUniform>) =>
      new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader, uniforms, depthTest: false, depthWrite: false });
    // The ink pass blends over a transparent canvas, in premultiplied alpha.
    const matBlend = (fragmentShader: string, uniforms: Record<string, THREE.IUniform>) => {
      const m = mat(fragmentShader, uniforms);
      m.transparent = true;
      m.premultipliedAlpha = true;
      return m;
    };
    const texel = { value: 1 / SIM };
    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
    quad.frustumCulled = false;
    const scene = new THREE.Scene();
    scene.add(quad);
    return {
      scene,
      quad,
      camera: new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1),
      velocity: pingPong(),
      ink: pingPong(),
      pressure: pingPong(),
      divergence: simTarget(),
      splat: mat(SPLAT, {
        uField: { value: null },
        uPoint: { value: Array.from({ length: MAX_SPLATS }, () => new THREE.Vector4()) },
        uAmount: { value: Array.from({ length: MAX_SPLATS }, () => new THREE.Vector4()) },
        uCount: { value: 0 },
        uAspect: { value: 1 },
        uInk: { value: 0 },
        uStream: { value: new THREE.Vector2() },
        uTime: { value: 0 },
        uRelax: { value: 0 },
      }),
      advect: mat(ADVECT, {
        uVelocity: { value: null },
        uSource: { value: null },
        uTexel: texel,
        uDt: { value: 0 },
        uKeep: { value: 1 },
        uInk: { value: 0 },
      }),
      div: mat(DIVERGENCE, { uVelocity: { value: null }, uTexel: texel }),
      pressureMat: mat(PRESSURE, { uPressure: { value: null }, uDivergence: { value: null }, uTexel: texel }),
      project: mat(PROJECT, { uPressure: { value: null }, uVelocity: { value: null }, uTexel: texel }),
      draw: matBlend(DRAW, {
        uInk: { value: null },
        uAtlas: { value: glyphAtlas() },
        uRes: { value: new THREE.Vector2() },
        uCell: { value: 7 },
        uTime: { value: 0 },
        uJitter: { value: 1 },
        uInkA: { value: new THREE.Color() },
        uInkB: { value: new THREE.Color() },
      }),
    };
  }, []);

  useEffect(
    () => () => {
      for (const p of [gpu.velocity, gpu.ink, gpu.pressure]) {
        p.read.dispose();
        p.write.dispose();
      }
      gpu.divergence.dispose();
    },
    [gpu],
  );

  // Per-frame state that is not React state.
  const st = useRef({
    count: 0,
    pointer: null as THREE.Vector2 | null,
    lastDie: null as THREE.Vector2 | null,
    lastOffset: 0,
    section: -1,
    armed: true,
    clicks: [] as THREE.Vector2[],
    time: 0,
    v: new THREE.Vector3(),
  }).current;

  // A click drops a small burst of ink.
  useEffect(() => {
    const on = (e: PointerEvent) =>
      st.clicks.push(new THREE.Vector2(e.clientX / window.innerWidth, 1 - e.clientY / window.innerHeight));
    window.addEventListener('pointerdown', on);
    return () => window.removeEventListener('pointerdown', on);
  }, [st]);

  useFrame((state, delta) => {
    const { gl, camera, size, viewport } = state;
    const dt = Math.min(delta, 1 / 30);
    const frames = dt * 60;
    const aspect = size.width / size.height;
    // The prototype's brush keeps the same size in px whatever the window height.
    const brush = (1.2e-4 + (narrow ? 1 : 0.25) * 0.0011) * (narrow ? 1 : (800 / size.height) ** 2);
    st.time += reduced ? 0 : dt;

    const sp = gpu.splat.uniforms;
    const point = sp.uPoint.value as THREE.Vector4[];
    const amount = sp.uAmount.value as THREE.Vector4[];
    st.count = 0;
    // uv position, radius (as in exp(-d² / r)), velocity in uv/s, amber and cyan ink
    const add = (x: number, y: number, r: number, vx: number, vy: number, a: number, c: number) => {
      if (st.count >= MAX_SPLATS) return;
      point[st.count].set(x, y, r, 0);
      amount[st.count].set(vx * UV_PER_SEC, vy * UV_PER_SEC, a, c);
      st.count++;
    };

    // Pointer: push and ink like the prototype.
    const p = new THREE.Vector2((state.pointer.x + 1) / 2, (state.pointer.y + 1) / 2);
    if (st.pointer) {
      const dx = p.x - st.pointer.x;
      const dy = p.y - st.pointer.y;
      const speed = Math.hypot(dx, dy);
      if (speed > 1e-5 && speed < 0.25) {
        const push = FORCE * (18 + speed * 120);
        point[st.count].set(p.x, p.y, brush, 0);
        amount[st.count].set(dx * push, dy * push, Math.min(1.4, 0.45 + speed * 8) * FORCE, 0);
        st.count++;
      }
    }
    st.pointer = p;

    // Clicks: a ring of ink thrown outwards.
    for (const c of st.clicks.splice(0)) {
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        add(c.x + (Math.cos(a) * 0.015) / aspect, c.y + Math.sin(a) * 0.015, brush * 1.5, Math.cos(a) * 0.9, Math.sin(a) * 0.9, 0.9, 0.2);
      }
    }

    // The hero: a wake when it moves, a swirl when it spins, a burst at every beat.
    const heroUV = new THREE.Vector2(0.5, 0.5);
    const now = state.clock.elapsedTime;
    const g = hero.current;
    if (g) {
      const world = g.getWorldPosition(st.v);
      const dist = camera.position.distanceTo(world);
      const fov = (camera as THREE.PerspectiveCamera).fov;
      const r = g.scale.x / (dist * 2 * Math.tan(THREE.MathUtils.degToRad(fov) / 2)); // screen heights
      world.project(camera);
      const d = heroUV.set((world.x + 1) / 2, (world.y + 1) / 2);
      const onScreen = g.children.length > 0 && world.z < 1 && Math.abs(world.x) < 1.3 && Math.abs(world.y) < 1.3;

      // A beat at every new section: ink bursts out of the hero, and the hero gets a kick.
      const section = Math.round(scroll.offset * LAST);
      if (!reduced && st.section >= 0 && section !== st.section) {
        fx.at = now;
        fx.strength = 1;
        fx.spin += section > st.section ? 1.1 : -1.1;
        if (onScreen) {
          for (let i = 0; i < 12; i++) {
            const a = (i / 12) * Math.PI * 2;
            add(d.x + (Math.cos(a) * r * 1.6) / aspect, d.y + Math.sin(a) * r * 1.6, (r * 0.25) ** 2, Math.cos(a) * 1.4, Math.sin(a) * 1.4, 0.5, i % 3 === 0 ? 0.4 : 0);
          }
        }
      }
      st.section = section;

      if (onScreen && !reduced) {
        if (st.lastDie) {
          const vx = (d.x - st.lastDie.x) / dt;
          const vy = (d.y - st.lastDie.y) / dt;
          const sp2 = Math.hypot(vx, vy);
          if (sp2 > 0.02 && sp2 < 20) add(d.x, d.y, (r * 0.8) ** 2, vx * 0.6, vy * 0.6, Math.min(0.4, sp2 * 0.2), 0);
        }
        // Natural 20: when the rings close, the ink bursts outwards once.
        const land = landAt(scroll.offset);
        if (land > 0.97 && st.armed) {
          st.armed = false;
          fx.at = now;
          fx.strength = 2.4;
          for (let i = 0; i < 20; i++) {
            const a = (i / 20) * Math.PI * 2;
            add(d.x + (Math.cos(a) * r * 1.5) / aspect, d.y + Math.sin(a) * r * 1.5, (r * 0.3) ** 2, Math.cos(a) * 2.2, Math.sin(a) * 2.2, 1.2, i % 4 === 0 ? 0.6 : 0);
          }
        }
        if (land < 0.6) st.armed = true;
      }
      st.lastDie = d.clone();
    }

    // Scrolling streams the ink upwards (the die is falling).
    const offset = scroll.offset;
    const scrollVel = (offset - st.lastOffset) / Math.max(dt, 1e-4);
    // Real frame time here: a slow frame must not look like a fast scroll.
    fx.vel = THREE.MathUtils.damp(fx.vel, reduced ? 0 : (offset - st.lastOffset) / Math.max(delta, 1e-3), 6, delta);
    st.lastOffset = offset;
    sp.uStream.value.set(0, reduced ? 0 : THREE.MathUtils.clamp(scrollVel * 9, -4, 4) * UV_PER_SEC * frames);

    // ---- simulate ----
    const run = (material: THREE.ShaderMaterial, out: THREE.WebGLRenderTarget | null) => {
      gpu.quad.material = material;
      gl.setRenderTarget(out);
      gl.render(gpu.scene, gpu.camera);
    };
    sp.uCount.value = st.count;
    sp.uAspect.value = aspect;
    sp.uTime.value = st.time;
    // the mesh of symbols is held on the home screen only and lets go as the scroll starts
    sp.uRelax.value = grid && !reduced ? Math.min(1, 0.02 * frames) * (1 - THREE.MathUtils.smoothstep(scroll.offset, 0.04, 0.14)) : 0;

    sp.uField.value = gpu.velocity.read.texture;
    sp.uInk.value = 0;
    run(gpu.splat, gpu.velocity.write);
    gpu.velocity.swap();
    sp.uField.value = gpu.ink.read.texture;
    sp.uInk.value = 1;
    run(gpu.splat, gpu.ink.write);
    gpu.ink.swap();

    const ad = gpu.advect.uniforms;
    ad.uDt.value = dt;
    ad.uVelocity.value = gpu.velocity.read.texture;
    ad.uSource.value = gpu.velocity.read.texture;
    ad.uKeep.value = VEL_FADE ** frames;
    ad.uInk.value = 0;
    run(gpu.advect, gpu.velocity.write);
    gpu.velocity.swap();

    gpu.div.uniforms.uVelocity.value = gpu.velocity.read.texture;
    run(gpu.div, gpu.divergence);
    gl.setClearColor(0x000000, 1);
    for (const t of [gpu.pressure.read, gpu.pressure.write]) {
      gl.setRenderTarget(t);
      gl.clear(true, false, false);
    }
    const pr = gpu.pressureMat.uniforms;
    pr.uDivergence.value = gpu.divergence.texture;
    for (let i = 0; i < PRESSURE_ITERS; i++) {
      pr.uPressure.value = gpu.pressure.read.texture;
      run(gpu.pressureMat, gpu.pressure.write);
      gpu.pressure.swap();
    }
    gpu.project.uniforms.uPressure.value = gpu.pressure.read.texture;
    gpu.project.uniforms.uVelocity.value = gpu.velocity.read.texture;
    run(gpu.project, gpu.velocity.write);
    gpu.velocity.swap();

    ad.uVelocity.value = gpu.velocity.read.texture;
    ad.uSource.value = gpu.ink.read.texture;
    // on the home screen the ink lingers (the pull back to the mesh settles it) instead of fading fast
    ad.uKeep.value = THREE.MathUtils.lerp(INK_FADE, 0.995, sp.uRelax.value > 0 ? 1 : 0) ** frames;
    ad.uInk.value = 1;
    run(gpu.advect, gpu.ink.write);
    gpu.ink.swap();

    // ---- draw: the ink on a cleared, transparent canvas, then the 3D scene on top ----
    const dr = gpu.draw.uniforms;
    dr.uInk.value = gpu.ink.read.texture;
    dr.uRes.value.set(size.width * viewport.dpr, size.height * viewport.dpr);
    dr.uCell.value = cellSize(narrow) * viewport.dpr;
    dr.uTime.value = st.time;
    dr.uJitter.value = reduced ? 0 : 1;
    dr.uInkA.value.set(palette.asciiA);
    dr.uInkB.value.set(palette.asciiB);
    gl.setClearColor(0x000000, 0);
    // One stop's world, or (between two stops) both, each drawn as it looks from its own camera
    // into an off-screen picture, then joined along the glass cut or through the portal.
    const drawStop = (t: number, cam: THREE.Camera, target: THREE.WebGLRenderTarget | null) => {
      stageAt(fx, t);
      tintAt(t, tint);
      gl.setRenderTarget(target);
      gl.setClearColor(tint, tint.alpha);
      gl.clear();
      run(gpu.draw, target);
      gl.autoClear = false;
      gl.clearDepth();
      gl.render(state.scene, cam);
      gl.autoClear = true;
    };
    if (split.active) {
      drawStop(split.tA, split.camA, split.target(gl, 'a'));
      if (split.portal) {
        // where the tip of the blade is, as the outgoing camera sees it
        st.v.copy(fx.tip).project(split.camA);
        split.portal.set((st.v.x + 1) / 2, (st.v.y + 1) / 2);
      }
      drawStop(split.tB, camera, split.target(gl, 'b'));
      gl.setClearColor(0x000000, 0);
      split.draw(gl, aspect, st.time, palette.accent);
    } else {
      drawStop(fx.camT, camera, null);
    }
    gl.setClearColor(0x000000, 0);
  }, 1);

  return null;
}
