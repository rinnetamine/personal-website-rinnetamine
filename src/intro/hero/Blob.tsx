import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { MeshDistortMaterial, useScroll } from '@react-three/drei';
import * as THREE from 'three';
import { type HeroProps, place } from './place';

// A drop of liquid chrome. It wobbles and stretches with the scroll speed, gets wilder at each
// beat, three small drops orbit it, and at the end it settles into a calm sphere with the
// drops in a ring around it.
type Distort = THREE.Material & { distort: number };

export function Blob({ group, fx, narrow, reduced, palette }: HeroProps) {
  const scroll = useScroll();
  const body = useRef<THREE.Mesh>(null!);
  const material = useRef<Distort>(null!);
  const drops = useRef<(THREE.Mesh | null)[]>([]);
  const small = useMemo(() => new THREE.MeshStandardMaterial({ color: palette.metal2, metalness: 1, roughness: 0.1, envMapIntensity: 2 }), [palette]);
  const tmp = useMemo(() => ({ idle: 0, stretch: 0 }), []);

  useFrame((state, dt) => {
    const { t, land, age } = place(group.current, state.clock, scroll.offset, fx, narrow, 1.15);
    if (!reduced) tmp.idle += dt;
    const beat = Math.exp(-age * 2.5) * Math.min(fx.strength, 2);
    material.current.distort = (0.38 + 0.18 * Math.sin(t * 18) + 0.35 * beat) * (1 - land * 0.9);
    // Stretches along the scroll direction, squashes across it.
    tmp.stretch = THREE.MathUtils.damp(tmp.stretch, Math.min(Math.abs(fx.vel) * 4, 0.4), 6, dt);
    const sy = 1 + tmp.stretch;
    body.current.scale.set(1 / Math.sqrt(sy), sy, 1 / Math.sqrt(sy));
    body.current.rotation.set(tmp.idle * 0.12 + t * 2, tmp.idle * 0.2 + t * 3, 0);
    drops.current.forEach((d, i) => {
      if (!d) return;
      const a = tmp.idle * (0.5 + i * 0.17) + (i / 3) * Math.PI * 2;
      const r = 1.55 + i * 0.3;
      // free orbits at first, then all three in one flat ring
      const free = 1 - land;
      d.position.set(Math.cos(a) * r, Math.sin(a * 1.3 + i) * 0.9 * free, Math.sin(a) * r * (0.4 + 0.6 * land));
      d.scale.setScalar(0.16 + 0.04 * i + 0.1 * beat);
    });
  });

  return (
    <group ref={group}>
      <mesh ref={body}>
        <icosahedronGeometry args={[1, 24]} />
        <MeshDistortMaterial ref={material as never} color={palette.metal} distort={0.4} speed={reduced ? 0 : 1.6} roughness={0.26} metalness={1} envMapIntensity={1.9} />
      </mesh>
      {[0, 1, 2].map((i) => (
        <mesh key={i} ref={(m) => (drops.current[i] = m)} material={small}>
          <icosahedronGeometry args={[1, 3]} />
        </mesh>
      ))}
    </group>
  );
}
