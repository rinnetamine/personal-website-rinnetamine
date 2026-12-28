import type { DeskState, GadgetId } from '../store';

/** With the lamp off, a screen that nobody uses goes dark. */
export const asleep = (s: DeskState, id: GadgetId) => !s.lamp && s.held !== id && !s.pairs.length;

/** One thing that a visitor can press, slide or open. Boxes are in the device's own millimetres, as in rig.ts. */
export interface Control {
  id: string;
  name: string | ((s: DeskState) => string);
  box: [x: number, y: number, z: number, w: number, h: number, d: number];
  faces?: [number, number, number];
  /** The 3D part it sits on, if that part moves. */
  part?: string;
  press?: () => void;
  on?: (s: DeskState) => boolean;
  /** A slide: its value from 0 to 1. */
  value?: (s: DeskState) => number;
  slide?: (value: number) => void;
  /** A picture that is swiped sideways. */
  swipe?: (by: -1 | 1) => void;
  when?: (s: DeskState) => boolean;
}

/** A plug that is seen while something is plugged in. */
export interface Port { on: (s: DeskState) => boolean; shape: 'round' | 'flat' | 'legs'; part?: string; at: [number, number, number]; out: [number, number, number]; wide?: number }
