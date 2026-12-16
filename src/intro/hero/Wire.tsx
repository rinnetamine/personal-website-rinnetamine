import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { PROJECTS } from '../../data/projects';
import { LAST, SWORD_STOP, useStage, worldOf } from '../journey';
import { type HeroProps, clockAt, place } from './place';

// Every stop of the scroll is its own scene drawn with the same few hundred glowing lines: a
// d20, a ring of octahedra, a knot, a fractal of tetrahedra, a tunnel, a double helix, a cube
// lattice, a globe. Each change has its own logic too: lines leave at random, in a wave from the
// centre, in a sweep from the top, twisting round the axis, or by collapsing into the middle.
const SEG = 280;
const R = 1.25;
type Edge = [THREE.Vector3, THREE.Vector3];

function edgesOf(g: THREE.BufferGeometry, scale = 1, at = new THREE.Vector3(), rot?: THREE.Euler): Edge[] {
  const a = new THREE.EdgesGeometry(g).getAttribute('position');
  const q = new THREE.Quaternion().setFromEuler(rot ?? new THREE.Euler());
  const out: Edge[] = [];
  const v = (i: number) => new THREE.Vector3().fromBufferAttribute(a, i).multiplyScalar(scale).applyQuaternion(q).add(at);
  for (let i = 0; i < a.count; i += 2) out.push([v(i), v(i + 1)]);
  return out;
}
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
function polyline(pts: THREE.Vector3[], close = false): Edge[] {
  const e: Edge[] = [];
  for (let i = 0; i < pts.length - (close ? 0 : 1); i++) e.push([pts[i], pts[(i + 1) % pts.length]]);
  return e;
}

const scenes: (() => Edge[])[] = [
  // 0: the d20, with a smaller one turned inside it
  () => [...edgesOf(new THREE.IcosahedronGeometry(1, 0), R), ...edgesOf(new THREE.IcosahedronGeometry(1, 0), R * 0.45, V(0, 0, 0), new THREE.Euler(0.6, 0.4, 0))],
  // 1: six octahedra on a tilted ring
  () => Array.from({ length: 6 }, (_, i) => {
    const a = (i / 6) * Math.PI * 2;
    return edgesOf(new THREE.OctahedronGeometry(1, 0), 0.5, V(Math.cos(a) * 1.5, Math.sin(a) * 0.55, Math.sin(a) * 1.5 * 0.6), new THREE.Euler(a, a, 0));
  }).flat(),
  // 2: a trefoil knot drawn as a ribbon
  () => {
    const pts = Array.from({ length: 90 }, (_, i) => {
      const t = (i / 90) * Math.PI * 2;
      return V((Math.sin(t) + 2 * Math.sin(2 * t)) * 0.42, (Math.cos(t) - 2 * Math.cos(2 * t)) * 0.42, -Math.sin(3 * t) * 0.55);
    });
    const off = pts.map((p) => p.clone().add(V(0.12, 0.12, 0.12)));
    return [...polyline(pts, true), ...polyline(off, true)];
  },
  // 3: four tetrahedra stacked like a Sierpinski pyramid
  () => {
    const s = 0.62;
    const tips = [V(0, 1, 0), V(-0.9, -0.5, 0.55), V(0.9, -0.5, 0.55), V(0, -0.5, -1)];
    return tips.flatMap((t) => edgesOf(new THREE.TetrahedronGeometry(1, 0), s, t.clone().multiplyScalar(0.85)));
  },
  // 4: a tunnel of squares running away from you
  () => Array.from({ length: 9 }, (_, i) => {
    const z = 1.6 - i * 0.5;
    const h = 1.25 - i * 0.1;
    return polyline([V(-h, -h, z), V(h, -h, z), V(h, h, z), V(-h, h, z)], true);
  }).flat().concat(
    [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]): Edge => [V(x * 1.25, y * 1.25, 1.6), V(x * 0.45, y * 0.45, -2.4)]),
  ),
  // 5: a double helix with rungs
  () => {
    const a: THREE.Vector3[] = [];
    const b: THREE.Vector3[] = [];
    const rungs: Edge[] = [];
    for (let i = 0; i <= 40; i++) {
      const t = (i / 40) * Math.PI * 4;
      const y = (i / 40 - 0.5) * 3.4;
      a.push(V(Math.cos(t) * 0.8, y, Math.sin(t) * 0.8));
      b.push(V(-Math.cos(t) * 0.8, y, -Math.sin(t) * 0.8));
      if (i % 2 === 0) rungs.push([a[i], b[i]]);
    }
    return [...polyline(a), ...polyline(b), ...rungs];
  },
  // 6: a lattice of eight small cubes
  () => {
    const o = 0.72;
    return [-1, 1].flatMap((x) => [-1, 1].flatMap((y) => [-1, 1].flatMap((z) => edgesOf(new THREE.BoxGeometry(1, 1, 1), 1.05, V(x * o, y * o, z * o)))));
  },
  // 7: a globe of latitude and longitude lines
  () => {
    const e: Edge[] = [];
    for (let k = 1; k <= 4; k++) {
      const lat = (k / 5) * Math.PI - Math.PI / 2;
      e.push(...polyline(Array.from({ length: 24 }, (_, i) => V(Math.cos(lat) * Math.cos((i / 24) * Math.PI * 2) * 1.4, Math.sin(lat) * 1.4, Math.cos(lat) * Math.sin((i / 24) * Math.PI * 2) * 1.4)), true));
    }
    for (let k = 0; k < 4; k++) {
      const lon = (k / 4) * Math.PI;
      e.push(...polyline(Array.from({ length: 24 }, (_, i) => {
        const t = (i / 24) * Math.PI * 2;
        return V(Math.cos(t) * Math.cos(lon) * 1.4, Math.sin(t) * 1.4, Math.cos(t) * Math.sin(lon) * 1.4);
      }), true));
    }
    return e;
  },
];
const SCENE_ORDER = [0, 1, 2, 4, 5, 3, 6, 7];
// scene for each scroll section; the landing is the d20 again
const ORDER = Array.from({ length: LAST + 1 }, (_, i) => (i === LAST ? 0 : SCENE_ORDER[i % SCENE_ORDER.length]));
const MODES = 5; // how the lines gather into the shape of stop k
void PROJECTS;

// Spread exactly SEG segments over a scene's edges, cutting long edges into pieces.
function toSegments(edges: Edge[]) {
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
  const outer = useRef<THREE.Group>(null!);
  const inner = useRef<THREE.Group>(null!);
  const sparks = useRef<THREE.Points>(null!);
  const blending = palette.light ? THREE.NormalBlending : THREE.AdditiveBlending;
  const { shapes, geo, delay, jitter, sparkGeo } = useMemo(() => {
    const shapes = scenes.map((f) => toSegments(f()));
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

  const live = useMemo(() => ({ time: 0, px: 0, py: 0 }), []);
  useFrame((state, dt) => {
    if (!reduced) tmp.idle += dt;
    tmp.spin = THREE.MathUtils.damp(tmp.spin, reduced ? 0 : fx.spin, 3, dt);
    live.time = state.clock.elapsedTime;
    live.px = state.pointer.x;
    live.py = state.pointer.y;
  });

  // Each stop has its own shape. Near the edges of a stop (while its world is coming in or
  // going out) the lines are scattered in that stop's own way, and they gather into the shape
  // as the camera settles: at random, in a wave from the centre, in a sweep from the top,
  // twisting round the axis, or out of the middle.
  useStage(fx, (t) => {
    const { land, age } = place(group.current, clockAt(live.time), t, fx, narrow, 1.1);
    const x = t * LAST;
    const k = Math.round(x);
    // the sword takes the die's place at its stop
    group.current.visible = worldOf(k) !== SWORD_STOP;
    const scatter = reduced ? 0 : THREE.MathUtils.smoothstep(Math.abs(x - k), 0.02, 0.32);
    const S = shapes[ORDER[k]];
    const mode = k % MODES;
    const pos = geo.getAttribute('position') as THREE.BufferAttribute;
    const arr = pos.array as Float32Array;
    for (let s = 0; s < SEG; s++) {
      const k0 = s * 6;
      const bx = (S[k0] + S[k0 + 3]) / 2;
      const by = (S[k0 + 1] + S[k0 + 4]) / 2;
      const bz = (S[k0 + 2] + S[k0 + 5]) / 2;
      const d = mode === 1 ? Math.min(1, Math.hypot(bx, by, bz) / 2.4) : mode === 2 ? THREE.MathUtils.clamp(0.5 - by / 3, 0, 1) : delay[s];
      const bell = THREE.MathUtils.smootherstep(scatter * 1.6 - d * 0.6, 0, 1);
      const l = Math.hypot(bx, by, bz) + 1e-4;
      for (let v = 0; v < 6; v += 3) {
        const q = k0 + v;
        let px = S[q];
        let py = S[q + 1];
        let pz = S[q + 2];
        if (mode === 0) { px += jitter[s * 3] * bell * 1.4; py += jitter[s * 3 + 1] * bell * 1.4; pz += jitter[s * 3 + 2] * bell * 1.4; }
        else if (mode === 1) { px += (bx / l) * bell * 2.2; py += (by / l) * bell * 2.2; pz += (bz / l) * bell * 2.2; }
        else if (mode === 2) { py += bell * 2.4; px += jitter[s * 3] * bell * 0.4; }
        else if (mode === 3) {
          const a = bell * 2.6;
          const c = Math.cos(a);
          const sn = Math.sin(a);
          [px, pz] = [px * c - pz * sn, px * sn + pz * c];
        } else { const sc = 1 - bell * 0.92; px *= sc; py *= sc; pz *= sc; }
        arr[q] = px; arr[q + 1] = py; arr[q + 2] = pz;
      }
    }
    pos.needsUpdate = true;
    const flare = Math.exp(-age * 3) * Math.min(fx.strength, 2);
    lineA.opacity = (0.75 + 0.25 * flare) * (1 - scatter * 0.5);
    dotA.size = (0.14 + 0.16 * flare + 0.06 * land) * (narrow ? 0.8 : 1);
    outer.current.rotation.set(0.5 + t * 4 + tmp.idle * 0.08 + tmp.spin * 0.4, t * 6 + tmp.idle * 0.12 - live.px * 0.3, -live.py * 0.2);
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
