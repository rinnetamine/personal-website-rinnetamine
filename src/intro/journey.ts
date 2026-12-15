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
