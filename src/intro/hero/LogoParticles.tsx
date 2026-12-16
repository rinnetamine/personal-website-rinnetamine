import { useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { MeshSurfaceSampler } from 'three/examples/jsm/math/MeshSurfaceSampler.js';
import { buildMark } from './mark';
import type { Palette } from '../variants';

// The AD mark as ~14k particles that never quite hold still: every particle rides a curl-noise
// flow around its place on the mark, so the logo seems to boil like smoke, and the pointer
// pushes the flow aside. Written from scratch for this site.
const vertexShader = /* glsl */ `
  attribute vec4 aSeed;
  uniform float uTime;
  uniform float uScale;
  uniform float uAspect;
  uniform vec2 uPointer;
  uniform float uLoose;
  varying float vA;
  varying float vMix;
  vec3 pot(vec3 p, float t) {
    return vec3(
      sin(p.y * 1.7 + t) + sin(p.z * 2.3 - t * 0.7) + sin(p.y * 4.1 + p.z * 3.7 + t * 1.3) * 0.5,
      sin(p.z * 1.9 + t * 0.8) + sin(p.x * 2.1 - t) + sin(p.z * 3.9 + p.x * 4.3 - t * 1.1) * 0.5,
      sin(p.x * 1.6 - t * 0.6) + sin(p.y * 2.4 + t * 0.9) + sin(p.x * 4.4 + p.y * 3.3 + t) * 0.5);
  }
  vec3 curl(vec3 p, float t) {
    const float e = 0.05;
    vec3 dx = pot(p + vec3(e, 0.0, 0.0), t) - pot(p - vec3(e, 0.0, 0.0), t);
    vec3 dy = pot(p + vec3(0.0, e, 0.0), t) - pot(p - vec3(0.0, e, 0.0), t);
    vec3 dz = pot(p + vec3(0.0, 0.0, e), t) - pot(p - vec3(0.0, 0.0, e), t);
    return vec3(dy.z - dz.y, dz.x - dx.z, dx.y - dy.x) / (2.0 * e);
  }
  void main() {
    float t = uTime * 0.25;
    // how far this particle strays from its place: a few drift a long way, most stay close
    float stray = (0.06 + 0.9 * pow(aSeed.x, 5.0)) * uLoose;
    vec3 p = position + curl(position * 0.9 + aSeed.yzw, t + aSeed.w * 6.0) * stray * 0.1;
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    vec4 clip = projectionMatrix * mv;
    vec2 ndc = clip.xy / clip.w;
    vec2 d = (ndc - uPointer) * vec2(uAspect, 1.0);
    float dl = length(d) + 1e-4;
    float push = exp(-dl * dl * 9.0);
    clip.xy += d / dl * push * 0.16 * vec2(1.0 / uAspect, 1.0) * clip.w;
    gl_Position = clip;
    gl_PointSize = clamp((0.016 + aSeed.x * 0.02) * uScale / -mv.z * (1.0 + push), 1.2, 9.0);
    vA = 0.55 + 0.45 * aSeed.z;
    vMix = aSeed.y;
  }`;

const fragmentShader = /* glsl */ `
  uniform vec3 uA;
  uniform vec3 uB;
  varying float vA;
  varying float vMix;
  void main() {
    float r = length(gl_PointCoord * 2.0 - 1.0);
    float a = smoothstep(1.0, 0.1, r) * vA;
    gl_FragColor = vec4(mix(uA, uB, vMix) * 1.1, a * 0.7);
  }`;

export function LogoParticles({ palette, narrow, scale = 1 }: { palette: Palette; narrow: boolean; scale?: number }) {
  const n = narrow ? 7000 : 14000;
  const { geometry, material } = useMemo(() => {
    const { parts } = buildMark();
    const pos = new Float32Array(n * 3);
    const seed = new Float32Array(n * 4);
    const share = [0.45, 0.3, 0.25];
    let at = 0;
    const v = new THREE.Vector3();
    parts.forEach((g, i) => {
      const c = i === 2 ? n - at : Math.floor(n * share[i]);
      const sampler = new MeshSurfaceSampler(new THREE.Mesh(g)).build();
      for (let k = 0; k < c; k++) {
        sampler.sample(v);
        pos.set([v.x, v.y, v.z], (at + k) * 3);
      }
      at += c;
    });
    for (let i = 0; i < seed.length; i++) seed[i] = Math.random();
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('aSeed', new THREE.BufferAttribute(seed, 4));
    const mat = new THREE.ShaderMaterial({
      vertexShader,
      fragmentShader,
      uniforms: {
        uTime: { value: 0 },
        uScale: { value: 1 },
        uAspect: { value: 1 },
        uPointer: { value: new THREE.Vector2(9, 9) },
        uLoose: { value: 1 },
        uA: { value: new THREE.Color() },
        uB: { value: new THREE.Color() },
      },
      transparent: true,
      depthWrite: false,
    });
    return { geometry: geo, material: mat };
  }, [n]);

  useFrame((state) => {
    const u = material.uniforms;
    u.uTime.value = state.clock.elapsedTime;
    const cam = state.camera as THREE.PerspectiveCamera;
    u.uScale.value = (state.size.height * state.viewport.dpr) / (2 * Math.tan(THREE.MathUtils.degToRad(cam.fov) / 2));
    u.uAspect.value = state.size.width / state.size.height;
    u.uPointer.value.set(state.pointer.x, state.pointer.y);
    u.uA.value.set(palette.a);
    u.uB.value.set(palette.b);
    material.blending = palette.light ? THREE.NormalBlending : THREE.AdditiveBlending;
  });

  return <points geometry={geometry} material={material} scale={scale} frustumCulled={false} />;
}
