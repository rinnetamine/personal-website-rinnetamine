import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { useScroll } from '@react-three/drei';
import * as THREE from 'three';
import { buildMark } from './mark';
import { type HeroProps, place } from './place';

// The AD d20 mark in polished metal, inside two metal rings that tumble with the scroll and
// snap flat and concentric around it at the end.
export function Orbit({ group, fx, narrow, reduced, palette }: HeroProps) {
  const scroll = useScroll();
  const geo = useMemo(buildMark, []);
  const metal = useMemo(
    () => [palette.metal, palette.metal2].map((color) => new THREE.MeshStandardMaterial({ color, metalness: 1, roughness: 0.2, envMapIntensity: 2.4 })),
    [palette],
  );
  const mark = useRef<THREE.Mesh>(null!);
  const ringA = useRef<THREE.Mesh>(null!);
  const ringB = useRef<THREE.Mesh>(null!);
  const tmp = useMemo(
    () => ({
      e: new THREE.Euler(),
      q: new THREE.Quaternion(),
      kick: new THREE.Quaternion(),
      flat: new THREE.Quaternion(),
      axis: new THREE.Vector3(0.3, 1, 0.15).normalize(),
      tilt: new THREE.Quaternion(),
      aim: new THREE.Quaternion(),
      spin: 0,
      idle: 0,
    }),
    [],
  );

  useFrame((state, dt) => {
    const { t, land } = place(group.current, state.clock, scroll.offset, fx, narrow, 0.9);
    if (!reduced) tmp.idle += dt;
    tmp.spin = THREE.MathUtils.damp(tmp.spin, reduced ? 0 : fx.spin, 3, dt);
    tmp.kick.setFromAxisAngle(tmp.axis, tmp.spin);

    // The mark leans towards the pointer and sways; it turns face-on at the end.
    tmp.e.set(-state.pointer.y * 0.25, state.pointer.x * 0.35 + Math.sin(tmp.idle * 0.4) * 0.14 + t * 3.2 * (1 - land), 0);
    tmp.tilt.slerp(tmp.aim.setFromEuler(tmp.e), 1 - Math.exp(-dt * 4));
    mark.current.quaternion.copy(tmp.tilt);

    // The rings tumble with the scroll, then snap flat and concentric around the mark.
    tmp.e.set(0.4 + t * 5.5 + tmp.idle * 0.05, t * 8.5, 0.2);
    tmp.q.setFromEuler(tmp.e).multiply(tmp.kick).slerp(tmp.flat.identity(), land);
    ringA.current.quaternion.copy(tmp.q);
    tmp.e.set(-0.7 + t * 7.5, 1 + t * 6 - tmp.idle * 0.04, 0.7);
    tmp.q.setFromEuler(tmp.e).multiply(tmp.kick).slerp(tmp.flat.identity(), land);
    ringB.current.quaternion.copy(tmp.q);
  });

  return (
    <group ref={group}>
      <mesh ref={mark} geometry={geo.mark} material={metal[0]} />
      <mesh ref={ringA} geometry={geo.ringA} material={metal[1]} />
      <mesh ref={ringB} geometry={geo.ringB} material={metal[1]} />
    </group>
  );
}
