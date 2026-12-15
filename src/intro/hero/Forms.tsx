import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { useScroll } from '@react-three/drei';
import * as THREE from 'three';
import { MeshSurfaceSampler } from 'three/examples/jsm/math/MeshSurfaceSampler.js';
import { PROJECTS } from '../../data/projects';
import { LAST } from '../journey';
import { buildMark } from './mark';
import { type HeroProps, place } from './place';

// No solid object at all: thousands of light particles that gather into the AD mark, then
// into a d20, scatter into a halo while the project cards take the stage, and gather again
// into the mark inside its rings at the end. Each particle leaves a little late and swirls
// on the way, so every change of shape rolls across the cloud.

const SHAPE_PER_SECTION = [0, 1, ...PROJECTS.map(() => 3), 2]; // mark, d20, scatter, mark + rings

function sampleOn(geometry: THREE.BufferGeometry, count: number, out: Float32Array, from: number, scale = 1) {
  const sampler = new MeshSurfaceSampler(new THREE.Mesh(geometry)).build();
  const v = new THREE.Vector3();
  for (let i = 0; i < count; i++) {
    sampler.sample(v);
    out.set([v.x * scale, v.y * scale, v.z * scale], (from + i) * 3);
  }
}

function buildShapes(n: number) {
  const { parts, ringA, ringB } = buildMark();
  const shapes = [0, 1, 2, 3].map(() => new Float32Array(n * 3));
  // 0: the mark, ring-heavy parts get fewer particles than the letters
  const markParts = (out: Float32Array, total: number, scale: number) => {
    const share = [0.5, 0.36, 0.14];
    let at = 0;
    parts.forEach((g, i) => {
      const c = i === 2 ? total - at : Math.floor(total * share[i]);
      sampleOn(g, c, out, at, scale);
      at += c;
    });
  };
  markParts(shapes[0], n, 1);
  // 1: a d20, half on its edges, half on its faces
  const ico = new THREE.IcosahedronGeometry(1.25, 0);
  const edges = new THREE.EdgesGeometry(ico).getAttribute('position');
  const faces = Math.floor(n * 0.45);
  sampleOn(ico, faces, shapes[1], 0);
  const e0 = new THREE.Vector3();
  const e1 = new THREE.Vector3();
  for (let i = faces; i < n; i++) {
    const e = Math.floor(Math.random() * (edges.count / 2));
    e0.fromBufferAttribute(edges, e * 2).lerp(e1.fromBufferAttribute(edges, e * 2 + 1), Math.random());
    shapes[1].set([e0.x, e0.y, e0.z], i * 3);
  }
  // 2: the mark, smaller, inside two flat rings
  const inRings = Math.floor(n * 0.45);
  markParts(shapes[2], n - inRings, 0.9);
  const a = Math.floor(inRings * 0.6);
  sampleOn(ringA, a, shapes[2], n - inRings);
  sampleOn(ringB, inRings - a, shapes[2], n - inRings + a);
  // 3: a wide, flat halo
  for (let i = 0; i < n; i++) {
    const phi = Math.random() * Math.PI * 2;
    const r = 2.8 + Math.random() * 3.4;
    shapes[3].set([Math.cos(phi) * r, (Math.random() - 0.5) * 3.2, Math.sin(phi) * r * 0.7 - 1], i * 3);
  }
  return shapes;
}

const vertexShader = /* glsl */ `
  attribute vec3 aS0;
  attribute vec3 aS1;
  attribute vec3 aS2;
  attribute vec3 aS3;
  attribute vec4 aSeed;
  uniform float uTime;
  uniform float uFrom;
  uniform float uTo;
  uniform float uMix;
  uniform float uScale;
  uniform float uAspect;
  uniform vec2 uPointer;
  uniform vec2 uBeat;
  uniform vec3 uTintA;
  uniform vec3 uTintB;
  varying vec3 vColor;
  varying float vAlpha;
  vec3 shape(float i) { return i < 0.5 ? aS0 : i < 1.5 ? aS1 : i < 2.5 ? aS2 : aS3; }
  void main() {
    // each particle leaves a little late, so a change of shape rolls across the cloud
    float m = smoothstep(0.0, 1.0, clamp(uMix * 1.7 - aSeed.x * 0.7, 0.0, 1.0));
    vec3 p = mix(shape(uFrom), shape(uTo), m);
    vec3 rnd = (aSeed.yzw - 0.5) * 2.0;
    p += rnd * sin(m * 3.14159) * 1.8;
    p += rnd * 0.02 * sin(uTime * 1.3 + aSeed.x * 30.0);
    float burst = exp(-uBeat.x * 2.5) * uBeat.y;
    p += normalize(p + 1e-4) * burst * (0.25 + aSeed.w * 0.45);

    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    float dist = -mv.z;
    vec4 clip = projectionMatrix * mv;
    vec2 ndc = clip.xy / clip.w;
    vec2 d = (ndc - uPointer) * vec2(uAspect, 1.0);
    float dl = length(d) + 1e-4;
    clip.xy += d / dl * exp(-dl * dl * 16.0) * 0.07 * vec2(1.0 / uAspect, 1.0) * clip.w;
    gl_Position = clip;
    gl_PointSize = clamp((0.012 + aSeed.w * 0.012) * uScale / dist, 1.5, 14.0);
    vAlpha = (0.65 + 0.25 * sin(uTime * (0.8 + aSeed.y) + aSeed.z * 40.0)) * (1.0 + burst);
    vColor = mix(uTintA, uTintB, step(0.7, aSeed.y));
  }`;

const fragmentShader = /* glsl */ `
  varying vec3 vColor;
  varying float vAlpha;
  void main() {
    float r = length(gl_PointCoord * 2.0 - 1.0);
    float a = smoothstep(1.0, 0.2, r) * vAlpha;
    gl_FragColor = vec4(vColor * 1.4, a);
  }`;

export function Forms({ group, fx, narrow, reduced, palette }: HeroProps) {
  const scroll = useScroll();
  const n = narrow ? 5500 : 10000;
  const points = useRef<THREE.Points>(null!);
  const { geometry, material } = useMemo(() => {
    const shapes = buildShapes(n);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(shapes[0], 3));
    shapes.forEach((s, i) => g.setAttribute(`aS${i}`, new THREE.BufferAttribute(s, 3)));
    const seed = new Float32Array(n * 4);
    for (let i = 0; i < seed.length; i++) seed[i] = Math.random();
    g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 4));
    const m = new THREE.ShaderMaterial({
      vertexShader,
      fragmentShader,
      uniforms: {
        uTime: { value: 0 },
        uFrom: { value: 0 },
        uTo: { value: 0 },
        uMix: { value: 0 },
        uScale: { value: 1 },
        uAspect: { value: 1 },
        uPointer: { value: new THREE.Vector2(9, 9) },
        uBeat: { value: new THREE.Vector2(100, 1) },
        uTintA: { value: new THREE.Color() },
        uTintB: { value: new THREE.Color() },
      },
      transparent: true,
      depthWrite: false,
      blending: THREE.NormalBlending,
    });
    return { geometry: g, material: m };
  }, [n]);
  const tmp = useMemo(() => ({ idle: 0 }), []);

  useFrame((state, dt) => {
    const { t, land, age } = place(group.current, state.clock, scroll.offset, fx, narrow, 1.25);
    if (!reduced) tmp.idle += dt;
    const x = t * LAST;
    const i = Math.min(Math.floor(x), LAST - 1);
    const f = THREE.MathUtils.smootherstep(x - i, 0, 1);
    const u = material.uniforms;
    u.uFrom.value = SHAPE_PER_SECTION[i];
    u.uTo.value = SHAPE_PER_SECTION[i + 1];
    u.uMix.value = f;
    u.uTime.value = reduced ? 0 : state.clock.elapsedTime;
    u.uBeat.value.set(age, fx.strength);
    const cam = state.camera as THREE.PerspectiveCamera;
    u.uScale.value = (state.size.height * state.viewport.dpr) / (2 * Math.tan(THREE.MathUtils.degToRad(cam.fov) / 2));
    u.uAspect.value = state.size.width / state.size.height;
    u.uPointer.value.set(state.pointer.x, state.pointer.y);
    u.uTintA.value.set(palette.a);
    u.uTintB.value.set(palette.b);
    material.blending = palette.light ? THREE.NormalBlending : THREE.AdditiveBlending;
    // The mark sways towards the pointer; the d20 turns all the way round.
    const w = (SHAPE_PER_SECTION[i] === 1 ? 1 - f : 0) + (SHAPE_PER_SECTION[i + 1] === 1 ? f : 0);
    points.current.rotation.set(
      -state.pointer.y * 0.2,
      state.pointer.x * 0.3 + (Math.sin(tmp.idle * 0.3) * 0.35 * (1 - w) + tmp.idle * 0.35 * w) * (1 - land),
      0,
    );
  });

  return (
    <group ref={group}>
      <points ref={points} geometry={geometry} material={material} frustumCulled={false} />
    </group>
  );
}
