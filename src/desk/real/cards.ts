/** The two memory cards as things on the desk. Their faces are drawn here, and are not those of any brand. */
import * as THREE from 'three';
import { CARDS } from '../cards';
import type { CardId } from '../store';
import { makeMaterial } from './surfaces';

/** The outline of each card in millimetres, from its lower left corner. */
const SHAPE: Record<CardId, [number, number][]> = {
  video: [[0.8, 0], [23.2, 0], [24, 0.8], [24, 27.6], [19.8, 32], [0.8, 32], [0, 31.2], [0, 24.6], [0.7, 24], [0.7, 21], [0, 20.4], [0, 0.8]],
  duo: [[0.8, 0], [19.2, 0], [20, 0.8], [20, 30.2], [19.2, 31], [2.6, 31], [0, 28.4], [0, 0.8]],
};
function face(id: CardId) {
  const [w, h] = CARDS[id].size, k = 16, c = Object.assign(document.createElement('canvas'), { width: w * k, height: h * k }), g = c.getContext('2d')!;
  g.scale(k, k);
  const box = (x: number, y: number, bw: number, bh: number, r: number, color: string) => { g.fillStyle = color; g.beginPath(); g.roundRect(x, y, bw, bh, r); g.fill(); };
  const text = (t: string, x: number, y: number, size: number, color: string) => { g.fillStyle = color; g.font = `600 ${size}px Inter, sans-serif`; g.fillText(t, x, y); };
  if (id === 'video') {
    box(0, 0, w, h, 0, '#1b1c20'); box(2, 8, 20, 21.5, 0.8, '#d9d6cd'); box(2, 8, 20, 5.4, 0.8, '#d8572a'); box(2, 12, 20, 1.4, 0, '#d8572a');
    text('8 GB', 3.4, 19.4, 4.6, '#222126'); text('film', 3.4, 12, 3.2, '#fff'); g.fillStyle = '#8f8b82'; for (const y of [22.6, 24.8, 27]) g.fillRect(3.4, y, 17, 0.16);
    g.strokeStyle = '#3a3b41'; g.lineWidth = 0.3; for (let i = 0; i < 5; i++) g.strokeRect(4 + i * 3.2, 2, 1.8, 3.6);
  } else {
    box(0, 0, w, h, 0, '#1c2b56'); box(2.2, 9.4, 15.6, 17.4, 0.7, '#e2e2de');
    text('4 GB', 3.4, 15.4, 4, '#1c2b56'); text('photos', 3.4, 20, 2.7, '#1c2b56'); g.fillStyle = '#9da3b5'; for (const y of [22.4, 24.6]) g.fillRect(3.4, y, 13, 0.16);
    g.fillStyle = '#c7cede'; g.beginPath(); g.moveTo(10, 2.4); g.lineTo(12.2, 5.6); g.lineTo(7.8, 5.6); g.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}
/** A card that lies flat, its middle at the origin and its contacts away from the viewer. */
export function makeCard(id: CardId) {
  const [w, h, thick] = CARDS[id].size, bevel = 0.22, shape = new THREE.Shape(SHAPE[id].map(([x, y]) => new THREE.Vector2(x - w / 2, y - h / 2)));
  const body = new THREE.ExtrudeGeometry(shape, { depth: thick - bevel * 2, bevelSize: bevel, bevelThickness: bevel, bevelOffset: -bevel, bevelSegments: 2 }).translate(0, 0, bevel).rotateX(-Math.PI / 2);
  const top = new THREE.ShapeGeometry(new THREE.Shape(SHAPE[id].map(([x, y]) => new THREE.Vector2((x - w / 2) * 0.975, (y - h / 2) * 0.975)))), at = top.attributes.position, uv = top.attributes.uv;
  for (let i = 0; i < at.count; i++) uv.setXY(i, at.getX(i) / w + 0.5, at.getY(i) / h + 0.5);
  top.rotateX(-Math.PI / 2).translate(0, thick + 0.02, 0);
  const plain = makeMaterial(id === 'video' ? 'battery' : 'stick-duo', {}), card = new THREE.Group();
  card.add(new THREE.Mesh(body, plain), new THREE.Mesh(top, new THREE.MeshPhysicalMaterial({ map: face(id), roughness: 0.42, clearcoat: 0.3, clearcoatRoughness: 0.3 })));
  card.children.forEach((o) => { o.castShadow = o.receiveShadow = true; });
  return card;
}
