import { useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { PROJECTS } from '../data/projects';
import { type Fx, LAST, PROJECT_STOP, camZAt, smooth, useStage } from './journey';

// A cloud of coloured light around each project card, in that project's colour. It swells as
// the camera approaches, drifts slowly, and thins out once the camera has gone past.
const vertexShader = /* glsl */ `
  attribute vec4 aSeed;
  uniform float uTime;
  uniform float uScale;
  uniform float uFade;
  varying float vA;
  void main() {
    vec3 p = position;
    float t = uTime * (0.08 + aSeed.w * 0.12);
    p.x += sin(t * 3.0 + aSeed.x * 40.0) * 0.35;
    p.y += cos(t * 2.3 + aSeed.y * 40.0) * 0.35;
    p.z += sin(t * 1.7 + aSeed.z * 40.0) * 0.5;
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = clamp((0.05 + aSeed.w * 0.11) * uScale / -mv.z, 1.5, 22.0);
    vA = uFade * (0.35 + 0.5 * aSeed.z);
  }`;

const fragmentShader = /* glsl */ `
  uniform vec3 uColor;
  uniform vec3 uColor2;
  varying float vA;
  void main() {
    float r = length(gl_PointCoord * 2.0 - 1.0);
    float a = smoothstep(1.0, 0.0, r);
    gl_FragColor = vec4(mix(uColor, uColor2, gl_PointCoord.y) * 1.3, a * a * vA);
  }`;

function Cloud({ index, narrow, light, tint2, fx }: { index: number; narrow: boolean; light: boolean; tint2: string; fx: Fx }) {
  const n = narrow ? 500 : 1100;
  const z = camZAt((PROJECT_STOP + index) / LAST) - 5.5;
  const side = index % 2 === 0 ? 1 : -1;
  const { geometry, material } = useMemo(() => {
    const g = new THREE.BufferGeometry();
    const p = new Float32Array(n * 3);
    const seed = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) {
      // a lumpy ball, flattened in depth
      const r = Math.pow(Math.random(), 0.6) * 3.2;
      const a = Math.random() * Math.PI * 2;
      const b = Math.acos(2 * Math.random() - 1);
      p.set([Math.sin(b) * Math.cos(a) * r * 1.15, Math.sin(b) * Math.sin(a) * r * 0.7, Math.cos(b) * r * 0.6], i * 3);
      seed.set([Math.random(), Math.random(), Math.random(), Math.random()], i * 4);
    }
    g.setAttribute('position', new THREE.BufferAttribute(p, 3));
    g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 4));
    const m = new THREE.ShaderMaterial({
      vertexShader,
      fragmentShader,
      uniforms: {
        uTime: { value: 0 },
        uScale: { value: 1 },
        uFade: { value: 0 },
        uColor: { value: new THREE.Color(PROJECTS[index].color) },
        uColor2: { value: new THREE.Color(tint2) },
      },
      transparent: true,
      depthWrite: false,
    });
    return { geometry: g, material: m };
  }, [n, index, tint2]);
  material.blending = light ? THREE.NormalBlending : THREE.AdditiveBlending;

  useStage(fx, (t) => {
    const ahead = camZAt(t) - z;
    material.uniforms.uFade.value = Math.round(t * LAST) === PROJECT_STOP + index ? smooth(26, 12, ahead) * smooth(-2, 4, ahead) : 0;
  });
  useFrame((state) => {
    const u = material.uniforms;
    u.uTime.value = state.clock.elapsedTime;
    const cam = state.camera as THREE.PerspectiveCamera;
    u.uScale.value = (state.size.height * state.viewport.dpr) / (2 * Math.tan(THREE.MathUtils.degToRad(cam.fov) / 2));
  });

  // sits just behind the card, towards the side the card swings in from
  return <points geometry={geometry} material={material} position={[side * 1.2, 0, z - 1.2]} frustumCulled={false} />;
}

export function CardClouds({ narrow, light, tint2, fx }: { narrow: boolean; light: boolean; tint2: string; fx: Fx }) {
  return (
    <>
      {PROJECTS.map((p, i) => (
        <Cloud key={p.id} index={i} narrow={narrow} light={light} tint2={tint2} fx={fx} />
      ))}
    </>
  );
}
