import * as THREE from 'three';
import { PROJECTS } from '../../data/projects';
import { type Fx, LAST, camZAt, landAt } from '../journey';

// Where the hero sits at each section: x, y, depth in front of the camera, scale.
type Key = [x: number, y: number, z: number, s: number];
// (the die is hidden on the sword's two stops)
const WIDE: Key[] = [
  [1.45, 0.25, -6, 1],
  // opposite the project's text: the first and third have it on the left
  ...PROJECTS.map((_, i): Key => [i % 2 === 0 ? 1.7 : -1.7, 0.1, -6.5, 1]),
  [0, 0, -6, 1],
  [0, 0, -6, 1],
  [0, 0.55, -6, 0.86],
];
const NARROW: Key[] = [
  [0, 0.8, -7.5, 0.7],
  ...PROJECTS.map((): Key => [0, 1.6, -8, 0.68]),
  [0, 1, -7, 0.68],
  [0, 1, -7, 0.68],
  [0, 0.9, -7, 0.68],
];

function sampleKeys(keys: Key[], t: number): Key {
  const x = t * LAST;
  const i = Math.min(Math.floor(x), LAST - 1);
  const f = THREE.MathUtils.smootherstep(x - i, 0, 1);
  return keys[i].map((v, k) => v + (keys[i + 1][k] - v) * f) as Key;
}

export interface HeroProps {
  group: React.MutableRefObject<THREE.Group>;
  fx: Fx;
  narrow: boolean;
  reduced: boolean;
  palette: import('../variants').Palette;
}

// Puts the hero group where the scroll says, with a punch at every beat.
// Returns the scroll offset, how far the hero has landed (0..1) and seconds since the last beat.
// A stand-in for the clock, for setting the hero up outside the frame loop.
const fake = { elapsedTime: 0 } as THREE.Clock;
export const clockAt = (time: number) => {
  fake.elapsedTime = time;
  return fake;
};

export function place(g: THREE.Group, clock: THREE.Clock, t: number, fx: Fx, narrow: boolean, size = 1) {
  const [x, y, z, s] = sampleKeys(narrow ? NARROW : WIDE, t);
  g.position.set(x, y, camZAt(t) + z);
  const age = clock.elapsedTime - fx.at;
  g.scale.setScalar(s * size * (1 + 0.14 * Math.min(fx.strength, 2) * Math.exp(-age * 5)));
  return { t, land: landAt(t), age };
}
