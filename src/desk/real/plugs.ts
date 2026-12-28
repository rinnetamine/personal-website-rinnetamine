/** Plugs and the tripod: seen while something is plugged in, so none of the models carries them. */
import * as THREE from 'three';
import type { Port } from '../devices/control';
import { toScene } from './rig';
import { makeMaterial } from './surfaces';

const lathe = (points: [number, number][], material: THREE.Material, round = 32) => new THREE.Mesh(new THREE.LatheGeometry(points.map(([y, r]) => new THREE.Vector2(r, y)), round), material);

export function plug({ shape, at, out, wide = 8, aside }: Port, layer: number) {
  const group = new THREE.Group(), rubber = makeMaterial('plug', {}), steel = makeMaterial('nickel', {}), way = toScene(...out);
  // Built along Y, away from the device.
  if (shape === 'round') group.add(lathe([[-3, 0], [-3, 1.7], [0.4, 1.7], [0.4, 0]], steel), lathe([[0.3, 0], [0.3, 3], [0.8, 3.5], [11, 3.5], [12, 3], [12.2, 2], [18, 1.5], [18, 0]], rubber));
  if (shape === 'flat') {
    const shell = new THREE.Mesh(new THREE.BoxGeometry(wide * 0.8, 4, 2.6), steel), grip = new THREE.Mesh(new THREE.CapsuleGeometry(3, 8, 6, 20), rubber);
    grip.scale.set((wide + 3) / 6, 1, 1); grip.position.y = 8;
    group.add(shell, grip, lathe([[13, 0], [13, 2], [19, 1.5], [19, 0]], rubber));
  }
  if (shape === 'board') {
    // A small circuit board on its row of pins, with one lamp and a round horn or chip.
    const card = new THREE.Mesh(new THREE.BoxGeometry(wide, 18, 1.5), makeMaterial('pcb-green', {})), row = new THREE.Mesh(new THREE.BoxGeometry(wide - 0.6, 2.6, 2.6), rubber), lamp = lathe([[0, 1.5], [2, 1.5], [2.8, 1], [3, 0]], new THREE.MeshStandardMaterial({ color: '#5a1410', emissive: '#ff3a1e', emissiveIntensity: 0 }));
    card.position.y = 11.5; row.position.y = 1.2; lamp.rotation.x = Math.PI / 2; lamp.position.set(-wide / 2 + 4, 15, 0.8); lamp.name = 'board-lamp';
    const round = lathe(wide > 24 ? [[0, 5.5], [4.5, 5.5], [5, 5], [5, 1.4], [3.6, 1.4], [3.6, 0]] : [[0, 3.4], [1.6, 3.4], [1.6, 0]], rubber, 48); round.rotation.x = Math.PI / 2; round.position.set(2.5, 11, 0.7);
    group.add(card, row, lamp, round);
  } else if (shape === 'cord') {
    const curve = new THREE.CatmullRomCurve3([[-1.4, -2, 0], [-3, 10, 0], [-7, 26, -3], [-4, 44, -6], [3, 46, -6], [7, 28, -4], [3, 11, 0], [1.4, -2, 0]].map((p) => new THREE.Vector3(...p)));
    group.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 60, 0.8, 8), makeMaterial('webbing', {})), new THREE.Mesh(new THREE.SphereGeometry(2.2, 20, 14).translate(0, 11, 0), rubber));
  } else if (shape === 'legs') {
    group.add(lathe([[0, 0], [0, 9], [2, 9.6], [6, 9.6], [7, 8.6], [10, 5], [16, 5], [16, 0]], makeMaterial('gunmetal', {}), 48));
    for (let i = 0; i < 3; i++) { const leg = lathe([[0, 0], [0, 2.4], [34, 1.8], [36, 2.6], [39, 2.6], [40, 0]], rubber, 20), a = (i / 3) * Math.PI * 2; leg.position.set(Math.cos(a) * 3.5, 10, Math.sin(a) * 3.5); leg.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(Math.cos(a), 0.75, Math.sin(a)).normalize()); group.add(leg); }
  } else {
    const curve = new THREE.CatmullRomCurve3([[0, 16, 0], [0, 26, 0], [2, 36, 5], [7, 44, 16], [10, 48, 32]].map((p) => new THREE.Vector3(...p)));
    group.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 24, 1.4, 10), rubber));
  }
  group.position.copy(toScene(...at));
  group.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), way.normalize());
  if (aside) group.rotateY(Math.PI / 2);
  group.traverse((o) => { o.layers.set(layer); o.castShadow = true; o.receiveShadow = true; });
  return group;
}
/** How far the tripod lifts a device. */
export const LEGS = 38;
