import type * as THREE from 'three';
import { ROWS, COLS, dials, FUNCTIONS, meaning } from '../po33';
import { WORLD } from '../view';
import type { DeskState, GadgetId, View } from '../store';

export type Parts = Record<string, THREE.Object3D>;
export interface Model {
  id: GadgetId; file: string; name: string;
  /** Middle of the device on the desk, in desk units, and the middle in its own millimetres. */
  x: number; y: number; middle: [number, number, number];
  /** Width, height and thickness in millimetres. */
  size: (s: DeskState) => [number, number, number];
  views: Partial<Record<View, string>>;
  rolls?: Partial<Record<View, number>>;
  /** Sends every moving part to where the state wants it. `ease` moves a value and reports whether it still moves. */
  pose: (parts: Parts, s: DeskState, ease: (part: THREE.Object3D, key: string, to: number, apply: (v: number) => void, speed?: number) => void) => void;
}

export const X = (x: number) => (x - 120) / 4;
export const Y = (y: number) => (246 - y) / 4;
export const PADS = [...Array.from({ length: 16 }, (_, i) => [COLS[i % 4], ROWS[1 + (i >> 2)]]), ...FUNCTIONS.map(({ x, y }) => [x, y])];

const rad = (deg: number) => (deg * Math.PI) / 180;
export const deskAt = (x: number, y: number): [number, number] => [(x - WORLD.w / 2) / 3, (y - WORLD.h / 2) / 3];

/** Pads that are pressed by a finger or by the computer's keyboard right now. */
export const pressed = new Set<number>();

const po33: Model = {
  id: 'po33', file: 'po33', name: 'pocket operator', x: 1125, y: 300, middle: [0, 0, 12], size: () => [60, 123, 26],
  views: { front: 'front', back: 'back', top: 'top', bottom: 'bottom', left: 'left', right: 'right' },
  pose(parts, s, ease) {
    const inHand = s.held === 'po33';
    PADS.forEach((_, i) => {
      const lit = s.power && (i < 16 ? meaning(s, i).lit : FUNCTIONS[i - 16].on(s));
      const down = pressed.has(i) || (i >= 16 && FUNCTIONS[i - 16].on(s));
      ease(parts[`key-${i}`], 'press', down ? 0.55 : 0, (v) => { parts[`key-${i}`].position.y = parts[`key-${i}`].userData.y - v; }, 35);
      parts[`glow-${i}`].visible = lit;
      parts[`led-${i}`].visible = !lit;
      parts[`lit-${i}`].visible = lit;
    });
    dials(s).forEach(({ value, min, max }, i) => {
      const knob = parts[`knob-${i}`];
      ease(knob, 'turn', -140 + ((value - min) / (max - min)) * 280, (v) => { knob.rotation.y = -rad(v); }, 50);
    });
    ease(parts.tab, 'off', s.tabBroken ? 1 : 0, (v) => { parts.tab.position.x = parts.tab.userData.x - v * 4.5; parts.tab.rotation.set(0, v * 0.35, v * 0.5); });
    ease(parts.cells, 'out', s.power ? 0 : 1, (v) => { parts.cells.position.y = parts.cells.userData.y - v * 26; });
    parts.cells.visible = s.power || inHand;
    ease(parts.stand, 'out', s.stand && inHand ? 1 : 0, (v) => { parts.stand.rotation.x = rad(v * 118); }, 120);
    parts['lead-0'].visible = s.headphones;
    parts['lead-1'].visible = s.lineIn;
  },
};

const camcorder: Model = {
  id: 'camcorder', file: 'camcorder', name: 'camcorder', x: 1600, y: 368, middle: [3, 63, 36],
  size: (s) => [72 + 170 * s.lid, 150, 72],
  views: { front: 'top', back: 'bottom', top: 'lens', bottom: 'battery', left: 'screen side', right: 'strap side' },
  rolls: { back: -90, top: 180, left: -90, right: 90 },
  pose(parts, s, ease) {
    const { arm, turn, display } = parts;
    // The screen can only turn on its pin while it stands clear of the body.
    const clear = (arm.userData.swing ?? 0) > 0.98;
    const twisted = Math.abs(turn.userData.twist ?? 0) > 0.5;
    ease(arm, 'swing', twisted ? 1 : s.lid, (v) => { arm.rotation.y = -rad(v * 90); }, 170);
    ease(turn, 'twist', clear && s.lid === 1 ? s.lidTurn : 0, (v) => { turn.rotation.z = -rad(v); }, 170);
    display.visible = (arm.userData.swing ?? 0) > 0.04;
  },
};

export const MODELS = [po33, camcorder];
export const LAMP = { x: 128, y: 196 };
