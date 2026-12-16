import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { PROJECTS } from '../data/projects';

// Scroll stops: the first screen, one per project, two for the sword (the camera travels down
// the blade over both), the landing with the doors.
export const SECTION_COUNT = 4 + PROJECTS.length;
export const LAST = SECTION_COUNT - 1;
export const PROJECT_STOP = 1; // the first project's stop
export const SWORD_STOP = PROJECT_STOP + PROJECTS.length; // the sword's first stop; it has two
// Every stop is its own world, except the sword's two stops, which share one.
export const worldOf = (stop: number) => (stop === SWORD_STOP + 1 ? SWORD_STOP : stop);
export const projectAt = (stop: number) => (stop >= PROJECT_STOP && stop < SWORD_STOP ? stop - PROJECT_STOP : -1);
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
  camT: number; // the scroll position the main camera shows
  // Everything that depends on the scroll sets itself up from a scroll position here, so each
  // of the two stops in a scene change can be drawn as it looks (see Split).
  stage: Set<(t: number) => void>;
  tip: THREE.Vector3; // the tip of the sword's blade, in world space, where the portal opens
}
export const newFx = (): Fx => ({ at: -100, strength: 1, spin: 0, vel: 0, camT: 0, stage: new Set(), tip: new THREE.Vector3() });

/** Put the world in the state of scroll position t. */
export const stageAt = (fx: Fx, t: number) => fx.stage.forEach((f) => f(t));

/** Register a function that sets this part of the world up for a scroll position. */
export function useStage(fx: Fx, f: (t: number) => void) {
  const ref = useRef(f);
  ref.current = f;
  useEffect(() => {
    const g = (t: number) => ref.current(t);
    fx.stage.add(g);
    return () => {
      fx.stage.delete(g);
    };
  }, [fx]);
}
