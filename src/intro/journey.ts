import * as THREE from 'three';
import { PROJECTS } from '../data/projects';

// Scroll sections: hero, note, one per project, the landing roll.
export const SECTION_COUNT = 3 + PROJECTS.length;
export const LAST = SECTION_COUNT - 1;
const TRAVEL = 34; // how far the camera flies down -z over the whole scroll
export const camZAt = (t: number) => 6 - t * TRAVEL;

// GLSL-style smoothstep: works with a > b too (fades out instead of in).
export const smooth = (a: number, b: number, x: number) => {
  const t = THREE.MathUtils.clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

// How far the die has settled on its 20, from the scroll offset.
export const landAt = (t: number) => smooth(0.84, 0.985, t);

// Scroll-driven beats shared by the ink world, the die and the camera.
export interface Fx {
  at: number; // clock time of the last beat (a section change or the landing)
  strength: number;
  spin: number; // extra turn the die has been given, one step per section
  vel: number; // smoothed scroll speed, in pages per second (signed)
  camT: number; // the scroll position the main camera shows (it can run ahead of the scroll)
}
export const newFx = (): Fx => ({ at: -100, strength: 1, spin: 0, vel: 0, camT: 0 });
