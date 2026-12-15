import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { useScroll } from '@react-three/drei';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { PROJECTS } from '../data/projects';
import { type Fx, LAST, camZAt, landAt } from './journey';

// The hero: the AD d20 mark from the favicon in polished gold, inside two glass-silver rings
// that tumble with the scroll and snap concentric at the end. All geometry is built here
// from outlines, so there is no model file.

const V = (x: number, y: number) => new THREE.Vector2(x, y);
const polygon = (r: number, sides: number, start: number) =>
  Array.from({ length: sides }, (_, i) => {
    const a = start + (i / sides) * Math.PI * 2;
    return V(Math.cos(a) * r, Math.sin(a) * r);
  });

// Extrude a flat shape a little, with a soft bevel, centred on z = 0.
function extrude(shape: THREE.Shape, depth: number) {
  const bevel = Math.min(0.02, depth * 0.28);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel * 0.8,
    bevelSegments: 3,
    curveSegments: 64,
  });
  geo.translate(0, 0, -depth / 2);
  return geo;
}

function outline(outer: THREE.Vector2[], inner: THREE.Vector2[]) {
  const s = new THREE.Shape(outer);
  s.holes.push(new THREE.Path(inner));
  return s;
}

function annulus(ro: number, ri: number) {
  const s = new THREE.Shape();
  s.absarc(0, 0, ro, 0, Math.PI * 2, false);
  const hole = new THREE.Path();
  hole.absarc(0, 0, ri, 0, Math.PI * 2, true);
  s.holes.push(hole);
  return s;
}

// A straight stroke from (x1, y1) to (x2, y2), w wide.
function bar(x1: number, y1: number, x2: number, y2: number, w: number) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const l = Math.hypot(dx, dy);
  const nx = ((-dy / l) * w) / 2;
  const ny = ((dx / l) * w) / 2;
  return new THREE.Shape([V(x1 + nx, y1 + ny), V(x2 + nx, y2 + ny), V(x2 - nx, y2 - ny), V(x1 - nx, y1 - ny)]);
}

function build() {
  const w = 0.085; // stroke of the d20 outline
  const hexR = 1;
  const triR = 0.62;
  const hex = outline(polygon(hexR, 6, Math.PI / 2), polygon(hexR - w / Math.cos(Math.PI / 6), 6, Math.PI / 2));
  const tri = outline(polygon(triR, 3, Math.PI / 2), polygon(triR - w * 0.75 * 2, 3, Math.PI / 2));

  // "AD", drawn from strokes, sitting inside the triangle.
  const lw = 0.045;
  const y0 = -0.22;
  const y1 = 0.06;
  const ax = -0.13;
  const letters: THREE.Shape[] = [
    bar(ax - 0.085, y0, ax, y1, lw),
    bar(ax + 0.085, y0, ax, y1, lw),
    bar(ax - 0.05, y0 + 0.085, ax + 0.05, y0 + 0.085, lw * 0.9),
    // D: a stem, a bowl, and a bar above and below to join them
    bar(0.055, y0, 0.055, y1, lw),
    bar(0.055, y1 - lw / 2, 0.115, y1 - lw / 2, lw),
    bar(0.055, y0 + lw / 2, 0.115, y0 + lw / 2, lw),
  ];
  const bowl = new THREE.Shape();
  const cx = 0.115;
  const cy = (y0 + y1) / 2;
  const ry = (y1 - y0) / 2;
  bowl.moveTo(cx, cy + ry);
  bowl.absellipse(cx, cy, 0.11, ry, Math.PI / 2, -Math.PI / 2, true);
  bowl.lineTo(cx, cy - ry + lw);
  bowl.absellipse(cx, cy, 0.11 - lw, ry - lw, -Math.PI / 2, Math.PI / 2, false);
  bowl.closePath();
  letters.push(bowl);

  const mark = mergeGeometries([
    extrude(hex, 0.16),
    extrude(tri, 0.1),
    ...letters.map((l) => extrude(l, 0.11)),
  ])!;
  const ringA = extrude(annulus(1.5, 1.42), 0.12);
  const ringB = extrude(annulus(1.86, 1.8), 0.09);
  return { mark, ringA, ringB };
}

// Where the hero sits at each section: x, y, depth in front of the camera, scale.
type Key = [x: number, y: number, z: number, s: number];
const WIDE: Key[] = [
  [1.45, 0.25, -6, 0.9],
  [-1.9, 0, -6, 0.9],
  ...PROJECTS.map((): Key => [0, 0.2, -12, 0.95]),
  [0, 0.55, -6, 0.78],
];
const NARROW: Key[] = [
  [0, 0.8, -7.5, 0.62],
  [0, 1.05, -7.5, 0.56],
  ...PROJECTS.map((): Key => [0, 2.9, -12, 0.62]),
  [0, 0.9, -7, 0.6],
];

function sampleKeys(keys: Key[], t: number): Key {
  const x = t * LAST;
  const i = Math.min(Math.floor(x), LAST - 1);
  const f = THREE.MathUtils.smootherstep(x - i, 0, 1);
  return keys[i].map((v, k) => v + (keys[i + 1][k] - v) * f) as Key;
}

const gold = new THREE.MeshPhysicalMaterial({
  color: '#f0c46a',
  metalness: 1,
  roughness: 0.3,
  envMapIntensity: 2.4,
  clearcoat: 1,
  clearcoatRoughness: 0.08,
  iridescence: 0.5,
  iridescenceIOR: 1.35,
});
const silver = new THREE.MeshPhysicalMaterial({
  color: '#dfeaff',
  metalness: 1,
  roughness: 0.16,
  envMapIntensity: 2.4,
  clearcoat: 1,
  clearcoatRoughness: 0.05,
  iridescence: 1,
  iridescenceIOR: 1.5,
  iridescenceThicknessRange: [180, 620],
});

export function Hero({
  group,
  fx,
  narrow,
  reduced,
}: {
  group: React.MutableRefObject<THREE.Group>;
  fx: Fx;
  narrow: boolean;
  reduced: boolean;
}) {
  const scroll = useScroll();
  const geo = useMemo(build, []);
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
    const t = scroll.offset;
    const [x, y, z, s] = sampleKeys(narrow ? NARROW : WIDE, t);
    const g = group.current;
    g.visible = !(window as any).__off?.hero;
    mark.current.visible = !(window as any).__off?.mark;
    ringA.current.visible = ringB.current.visible = !(window as any).__off?.rings;
    g.position.set(x, y, camZAt(t) + z);
    // Every beat punches the hero up a little, then it settles.
    const age = state.clock.elapsedTime - fx.at;
    g.scale.setScalar(s * (1 + 0.14 * Math.min(fx.strength, 2) * Math.exp(-age * 5)));

    const land = landAt(t);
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
      <mesh ref={mark} geometry={geo.mark} material={gold} />
      <mesh ref={ringA} geometry={geo.ringA} material={silver} />
      <mesh ref={ringB} geometry={geo.ringB} material={silver} />
    </group>
  );
}
