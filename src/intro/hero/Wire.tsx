import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { LAST, SWORD_STOP, useStage, worldOf } from '../journey';
import { type HeroProps, clockAt, place } from './place';

// The d20 drawn with a few hundred glowing lines, a smaller one turned inside it. Each stop has
// the same die with its own animation: calm on the first screen, breathing apart like an
// exploded view, scanned by a band that lifts the lines it passes, twisting round its axis, and
// rolling to a stop on its 20 at the landing. Lines gather into the die as its stop comes in.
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

const die = () => [
  ...edgesOf(new THREE.IcosahedronGeometry(1, 0), R),
  ...edgesOf(new THREE.IcosahedronGeometry(1, 0), R * 0.45, V(0, 0, 0), new THREE.Euler(0.6, 0.4, 0)),
];
void polyline;
const MODES = 5; // how the lines gather into the die at stop k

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
  const { shape, geo, delay, jitter, sparkGeo } = useMemo(() => {
    const shape = toSegments(die());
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
    return { shape, geo, delay, jitter, sparkGeo };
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
    const S = shape;
    const style = k === 0 || k === LAST ? 0 : ((k - 1) % 3) + 1;
    const time = reduced ? 0 : live.time;
    const band = Math.sin(time * 0.9) * 1.5; // the scan band's height
    const pulse = 0.5 + 0.5 * Math.sin(time * 1.3);
    const twist = Math.sin(time * 0.8) * 0.9;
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
        // this stop's own animation of the die
        if (style === 1) {
          // breathing apart along each line's direction from the centre
          const e = pulse * 0.45;
          px += (bx / l) * e; py += (by / l) * e; pz += (bz / l) * e;
        } else if (style === 2) {
          // a band runs up and down and lifts the lines it passes
          const w = Math.exp(-((by - band) ** 2) * 6) * 0.4;
          px += (bx / l) * w; py += (by / l) * w; pz += (bz / l) * w;
        } else if (style === 3) {
          // the top and bottom turn against each other
          const a = twist * (py / R);
          const c = Math.cos(a);
          const sn = Math.sin(a);
          [px, pz] = [px * c - pz * sn, px * sn + pz * c];
        }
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
