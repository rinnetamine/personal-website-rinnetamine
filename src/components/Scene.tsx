import { memo, Suspense, useEffect, useRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { ContactShadows, Environment, Lightformer, OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import { PSP, type PSPProps } from './PSP';

const DEFAULT_CAM = new THREE.Vector3(0, 0.6, 10);
const DEFAULT_SPH = new THREE.Spherical().setFromVector3(DEFAULT_CAM);

/** Smoothly flies the orbit camera back to its default spot when `token` changes. */
function CameraRig({ token, enabled }: { token: number; enabled: boolean }) {
  const controls = useRef<OrbitControlsImpl>(null);
  const recentering = useRef(false);
  const camera = useThree((s) => s.camera);
  const sph = useRef(new THREE.Spherical());

  useEffect(() => {
    if (token > 0) recentering.current = true;
  }, [token]);

  useFrame((_, dt) => {
    const c = controls.current;
    if (!c || !recentering.current) return;
    sph.current.setFromVector3(camera.position);
    let dTheta = DEFAULT_SPH.theta - sph.current.theta;
    dTheta = Math.atan2(Math.sin(dTheta), Math.cos(dTheta)); // shortest path
    const k = 1 - Math.exp(-5 * dt);
    sph.current.theta += dTheta * k;
    sph.current.phi += (DEFAULT_SPH.phi - sph.current.phi) * k;
    sph.current.radius += (DEFAULT_SPH.radius - sph.current.radius) * k;
    camera.position.setFromSpherical(sph.current);
    c.target.lerp(new THREE.Vector3(0, 0, 0), k);
    c.update();
    if (Math.abs(dTheta) < 0.002 && Math.abs(DEFAULT_SPH.phi - sph.current.phi) < 0.002) recentering.current = false;
  });

  return (
    <OrbitControls
      ref={controls}
      makeDefault
      enabled={enabled}
      enablePan={false}
      enableZoom={false}
      enableDamping
      dampingFactor={0.08}
      rotateSpeed={0.7}
      minPolarAngle={Math.PI / 2 - 0.75}
      maxPolarAngle={Math.PI / 2 + 0.55}
      onStart={() => {
        recentering.current = false;
      }}
    />
  );
}

export interface SceneProps extends PSPProps {
  recenterToken: number;
  active?: boolean;
}

function SceneImpl({ recenterToken, active = true, ...psp }: SceneProps) {
  return (
    <Canvas
      className="stage-canvas"
      frameloop={active ? 'always' : 'never'}
      dpr={[1, 2]}
      camera={{ position: DEFAULT_CAM.toArray(), fov: 32, near: 0.1, far: 100 }}
      gl={{ antialias: true, alpha: true }}
      onPointerMissed={() => psp.onHint(null)}
    >
      <ambientLight intensity={0.35} />
      <directionalLight position={[-4, 6, 6]} intensity={1.6} />
      <pointLight position={[5, 1, -4]} intensity={30} color="#22d3ee" distance={18} />
      <pointLight position={[-6, -2, 3]} intensity={10} color="#3b82f6" distance={16} />

      <Environment resolution={256} frames={1}>
        <Lightformer form="rect" intensity={2.2} position={[0, 5, 2]} scale={[10, 2, 1]} rotation={[Math.PI / 2, 0, 0]} />
        <Lightformer form="rect" intensity={1.2} color="#67e8f9" position={[6, 1, 0]} scale={[2, 6, 1]} rotation={[0, -Math.PI / 2, 0]} />
        <Lightformer form="rect" intensity={0.8} color="#93c5fd" position={[-6, 0, 2]} scale={[2, 5, 1]} rotation={[0, Math.PI / 2, 0]} />
        <Lightformer form="ring" intensity={1.5} position={[0, 0, 8]} scale={3} />
      </Environment>

      <Suspense fallback={null}>
        <PSP {...psp} />
      </Suspense>

      <ContactShadows position={[0, -2.1, 0]} opacity={0.45} scale={14} blur={2.8} far={4} color="#000814" />
      <CameraRig token={recenterToken} enabled={!psp.dragging} />
    </Canvas>
  );
}

export const Scene = memo(SceneImpl);
