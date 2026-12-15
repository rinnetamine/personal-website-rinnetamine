import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { MeshTransmissionMaterial, useScroll } from '@react-three/drei';
import * as THREE from 'three';
import { type HeroProps, place } from './place';

// A real glass d20 (opposite faces add up to 21) that tumbles with the scroll and lands on a
// natural 20 at the end. The glass refracts the particles, the cards and the dark behind it.

interface Face {
  center: THREE.Vector3;
  normal: THREE.Vector3;
  up: THREE.Vector3;
  n: number;
}

function buildD20() {
  const geo = new THREE.IcosahedronGeometry(1, 0);
  const pos = geo.getAttribute('position');
  const faces: Face[] = [];
  for (let i = 0; i < pos.count; i += 3) {
    const a = new THREE.Vector3().fromBufferAttribute(pos, i);
    const b = new THREE.Vector3().fromBufferAttribute(pos, i + 1);
    const c = new THREE.Vector3().fromBufferAttribute(pos, i + 2);
    const center = a.clone().add(b).add(c).divideScalar(3);
    const normal = center.clone().normalize();
    const up = a.clone().sub(center);
    up.sub(normal.clone().multiplyScalar(up.dot(normal))).normalize();
    faces.push({ center, normal, up, n: 0 });
  }
  // Like a real d20: opposite faces add up to 21.
  let next = 1;
  for (const f of faces) {
    if (f.n) continue;
    const opposite = faces.find((g) => !g.n && g !== f && g.normal.dot(f.normal) < -0.99)!;
    f.n = next;
    opposite.n = 21 - next;
    next++;
  }
  // Rotation that turns the 20 towards the camera, upright.
  const f20 = faces.find((f) => f.n === 20)!;
  const toCamera = new THREE.Quaternion().setFromUnitVectors(f20.normal, new THREE.Vector3(0, 0, 1));
  const up = f20.up.clone().applyQuaternion(toCamera);
  const landed = new THREE.Quaternion()
    .setFromAxisAngle(new THREE.Vector3(0, 0, 1), Math.atan2(up.x, up.y))
    .multiply(toCamera);
  return { geo, faces, landed, edges: new THREE.EdgesGeometry(geo) };
}

function numberTexture(n: number, color: string) {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = color;
  ctx.font = `700 ${n > 9 ? 50 : 56}px Georgia, 'Times New Roman', serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(n), size / 2, size / 2 + 6);
  if (n === 6 || n === 9) ctx.fillRect(size / 2 - 13, size / 2 + 32, 26, 4);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

export function GlassDie({ group, fx, narrow, reduced, palette }: HeroProps) {
  const twenty = useRef<THREE.MeshBasicMaterial>(null!);
  const scroll = useScroll();
  const { geo, faces, landed, edges } = useMemo(buildD20, []);
  const textures = useMemo(() => faces.map((f) => numberTexture(f.n, palette.light ? '#2b2540' : palette.metal)), [faces, palette]);
  const numberMatrices = useMemo(
    () =>
      faces.map((f) => {
        const x = new THREE.Vector3().crossVectors(f.up, f.normal);
        const m = new THREE.Matrix4().makeBasis(x, f.up, f.normal);
        m.setPosition(f.center.clone().addScaledVector(f.normal, 0.004));
        return m;
      }),
    [faces],
  );
  const background = useMemo(() => new THREE.Color(palette.bg), [palette]);
  const tmp = useMemo(
    () => ({
      tumble: new THREE.Quaternion(),
      tilt: new THREE.Quaternion(),
      aim: new THREE.Quaternion(),
      kick: new THREE.Quaternion(),
      e: new THREE.Euler(),
      axis: new THREE.Vector3(0.35, 1, 0.2).normalize(),
      spin: 0,
      idle: 0,
    }),
    [],
  );
  useEffect(() => () => textures.forEach((t) => t.dispose()), [textures]);

  useFrame((state, dt) => {
    const { t, land, age } = place(group.current, state.clock, scroll.offset, fx, narrow, 1.35);
    if (!reduced) tmp.idle += dt * (1 - land);
    tmp.e.set(t * 7.3 + tmp.idle * 0.17, t * 5.1 + tmp.idle * 0.29, t * 2.7);
    tmp.tumble.setFromEuler(tmp.e);
    tmp.spin = THREE.MathUtils.damp(tmp.spin, reduced ? 0 : fx.spin, 3, dt);
    tmp.tumble.multiply(tmp.kick.setFromAxisAngle(tmp.axis, tmp.spin)).slerp(landed, land);
    tmp.e.set(-state.pointer.y * 0.22, state.pointer.x * 0.32, 0);
    tmp.tilt.slerp(tmp.aim.setFromEuler(tmp.e), 1 - Math.exp(-dt * 4));
    group.current.quaternion.copy(tmp.tilt).multiply(tmp.tumble);
    // The 20 starts to glow as it lands.
    twenty.current.color.setScalar(1 + land * 1.6 + Math.exp(-age * 3) * 0.5 * fx.strength * land);
  });

  return (
    <group ref={group}>
      <mesh geometry={geo}>
        <MeshTransmissionMaterial
          background={background}
          resolution={512}
          samples={8}
          thickness={1.1}
          roughness={0.04}
          ior={1.45}
          chromaticAberration={0.12}
          anisotropicBlur={0.02}
          distortion={0.03}
          distortionScale={0.2}
          temporalDistortion={reduced ? 0 : 0.03}
          color={palette.light ? '#ffffff' : '#fff1dc'}
          attenuationColor={palette.metal}
          attenuationDistance={4}
        />
      </mesh>
      <lineSegments geometry={edges} scale={1.002}>
        <lineBasicMaterial color={palette.metal} transparent opacity={0.55} toneMapped={false} />
      </lineSegments>
      {faces.map((f, i) => (
        <mesh key={f.n} matrix={numberMatrices[i]} matrixAutoUpdate={false}>
          <planeGeometry args={[0.36, 0.36]} />
          <meshBasicMaterial ref={f.n === 20 ? twenty : undefined} map={textures[i]} transparent depthWrite={false} toneMapped={false} />
        </mesh>
      ))}
    </group>
  );
}
