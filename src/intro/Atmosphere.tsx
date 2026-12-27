import { useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { PROJECTS } from '../data/projects';
import { type Fx, LAST, projectAt, useStage } from './journey';
import { type Palette } from './variants';

// Small glowing motes the camera flies through, dimmer away from the focus plane. The pointer pushes them aside, and every beat
// (a new section) sends a ring of them outwards from the hero. Their colour follows the
// section: the palette's main tint, drifting towards each project's own colour, with the
// palette's second tint as accent.

const PROJECT_COLORS = PROJECTS.map((p) => new THREE.Color(p.color));

const FOCUS = 8; // distance of the sharpest plane
const Y_RANGE = 12;

const vertexShader = /* glsl */ `
  attribute vec4 aSeed;
  attribute float aSize;
  uniform float uTime;
  uniform float uScale;
  uniform float uAspect;
  uniform vec2 uPointer;
  uniform vec2 uCenter;
  uniform vec2 uBeat;
  uniform vec3 uTintA;
  uniform vec3 uTintB;
  uniform float uGain;
  varying vec3 vColor;
  varying float vAlpha;
  varying float vCoc;
  void main() {
    vec3 p = position;
    p.x += sin(uTime * 0.11 + aSeed.y * 6.283) * 0.9 + sin(uTime * 0.37 + aSeed.x * 12.0) * 0.15;
    p.y = mod(p.y + uTime * (0.05 + aSeed.z * 0.12) + ${(Y_RANGE / 2).toFixed(1)}, ${Y_RANGE.toFixed(1)}) - ${(Y_RANGE / 2).toFixed(1)};
    p.z += sin(uTime * 0.09 + aSeed.x * 6.283) * 0.8;
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    float dist = -mv.z;
    vec4 clip = projectionMatrix * mv;
    vec2 ndc = clip.xy / clip.w;

    // The pointer pushes particles aside.
    vec2 d = (ndc - uPointer) * vec2(uAspect, 1.0);
    float dl = length(d) + 1e-4;
    vec2 off = d / dl * exp(-dl * dl * 14.0) * 0.1;
    // A beat sends a ring outwards from the hero.
    vec2 c = (ndc - uCenter) * vec2(uAspect, 1.0);
    float cl = length(c) + 1e-4;
    float ring = (cl - uBeat.x * 1.5) * 4.0;
    float wave = exp(-ring * ring) * exp(-uBeat.x * 1.6) * uBeat.y;
    off += c / cl * wave * 0.2;
    clip.xy += off * vec2(1.0 / uAspect, 1.0) * clip.w;
    gl_Position = clip;

    float coc = abs(dist - ${FOCUS.toFixed(1)}) / ${FOCUS.toFixed(1)};
    gl_PointSize = clamp(aSize * uScale / dist * 0.8, 1.0, 5.0); // small sharp motes, never discs
    float fade = smoothstep(0.4, 2.5, dist) * smoothstep(46.0, 30.0, dist);
    float edge = smoothstep(-${(Y_RANGE / 2).toFixed(1)}, -${(Y_RANGE / 2 - 1.5).toFixed(1)}, p.y) * smoothstep(${(Y_RANGE / 2).toFixed(1)}, ${(Y_RANGE / 2 - 1.5).toFixed(1)}, p.y);
    float twinkle = 0.75 + 0.25 * sin(uTime * (0.6 + aSeed.x * 1.4) + aSeed.y * 40.0);
    vAlpha = fade * edge * twinkle * (0.35 + 0.65 * aSeed.z) / (1.0 + coc * coc * 3.0) * (1.0 + wave * 2.5);
    vColor = (aSeed.w < 0.62 ? uTintA : uTintB) * uGain;
    vCoc = clamp(coc, 0.0, 1.0);
  }`;

const fragmentShader = /* glsl */ `
  varying vec3 vColor;
  varying float vAlpha;
  varying float vCoc;
  void main() {
    float r = length(gl_PointCoord * 2.0 - 1.0);
    float a = smoothstep(1.0, 0.2, r) * (0.8 - 0.5 * vCoc) * vAlpha;
    gl_FragColor = vec4(vColor, a);
  }`;

export function Atmosphere({
  narrow,
  reduced,
  fx,
  hero,
  palette,
  quality,
}: {
  narrow: boolean;
  reduced: boolean;
  fx: Fx;
  hero: React.RefObject<THREE.Group>;
  palette: Palette;
  quality: number; // 0 full, 1 lighter, 2 lightest
}) {
  const count = Math.round((narrow ? 2000 : 3200) / (1 + quality));
  const { geometry, material } = useMemo(() => {
    const position = new Float32Array(count * 3);
    const seed = new Float32Array(count * 4);
    const size = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      position.set([(Math.random() - 0.5) * 22, (Math.random() - 0.5) * Y_RANGE, -72 + Math.random() * 82], i * 3);
      seed.set([Math.random(), Math.random(), Math.random(), Math.random()], i * 4);
      size[i] = 0.03 + Math.random() ** 3 * 0.1;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(position, 3));
    g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 4));
    g.setAttribute('aSize', new THREE.BufferAttribute(size, 1));
    const m = new THREE.ShaderMaterial({
      vertexShader,
      fragmentShader,
      uniforms: {
        uTime: { value: 0 },
        uScale: { value: 1 },
        uAspect: { value: 1 },
        uPointer: { value: new THREE.Vector2(9, 9) },
        uCenter: { value: new THREE.Vector2() },
        uBeat: { value: new THREE.Vector2(100, 1) },
        uTintA: { value: new THREE.Color() },
        uTintB: { value: new THREE.Color() },
        uGain: { value: 1.5 },
      },
      transparent: true,
      depthWrite: false,
    });
    return { geometry: g, material: m };
  }, [count]);

  const v = useMemo(() => new THREE.Vector3(), []);
  const [tint, base, at2] = useMemo(() => [new THREE.Color(), new THREE.Color(), new THREE.Color()], []);
  useFrame((state) => {
    const u = material.uniforms;
    const cam = state.camera as THREE.PerspectiveCamera;
    material.blending = palette.light ? THREE.NormalBlending : THREE.AdditiveBlending;
    u.uGain.value = palette.light ? 1 : 1.5;
    u.uTintB.value.set(palette.b);
    u.uTime.value = reduced ? 0 : state.clock.elapsedTime;
    u.uScale.value = (state.size.height * state.viewport.dpr) / (2 * Math.tan(THREE.MathUtils.degToRad(cam.fov) / 2));
    u.uAspect.value = state.size.width / state.size.height;
    (u.uPointer.value as THREE.Vector2).set(state.pointer.x, state.pointer.y);
    u.uBeat.value.set(state.clock.elapsedTime - fx.at, fx.strength);
    if (hero.current) {
      hero.current.getWorldPosition(v).project(cam);
      u.uCenter.value.set(v.x, v.y);
    }
  });
  // Colour follows the stop: the palette's tint, drifting towards each project's colour.
  useStage(fx, (t) => {
    const x = t * LAST;
    const i = Math.min(Math.floor(x), LAST - 1);
    const at = (k: number) => (projectAt(k) >= 0 ? tint.copy(PROJECT_COLORS[projectAt(k)]).lerp(base.set(palette.a), 0.55) : tint.set(palette.a));
    material.uniforms.uTintA.value.copy(at(i)).lerp(at2.copy(at(i + 1)), THREE.MathUtils.smootherstep(x - i, 0, 1));
  });

  return <points geometry={geometry} material={material} frustumCulled={false} renderOrder={1} />;
}
