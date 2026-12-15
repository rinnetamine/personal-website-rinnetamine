import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

// The AD d20 mark from the favicon (a hexagon, a triangle and the letters) and two rings,
// all built from outlines, so there is no model file.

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

export function buildMark() {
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

  const hexGeo = extrude(hex, 0.16);
  const triGeo = extrude(tri, 0.1);
  const letterGeo = mergeGeometries(letters.map((l) => extrude(l, 0.11)))!;
  const mark = mergeGeometries([hexGeo, triGeo, letterGeo])!;
  const ringA = extrude(annulus(1.5, 1.42), 0.12);
  const ringB = extrude(annulus(1.86, 1.8), 0.09);
  return { mark, ringA, ringB, parts: [hexGeo, triGeo, letterGeo] };
}
