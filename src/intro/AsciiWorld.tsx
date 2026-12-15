import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { useScroll } from '@react-three/drei';
import * as THREE from 'three';
import { GLSL_GLYPH, GLSL_HASH, GLYPHS, cellSize, glyphAtlas } from './ascii';
import { landAt } from './journey';

// The ASCII ink from the new tab prototype: a small stable-fluids simulation
// (velocity + two inks, amber and cyan) on the GPU, drawn as a grid of glyphs
// picked from how much ink each cell holds. Pointer, die, scroll and two
// wandering wisps push the fluid and drop ink; the ink drifts and fades.
// This component also takes over rendering: ASCII first, then the 3D scene on top.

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
      gl_FragColor = vec4(qi(f.xy + add), 0.0, 1.0);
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

// Written in linear colour, because the glass die refracts this image.
const DRAW = /* glsl */ `
  uniform sampler2D uInk;
  uniform sampler2D uAtlas;
  uniform sampler2D uScene; // the die alone, for the all-ASCII look
  uniform float uSceneMix;
  uniform vec2 uRes;
  uniform float uCell;
  uniform float uTime;
  uniform float uJitter;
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
    // the die drawn as glyphs: brighter facets get denser characters
    vec3 scene = pow(texture2D(uScene, cuv).rgb, vec3(1.0 / 2.2)) * uSceneMix;
    float sl = clamp(max(scene.r, max(scene.g, scene.b)) * 1.5, 0.0, 1.0);
    float isDie = step(0.04, sl) * step(life * step(0.02, d), sl);
    life = mix(life, sl, isDie);
    d = max(d, isDie);
    life = clamp(life + (hash(c + floor(uTime * 10.0)) - 0.5) * 0.13 * uJitter, 0.0, 1.0);
    float idx = min(floor(life * (${GLYPHS}.0 - 0.001)), ${GLYPHS}.0 - 1.0);
    float g = glyph(idx, fract(px / uCell)) * smoothstep(0.02, 0.12, d);

    vec3 amber = vec3(1.0, 0.66, 0.34);
    vec3 cyan = vec3(0.45, 0.85, 1.0);
    vec3 inkColor = mix(amber, cyan, ink.y / max(ink.x + ink.y, 1e-3));
    inkColor = mix(inkColor, mix(amber, vec3(1.0, 0.93, 0.8), sl * sl) * 1.1, isDie);
    // paper: near black, a candle-warm corner top left, a cold one bottom right
    vec2 q = vUv - 0.5;
    q.x *= uRes.x / uRes.y;
    vec3 paper = vec3(0.027, 0.031, 0.043);
    paper += vec3(0.11, 0.055, 0.02) * smoothstep(1.3, 0.0, length(q - vec2(-0.75, 0.5)));
    paper += vec3(0.0, 0.04, 0.055) * smoothstep(1.2, 0.0, length(q - vec2(0.8, -0.55)));
    vec3 col = mix(paper, inkColor, halo * 0.22);
    col = mix(col, inkColor, clamp(g, 0.0, 1.0));
    gl_FragColor = vec4(pow(col, vec3(2.2)), 1.0);
  }`;

const BLIT = /* glsl */ `
  uniform sampler2D uTex;
  varying vec2 vUv;
  void main() { gl_FragColor = vec4(pow(texture2D(uTex, vUv).rgb, vec3(1.0 / 2.2)), 1.0); }`;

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
  target,
  die,
  narrow,
  reduced,
  storm,
  asciiDie,
}: {
  target: THREE.WebGLRenderTarget;
  die: React.RefObject<THREE.Group>;
  narrow: boolean;
  reduced: boolean;
  /** Fill the screen: smoke rising along the bottom and wisps wandering everywhere. */
  storm: boolean;
  /** Draw the die as glyphs too (it is on layer 2 and rendered offscreen). */
  asciiDie: boolean;
}) {
  const scroll = useScroll();
  const gpu = useMemo(() => {
    const mat = (fragmentShader: string, uniforms: Record<string, THREE.IUniform>) =>
      new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader, uniforms, depthTest: false, depthWrite: false });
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
      dieTarget: new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType }),
      splat: mat(SPLAT, {
        uField: { value: null },
        uPoint: { value: Array.from({ length: MAX_SPLATS }, () => new THREE.Vector4()) },
        uAmount: { value: Array.from({ length: MAX_SPLATS }, () => new THREE.Vector4()) },
        uCount: { value: 0 },
        uAspect: { value: 1 },
        uInk: { value: 0 },
        uStream: { value: new THREE.Vector2() },
        uTime: { value: 0 },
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
      draw: mat(DRAW, {
        uInk: { value: null },
        uScene: { value: null },
        uSceneMix: { value: 0 },
        uAtlas: { value: glyphAtlas() },
        uRes: { value: new THREE.Vector2() },
        uCell: { value: 7 },
        uTime: { value: 0 },
        uJitter: { value: 1 },
      }),
      blit: mat(BLIT, { uTex: { value: null } }),
    };
  }, []);

  useEffect(
    () => () => {
      for (const p of [gpu.velocity, gpu.ink, gpu.pressure]) {
        p.read.dispose();
        p.write.dispose();
      }
      gpu.divergence.dispose();
      gpu.dieTarget.dispose();
    },
    [gpu],
  );

  // Per-frame state that is not React state.
  const st = useRef({
    count: 0,
    pointer: null as THREE.Vector2 | null,
    lastDie: null as THREE.Vector2 | null,
    lastQuat: new THREE.Quaternion(),
    lastOffset: 0,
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

    // The die: a soft aura, a wake when it moves, a swirl when it spins.
    const g = die.current;
    if (g) {
      const world = g.getWorldPosition(st.v);
      const dist = camera.position.distanceTo(world);
      const fov = (camera as THREE.PerspectiveCamera).fov;
      const r = g.scale.x / (dist * 2 * Math.tan(THREE.MathUtils.degToRad(fov) / 2)); // screen heights
      world.project(camera);
      const d = new THREE.Vector2((world.x + 1) / 2, (world.y + 1) / 2);
      const onScreen = world.z < 1 && Math.abs(world.x) < 1.3 && Math.abs(world.y) < 1.3;
      if (onScreen && !reduced) {
        add(d.x, d.y, (r * 0.55) ** 2, 0, 0, 0.035 * frames, 0.004 * frames);
        if (st.lastDie) {
          const vx = (d.x - st.lastDie.x) / dt;
          const vy = (d.y - st.lastDie.y) / dt;
          const sp2 = Math.hypot(vx, vy);
          if (sp2 > 0.02 && sp2 < 20) add(d.x, d.y, (r * 0.8) ** 2, vx * 0.6, vy * 0.6, Math.min(0.5, sp2 * 0.25), 0);
        }
        const spin = (2 * Math.acos(Math.min(1, Math.abs(st.lastQuat.dot(g.quaternion))))) / dt;
        if (spin > 0.05) {
          const s = Math.min(spin, 12) * r * 0.35;
          for (let i = 0; i < 6; i++) {
            const a = (i / 6) * Math.PI * 2 + st.time;
            const ox = Math.cos(a) * r * 1.05;
            const oy = Math.sin(a) * r * 1.05;
            add(d.x + ox / aspect, d.y + oy, (r * 0.35) ** 2, -Math.sin(a) * s, Math.cos(a) * s, Math.min(0.25, spin * 0.02), 0.02);
          }
        }
        // Natural 20: when it lands, the ink bursts outwards once.
        const land = landAt(scroll.offset);
        if (land > 0.97 && st.armed) {
          st.armed = false;
          for (let i = 0; i < 20; i++) {
            const a = (i / 20) * Math.PI * 2;
            add(d.x + (Math.cos(a) * r) / aspect, d.y + Math.sin(a) * r, (r * 0.3) ** 2, Math.cos(a) * 2.2, Math.sin(a) * 2.2, 1.2, i % 4 === 0 ? 0.6 : 0);
          }
        }
        if (land < 0.6) st.armed = true;
      }
      st.lastDie = d;
      st.lastQuat.copy(g.quaternion);
    }

    if (storm && !reduced) {
      // Smoke rising all along the bottom edge, mostly candle-amber, console-cyan on the right.
      for (let i = 0; i < 6; i++) {
        const x = (i + 0.5) / 6 + 0.05 * Math.sin(st.time * 0.4 + i * 1.7);
        add(x, 0.02, brush * 4, 0.03 * Math.sin(st.time * 0.6 + i), 0.09 * frames, 0.05 * frames * (i < 4 ? 1 : 0.3), 0.05 * frames * (i < 4 ? 0 : 1));
      }
      // And wisps wandering across the whole screen, pushing along their path.
      for (let i = 0; i < 4; i++) {
        const t = st.time * (0.18 + i * 0.03) + i * 2.1;
        const x = 0.5 + 0.42 * Math.sin(t * 1.3);
        const y = 0.5 + 0.38 * Math.sin(t * 0.9 + i);
        const vx = 0.42 * 1.3 * Math.cos(t * 1.3) * (0.18 + i * 0.03);
        const vy = 0.38 * 0.9 * Math.cos(t * 0.9 + i) * (0.18 + i * 0.03);
        add(x, y, brush * 3, vx * 6 * frames, vy * 6 * frames, 0.045 * frames * (i === 3 ? 0.2 : 1), i === 3 ? 0.045 * frames : 0);
      }
    }

    // Two wisps wander low on the screen, one candle-amber, one console-cyan.
    if (!storm && !reduced) {
      const t = st.time;
      const wisps: [number, number, number, number][] = [
        [0.2 + 0.14 * Math.sin(t * 0.31), 0.18 + 0.12 * Math.sin(t * 0.53 + 1), 1, 0],
        [0.8 + 0.14 * Math.sin(t * 0.27 + 2), 0.22 + 0.12 * Math.sin(t * 0.47), 0, 1],
      ];
      for (const [x, y, a, c] of wisps) {
        const vx = 0.14 * Math.cos(t * 0.3);
        add(x, y, brush * 2.2, vx * frames, 0.08 * frames, 0.06 * frames * a, 0.06 * frames * c);
      }
    }

    // Scrolling streams the ink upwards (the die is falling).
    const offset = scroll.offset;
    const scrollVel = (offset - st.lastOffset) / Math.max(dt, 1e-4);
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
    ad.uKeep.value = (storm ? 0.955 : INK_FADE) ** frames;
    ad.uInk.value = 1;
    run(gpu.advect, gpu.ink.write);
    gpu.ink.swap();

    // ---- draw: ASCII into the target, target to the screen, scene on top ----
    const dr = gpu.draw.uniforms;
    if (asciiDie) {
      // The die alone, offscreen, so the draw pass can turn it into glyphs.
      const w = Math.ceil(size.width / 2);
      const h = Math.ceil(size.height / 2);
      if (gpu.dieTarget.width !== w || gpu.dieTarget.height !== h) gpu.dieTarget.setSize(w, h);
      gl.setRenderTarget(gpu.dieTarget);
      gl.setClearColor(0x000000, 1);
      gl.clear();
      camera.layers.set(2);
      gl.render(state.scene, camera);
      camera.layers.set(0);
    }
    dr.uScene.value = gpu.dieTarget.texture;
    dr.uSceneMix.value = asciiDie ? 1 : 0;
    dr.uInk.value = gpu.ink.read.texture;
    dr.uRes.value.set(target.width, target.height);
    dr.uCell.value = cellSize(narrow) * viewport.dpr;
    dr.uTime.value = st.time;
    dr.uJitter.value = reduced ? 0 : 1;
    run(gpu.draw, target);

    gpu.blit.uniforms.uTex.value = target.texture;
    run(gpu.blit, null);
    gl.autoClear = false;
    gl.clearDepth();
    gl.render(state.scene, camera);
    gl.autoClear = true;
  }, 1);

  return null;
}
