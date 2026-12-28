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
  /** What the baked contact picture covers: left, right, bottom, top, in the model's millimetres. */
  contact: [number, number, number, number];
  /** It has a second bar of buttons, which needs room below it. */
  bar?: boolean;
  /** How far the middle moves in X and Y once a lid moves. */
  shift?: (s: DeskState) => [number, number];
  /** How much of the contact picture is left, from its lower edge up. */
  squash?: (s: DeskState) => number;
  /** Sends every moving part to where the state wants it. `ease` moves a value and reports whether it still moves. */
  pose: (parts: Parts, s: DeskState, ease: (part: THREE.Object3D, key: string, to: number, apply: (v: number) => void, speed?: number) => void) => void;
  /** Turns what turns by itself, and reports whether anything did. */
  spin?: (parts: Parts, s: DeskState, ms: number) => boolean;
}

export const X = (x: number) => (x - 120) / 4;
export const Y = (y: number) => (246 - y) / 4;
export const PADS = [...Array.from({ length: 16 }, (_, i) => [COLS[i % 4], ROWS[1 + (i >> 2)]]), ...FUNCTIONS.map(({ x, y }) => [x, y])];

const rad = (deg: number) => (deg * Math.PI) / 180;
export const deskAt = (x: number, y: number): [number, number] => [(x - WORLD.w / 2) / 3, (y - WORLD.h / 2) / 3];

/** Pads that are pressed by a finger or by the computer's keyboard right now. */
export const pressed = new Set<number>();

const po33: Model = {
  id: 'po33', file: 'po33', name: 'pocket operator', x: 1160, y: 300, middle: [0, 0, 12], size: () => [60, 123, 26], contact: [-60.7, 60.1, -91.5, 91.5],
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
  id: 'camcorder', file: 'camcorder', name: 'camcorder', x: 1620, y: 620, middle: [3, 63, 36],
  size: (s) => [72 + 170 * s.lid, 150, 72], contact: [-67.5, 72.2, -41.4, 171.7], bar: true, shift: (s) => [s.lid * -60, 0],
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

const flipper: Model = {
  id: 'flipper', file: 'flipper', name: 'Flipper Zero', x: 245, y: 630, middle: [0, 0, 13], size: () => [100, 40, 26], contact: [-80, 80.1, -50, 50],
  views: { front: 'front', back: 'back', top: 'pins', bottom: 'card slot', left: 'nose', right: 'tail' }, rolls: { top: 180, left: -90, right: 90 },
  pose() {},
};

const switchLite: Model = {
  id: 'switch', file: 'switch', name: 'Switch Lite', x: 420, y: 950, middle: [0, 0, 7], size: () => [208, 91, 14], contact: [-134, 134, -76, 76],
  views: { front: 'front', back: 'back', top: 'top', bottom: 'bottom', left: 'left', right: 'right' },
  pose() {},
};

const cybershot: Model = {
  id: 'cybershot', file: 'cyber', name: 'Cyber-shot', x: 1240, y: 1000, middle: [0, 0, 10], size: () => [90, 57, 21], contact: [-75, 76, -59, 59], bar: true,
  views: { front: 'front', back: 'screen', top: 'top', bottom: 'bottom', left: 'left', right: 'right' }, rolls: { top: 180, left: -90, right: 90 },
  pose({ slide, lens }, s, ease) { ease(slide, 'open', s.open.cybershot ? 1 : 0, (v) => { slide.position.z = slide.userData.z + v * 13.6; lens.visible = v > 0; }); },
};

const psp: Model = {
  id: 'psp', file: 'psp', name: 'PSP', x: 1090, y: 690, middle: [0, 0, 9], size: () => [170, 72, 19], contact: [-115, 115, -66, 66], bar: true,
  views: { front: 'front', back: 'disc', top: 'top', bottom: 'bottom', left: 'left', right: 'right' }, rolls: { top: 180, left: -90, right: 90 },
  // On the desk it lies on its disc door, so the door only stays open in hand.
  pose(parts, s, ease) { ease(parts['door-pivot'], 'open', s.open.psp && s.held === 'psp' ? 1 : 0, (v) => { parts['door-pivot'].rotation.x = -rad(v * 74); }, 130); },
  spin: (parts, s, ms) => { if (!s.open.psp || s.held !== 'psp') return false; parts.disc.rotation.y -= ms * 0.012; return true; },
};

const ds3: Model = {
  id: '3ds', file: 'ds3', name: 'Nintendo 3DS', x: 690, y: 300, middle: [0, 32, 10], contact: [-97, 97, -67, 136], bar: true,
  size: (s) => [134, s.open['3ds'] ? 140 : 76, 21], shift: (s) => [0, s.open['3ds'] ? 0 : -31], squash: (s) => (s.open['3ds'] ? 1 : 0.68),
  views: { front: 'front', back: 'back', top: 'hinge', bottom: 'headphones', left: 'left', right: 'right' }, rolls: { top: 180, left: -90, right: 90 },
  // Open, it stops a little short of flat, as the real hinge does.
  pose(parts, s, ease) { ease(parts['lid-pivot'], 'open', s.open['3ds'] ? 1 : 0, (v) => { parts['lid-pivot'].rotation.x = rad(180 - v * 164); }, 150); },
};

export const MODELS = [po33, camcorder, flipper, switchLite, cybershot, psp, ds3];
export const LAMP = { x: 128, y: 196 };
