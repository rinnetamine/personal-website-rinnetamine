import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { useScroll } from '@react-three/drei';
import * as THREE from 'three';
import { PROJECTS } from '../../data/projects';
import { LAST } from '../journey';
import { type HeroProps, place } from './place';

// A shape drawn in light that turns into a different one at every stop of the scroll:
// d20, octahedron, then cube, tetrahedron, dodecahedron and a knot for the projects, and back
// to the d20 for the landing. Each line leaves a little late and flies out and back in, so
// the change rolls across the wire. A smaller copy turns against it; sparks orbit both.
const SEG = 150;
const R = 1.25;

function edgesOf(g: THREE.BufferGeometry) {
  const a = new THREE.EdgesGeometry(g).getAttribute('position');
  const e: THREE.Vector3[][] = [];
  for (let i = 0; i < a.count; i += 2) e.push([new THREE.Vector3().fromBufferAttribute(a, i), new THREE.Vector3().fromBufferAttribute(a, i + 1)]);
  return e;
}
function knotEdges() {
  const pts = new THREE.TorusKnotGeometry(0.85, 0.32, 150, 3, 2, 3).getAttribute('position');
  const e: THREE.Vector3[][] = [];
  const ring = 3; // vertices per tube step
  for (let i = 0; i + ring < pts.count - ring; i += ring) {
    e.push([new THREE.Vector3().fromBufferAttribute(pts, i), new THREE.Vector3().fromBufferAttribute(pts, i + ring)]);
  }
  return e;
}
// Spread exactly SEG segments over a shape's edges, cutting long edges into pieces.
function toSegments(edges: THREE.Vector3[][]) {
  const out = new Float32Array(SEG * 6);
  const len = edges.map(([a, b]) => a.distanceTo(b));
  const total = len.reduce((x, y) => x + y, 0);
  let k = 0;
  edges.forEach(([a, b], i) => {
    const last = i === edges.length - 1;
    const m = last ? SEG - k : Math.max(1, Math.round((len[i] / total) * SEG));
    for (let j = 0; j < m && k < SEG; j++, k++) {
      const p = a.clone().lerp(b, j / m);
      const q = a.clone().lerp(b, (j + 1) / m);
      out.set([p.x, p.y, p.z, q.x, q.y, q.z], k * 6);
    }
  });
  while (k < SEG) { out.copyWithin(k * 6, 0, 6); k++; }
  return out;
}
const SHAPES = () => [
  new THREE.IcosahedronGeometry(R, 0),
  new THREE.OctahedronGeometry(R * 1.1, 0),
  new THREE.BoxGeometry(R * 1.35, R * 1.35, R * 1.35),
  new THREE.TetrahedronGeometry(R * 1.15, 0),
  new THREE.DodecahedronGeometry(R, 0),
].map((g) => toSegments(edgesOf(g))).concat([toSegments(knotEdges())]);
// shape for each scroll section: d20, octa, then the projects cycle, then the d20 again
const ORDER = [0, 1, ...PROJECTS.map((_, i) => 2 + (i % 4)), 0];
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
  const { shapes, geo, delay, jitter, sparkGeo } = useMemo(() => {
    const shapes = SHAPES();
    const geo = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(SEG * 6), 3));
    const delay = Float32Array.from({ length: SEG }, () => Math.random());
    const jitter = Float32Array.from({ length: SEG * 3 }, () => (Math.random() - 0.5) * 2);
    const n = 90;
    const p = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const r = 1.9 + Math.random() * 1.3;
      const a = Math.random() * Math.PI * 2;
      p.set([Math.cos(a) * r, (Math.random() - 0.5) * 1.6, Math.sin(a) * r], i * 3);
    }
    const sparkGeo = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(p, 3));
    return { shapes, geo, delay, jitter, sparkGeo };
  }, []);
  const lineA = useMemo(() => new THREE.LineBasicMaterial({ color: palette.a, transparent: true, opacity: 0.9, blending, depthWrite: false }), [palette, blending]);
  const lineB = useMemo(() => new THREE.LineBasicMaterial({ color: palette.b, transparent: true, opacity: 0.85, blending, depthWrite: false }), [palette, blending]);
  const dotA = useMemo(() => new THREE.PointsMaterial({ color: palette.a, size: 0.14, map: glowTexture(), transparent: true, blending, depthWrite: false }), [palette, blending]);
  const dotSpark = useMemo(() => new THREE.PointsMaterial({ color: palette.b, size: 0.09, map: glowTexture(), transparent: true, blending, depthWrite: false }), [palette, blending]);
  const tmp = useMemo(() => ({ idle: 0, spin: 0 }), []);

  useFrame((state, dt) => {
    const { t, land, age } = place(group.current, state.clock, scroll.offset, fx, narrow, 1.1);
    if (!reduced) tmp.idle += dt;
    tmp.spin = THREE.MathUtils.damp(tmp.spin, reduced ? 0 : fx.spin, 3, dt);
    const x = t * LAST;
    const i = Math.min(Math.floor(x), LAST - 1);
    const f = x - i;
    const A = shapes[ORDER[i]];
    const B = shapes[ORDER[i + 1]];
    const same = ORDER[i] === ORDER[i + 1];
    const pos = geo.getAttribute('position') as THREE.BufferAttribute;
    const arr = pos.array as Float32Array;
    for (let s = 0; s < SEG; s++) {
      const m = same ? 0 : THREE.MathUtils.smootherstep(f * 1.8 - delay[s] * 0.8, 0, 1);
      const fly = Math.sin(m * Math.PI) * 1.4;
      for (let v = 0; v < 6; v++) {
        const k = s * 6 + v;
        arr[k] = A[k] + (B[k] - A[k]) * m + jitter[s * 3 + (v % 3)] * fly;
      }
    }
    pos.needsUpdate = true;
    const flare = Math.exp(-age * 3) * Math.min(fx.strength, 2);
    lineA.opacity = 0.75 + 0.25 * flare;
    dotA.size = (0.14 + 0.16 * flare + 0.06 * land) * (narrow ? 0.8 : 1);
    outer.current.rotation.set(0.5 + t * 4 + tmp.idle * 0.08 + tmp.spin * 0.4, t * 6 + tmp.idle * 0.12 - state.pointer.x * 0.3, -state.pointer.y * 0.2);
    inner.current.rotation.set(-t * 6 - tmp.idle * 0.15, -t * 4 - tmp.idle * 0.1 - tmp.spin * 0.6, 0.3);
    inner.current.scale.setScalar(0.5 + 0.12 * flare - 0.08 * land);
    sparks.current.rotation.y = tmp.idle * 0.2 + t * 5;
    sparks.current.rotation.z = Math.sin(tmp.idle * 0.1) * 0.3;
    sparks.current.scale.setScalar(1 - land * 0.25 + flare * 0.3);
  });

  return (
    <group ref={group}>
      <group ref={outer}>
        <lineSegments geometry={geo} material={lineA} frustumCulled={false} />
        <points geometry={geo} material={dotA} frustumCulled={false} />
      </group>
      <group ref={inner}>
        <lineSegments geometry={geo} material={lineB} frustumCulled={false} />
      </group>
      <points ref={sparks} geometry={sparkGeo} material={dotSpark} />
    </group>
  );
}
