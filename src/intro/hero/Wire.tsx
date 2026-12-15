import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { useScroll } from '@react-three/drei';
import * as THREE from 'three';
import { type HeroProps, place } from './place';

// A d20 drawn in light: two nested wire icosahedra turning against each other, glowing
// corners, and sparks orbiting on their own planes. Every beat makes the lines flare.
const glowTexture = (() => {
  let tex: THREE.CanvasTexture | null = null;
  return () => {
    if (tex) return tex;
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const g = c.getContext('2d')!;
    const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    grd.addColorStop(0, 'rgba(255,255,255,1)');
    grd.addColorStop(0.25, 'rgba(255,255,255,0.55)');
    grd.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grd;
    g.fillRect(0, 0, 64, 64);
    tex = new THREE.CanvasTexture(c);
    return tex;
  };
})();

export function Wire({ group, fx, narrow, reduced, palette }: HeroProps) {
  const scroll = useScroll();
  const outer = useRef<THREE.Group>(null!);
  const inner = useRef<THREE.Group>(null!);
  const sparks = useRef<THREE.Points>(null!);
  const blending = palette.light ? THREE.NormalBlending : THREE.AdditiveBlending;
  const { edgesOuter, edgesInner, corners, sparkGeo } = useMemo(() => {
    const ico = new THREE.IcosahedronGeometry(1.25, 0);
    const edgesOuter = new THREE.EdgesGeometry(ico);
    const edgesInner = new THREE.EdgesGeometry(new THREE.IcosahedronGeometry(0.62, 0));
    const pa = ico.getAttribute('position');
    const unique = new Map<string, number[]>();
    for (let i = 0; i < pa.count; i++) {
      const v = [pa.getX(i), pa.getY(i), pa.getZ(i)];
      unique.set(v.map((x) => x.toFixed(3)).join(), v);
    }
    const corners = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([...unique.values()].flat(), 3));
    const n = 90;
    const p = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const r = 1.7 + Math.random() * 1.3;
      const a = Math.random() * Math.PI * 2;
      const h = (Math.random() - 0.5) * 1.6;
      p.set([Math.cos(a) * r, h, Math.sin(a) * r], i * 3);
    }
    const sparkGeo = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(p, 3));
    return { edgesOuter, edgesInner, corners, sparkGeo };
  }, []);
  const lineA = useMemo(() => new THREE.LineBasicMaterial({ color: palette.a, transparent: true, opacity: 0.9, blending, depthWrite: false }), [palette, blending]);
  const lineB = useMemo(() => new THREE.LineBasicMaterial({ color: palette.b, transparent: true, opacity: 0.85, blending, depthWrite: false }), [palette, blending]);
  const glowA = useMemo(() => new THREE.LineBasicMaterial({ color: palette.a, transparent: true, opacity: 0.25, blending, depthWrite: false }), [palette, blending]);
  const dotA = useMemo(() => new THREE.PointsMaterial({ color: palette.a, size: 0.34, map: glowTexture(), transparent: true, blending, depthWrite: false }), [palette, blending]);
  const dotSpark = useMemo(() => new THREE.PointsMaterial({ color: palette.b, size: 0.09, map: glowTexture(), transparent: true, blending, depthWrite: false }), [palette, blending]);
  const tmp = useMemo(() => ({ idle: 0, spin: 0, e: new THREE.Euler(), q: new THREE.Quaternion() }), []);

  useFrame((state, dt) => {
    const { t, land, age } = place(group.current, state.clock, scroll.offset, fx, narrow, 1.1);
    if (!reduced) tmp.idle += dt;
    tmp.spin = THREE.MathUtils.damp(tmp.spin, reduced ? 0 : fx.spin, 3, dt);
    const flare = Math.exp(-age * 3) * Math.min(fx.strength, 2);
    lineA.opacity = 0.75 + 0.25 * flare;
    dotA.size = (0.34 + 0.3 * flare + 0.25 * land) * (narrow ? 0.8 : 1);
    outer.current.rotation.set(0.5 + t * 4 + tmp.idle * 0.08 + tmp.spin * 0.4, t * 6 + tmp.idle * 0.12 - state.pointer.x * 0.3, -state.pointer.y * 0.2);
    inner.current.rotation.set(-t * 6 - tmp.idle * 0.15, -t * 4 - tmp.idle * 0.1 - tmp.spin * 0.6, 0.3);
    inner.current.scale.setScalar(1 + 0.25 * flare - 0.15 * land);
    sparks.current.rotation.y = tmp.idle * 0.2 + t * 5;
    sparks.current.rotation.z = Math.sin(tmp.idle * 0.1) * 0.3;
    sparks.current.scale.setScalar(1 - land * 0.25 + flare * 0.3);
  });

  return (
    <group ref={group}>
      <group ref={outer}>
        <lineSegments geometry={edgesOuter} material={lineA} />
        <lineSegments geometry={edgesOuter} material={glowA} scale={1.025} />
        <points geometry={corners} material={dotA} />
      </group>
      <group ref={inner}>
        <lineSegments geometry={edgesInner} material={lineB} />
      </group>
      <points ref={sparks} geometry={sparkGeo} material={dotSpark} />
    </group>
  );
}
