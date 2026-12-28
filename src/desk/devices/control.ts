import type { DeskState } from '../store';

/** An LCD is lit from behind, so in a dark room even its black glows a little. */
export function backlight(g: CanvasRenderingContext2D, s: DeskState, w: number, h: number) {
  if (s.lamp) return;
  g.save(); g.globalCompositeOperation = 'lighter'; g.fillStyle = '#1b1e26'; g.fillRect(0, 0, w, h); g.restore();
}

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
  /** A surface that is drawn on, by what lies under the finger: 0 to 1 across the 3D part `part`. */
  pen?: { part: string; at: (x: number, y: number, how: 'down' | 'move' | 'up') => void; /** Moves the pen by key, or sets it down and lifts it. */ step: (dx: number, dy: number) => void; tap: () => void };
  /** A stick: tilted by dragging it, from -1 to 1 each way, and pressed in by a click. It springs back. */
  stick?: (x: number, y: number) => void;
  /** Called when it goes down and when it is let go, for keys that a game wants held. */
  held?: (down: boolean) => void;
  /** Where a slide springs back to when it is let go. */
  spring?: number;
  when?: (s: DeskState) => boolean;
}

/** The controls that the computer's own arrow keys, Enter and Backspace stand for. */
export type Keys = Record<string, string>;

/** A plug that is seen while something is plugged in. */
export interface Port { on: (s: DeskState) => boolean; shape: 'round' | 'flat' | 'legs' | 'cord' | 'board'; part?: string; at: [number, number, number]; out: [number, number, number]; wide?: number; /** The cable leaves sideways, where a lid lies above it. */ aside?: boolean }
