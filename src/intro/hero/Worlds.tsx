import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { useScroll } from '@react-three/drei';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { PROJECTS } from '../../data/projects';
import { LAST, camZAt, smooth } from '../journey';
import { LogoParticles } from './LogoParticles';
import { buildMark } from './mark';
import { type HeroProps, place } from './place';

// A world with real set-pieces along the camera's path, one per stop, each with its own
// shape and composition: a looping ribbon with the AD mark in a ring; a twisted tower; a pair
// of glass knots; a stack of rings; and at the end a honeycomb sphere with a light inside.
// Each piece swells as the camera comes up to it and shrinks away once it has been passed.

function ribbonGeometry() {
  const pts = Array.from({ length: 160 }, (_, i) => {
    const t = (i / 160) * Math.PI * 2;
    const d = 1 + Math.sin(t) ** 2;
    return new THREE.Vector3((Math.cos(t) / d) * 2.4, (Math.sin(t) * Math.cos(t)) / d * 3.2, Math.sin(t * 2) * 0.5);
  });
  const curve = new THREE.CatmullRomCurve3(pts, true);
  const a = new THREE.TubeGeometry(curve, 320, 0.05, 8, true);
  const off = new THREE.CatmullRomCurve3(pts.map((p) => p.clone().add(new THREE.Vector3(0.09, 0.05, 0.16))), true);
  return mergeGeometries([a, new THREE.TubeGeometry(off, 320, 0.025, 6, true)])!;
}

function towerMesh(material: THREE.Material) {
  const slab = new THREE.BoxGeometry(1, 0.07, 1);
  const m = new THREE.InstancedMesh(slab, material, 44);
  const d = new THREE.Object3D();
  for (let i = 0; i < 44; i++) {
    const k = 0.75 + 0.35 * Math.sin(i * 0.3) + (i > 38 ? (38 - i) * 0.1 : 0);
    d.position.set(0, (i - 22) * 0.1, 0);
    d.rotation.set(0, i * 0.17, 0);
    d.scale.set(k, 1, k);
    d.updateMatrix();
    m.setMatrixAt(i, d.matrix);
  }
  return m;
}

function honeycombGeometry() {
  return new THREE.IcosahedronGeometry(1.5, 2);
}

export function Worlds({ group, fx, narrow, reduced, palette }: HeroProps) {
  const scroll = useScroll();
  const piece = useRef<(THREE.Group | null)[]>([]);
  const marks = useRef<THREE.Group>(null!);
  const idle = useRef(0);
  const { ribbon, mark, glassA, glassB, tower, knot, hexA, hexLines, core } = useMemo(() => {
    const mk = buildMark();
    const metal = new THREE.MeshStandardMaterial({ color: palette.metal, metalness: 1, roughness: 0.18, envMapIntensity: 2.2 });
    const metal2 = new THREE.MeshStandardMaterial({ color: palette.metal2, metalness: 1, roughness: 0.22, envMapIntensity: 2.2 });
    const glassA = new THREE.MeshStandardMaterial({ color: palette.a, metalness: 0.9, roughness: 0.12, envMapIntensity: 2 });
    const glassB = new THREE.MeshStandardMaterial({ color: palette.b, metalness: 0.9, roughness: 0.14, envMapIntensity: 2 });
    const hexGeo = honeycombGeometry();
    return {
      ribbon: { geo: ribbonGeometry(), material: metal },
      mark: { geo: mk, material: metal2 },
      glassA,
      glassB,
      tower: towerMesh(glassA),
      knot: new THREE.TorusKnotGeometry(0.9, 0.28, 160, 20, 2, 3),
      hexA: new THREE.MeshStandardMaterial({ color: palette.b, metalness: 0.6, roughness: 0.3, flatShading: true, transparent: true, opacity: 0.35, envMapIntensity: 1.5 }),
      hexLines: new THREE.LineSegments(new THREE.EdgesGeometry(hexGeo), new THREE.LineBasicMaterial({ color: palette.a, transparent: true, opacity: 0.9 })),
      core: new THREE.MeshBasicMaterial({ color: palette.a }),
    };
  }, [palette]);
  const hexGeo = useMemo(honeycombGeometry, []);
  const towerBig = useMemo(() => towerMesh(glassB), [glassB]);

  // where each piece lives: camera path position of its section, and a spot in the frame
  const stops = useMemo(() => {
    const z = (i: number) => camZAt(i / LAST) - 6.2;
    const proj = PROJECTS.map((_, i) => ({ at: 2 + i, z: z(2 + i) - 5, x: (i % 2 === 0 ? 0.5 : -0.5), y: 0.1, s: 0.7, kind: (['tower', 'knots', 'rings'] as const)[i % 3] }));
    return [
      { at: 0, z: z(0), x: narrow ? 0 : 1.45, y: narrow ? 0.8 : 0.2, s: narrow ? 0.5 : 0.75, kind: 'ribbon' as const },
      { at: 1, z: z(1), x: narrow ? 0 : -2.1, y: narrow ? 1.0 : 0, s: narrow ? 0.45 : 0.8, kind: 'tower' as const },
      ...proj.map((p) => ({ ...p, s: narrow ? p.s * 0.6 : p.s, y: narrow ? 2.6 : p.y })),
      { at: LAST, z: z(LAST), x: 0, y: narrow ? 0.9 : 0.55, s: narrow ? 0.7 : 1, kind: 'lab' as const },
    ];
  }, [narrow]);

  useFrame((state, dt) => {
    place(group.current, state.clock, scroll.offset, fx, narrow, 1);
    if (!reduced) idle.current += dt;
    const t = scroll.offset;
    const camZ = camZAt(t);
    stops.forEach((st, i) => {
      const g = piece.current[i];
      if (!g) return;
      const ahead = camZ - st.z; // positive: the piece is still in front of the camera
      const grow = smooth(26, 10, ahead) * smooth(2, 7, ahead);
      g.visible = grow > 0.002;
      g.position.set(st.x, st.y + Math.sin(idle.current * 0.5 + i) * 0.08, st.z);
      g.scale.setScalar(st.s * grow * (1 + 0.1 * Math.min(fx.strength, 2) * Math.exp(-(state.clock.elapsedTime - fx.at) * 4)));
      // each piece turns on its own axis, faster as the camera comes in
      const turn = st.kind === 'ribbon' ? Math.sin(idle.current * 0.4) * 0.3 - smooth(6.2, 0, ahead) * 2.4 + fx.spin * 0.2 : idle.current * 0.18 + (1 - smooth(26, 0, ahead)) * 2.4 * (i % 2 ? 1 : -1) + fx.spin * 0.2;
      g.rotation.set(Math.sin(i) * 0.3 - state.pointer.y * 0.15, turn + state.pointer.x * 0.25, st.kind === 'rings' ? 0.4 : 0);
    });
    marks.current.rotation.y = Math.sin(idle.current * 0.5) * 0.35;
  });

  const set = (i: number) => (g: THREE.Group | null) => (piece.current[i] = g);
  return (
    <>
      <group ref={group} />
      {stops.map((st, i) => (
        <group key={i} ref={set(i)} visible={false}>
          {st.kind === 'ribbon' && (
            <>
              <mesh geometry={ribbon.geo} material={ribbon.material} />
              <group ref={marks}>
                <LogoParticles palette={palette} narrow={narrow} scale={1.35} />
              </group>
              <mesh geometry={mark.geo.ringA} material={mark.material} scale={1.0} rotation={[0, 0.5, 0]} />
            </>
          )}
          {st.kind === 'tower' && <primitive object={i === 1 ? tower : towerBig} />}
          {st.kind === 'knots' && (
            <>
              <mesh geometry={knot} material={glassA} />
              <mesh geometry={knot} material={glassB} scale={0.6} rotation={[1.2, 0.4, 0]} />
            </>
          )}
          {st.kind === 'rings' &&
            Array.from({ length: 6 }, (_, k) => (
              <mesh key={k} position={[0, (k - 2.5) * 0.45, 0]} rotation={[Math.PI / 2 + k * 0.12, 0, k * 0.5]} material={k % 2 ? glassA : glassB}>
                <torusGeometry args={[1.2 - Math.abs(k - 2.5) * 0.12, 0.06, 10, 64]} />
              </mesh>
            ))}
          {st.kind === 'lab' && (
            <>
              <mesh geometry={hexGeo} material={hexA} />
              <primitive object={hexLines} />
              <mesh material={core}>
                <sphereGeometry args={[0.32, 24, 24]} />
              </mesh>
              <mesh geometry={mark.geo.ringA} material={mark.material} scale={0.9} rotation={[Math.PI / 2, 0, 0]} />
            </>
          )}
        </group>
      ))}
    </>
  );
}
