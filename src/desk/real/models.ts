import * as THREE from 'three';
import { powered as camOn } from '../devices/camcorder';
import { powered as cyberOn } from '../devices/cybershot';
import { powered as dsOn } from '../devices/ds3';
import { light as flipperLight } from '../devices/flipper';
import { guest, powered as pspOn, turning } from '../devices/psp';
import { LEGS } from './plugs';
import { ROWS, COLS, dials, FUNCTIONS, meaning } from '../po33';
import { WORLD } from '../view';
import type { DeskState, GadgetId, View } from '../store';

export type Parts = Record<string, THREE.Object3D>;
export interface Model {
  id: GadgetId; file: string; name: string;
  /** The middle in its own millimetres. */
  middle: [number, number, number];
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
  pose: (parts: Parts, s: DeskState, ease: (part: THREE.Object3D, key: string, to: number, apply: (v: number) => void, speed?: number) => void, made: Record<string, THREE.Material>) => void;
  /** Where its lens sits and which way it looks, and what it takes in: half the picture's height in degrees. */
  lens?: { at: [number, number, number]; way: [number, number, number]; up: [number, number, number]; half: number; fisheye: boolean; height: number };
  /** How it rests on the desk: how far it leans back to show its screen, 0 to 1, and how high it stands. */
  rest?: (s: DeskState) => { prop: number; lift: number };
  /** Turns what turns by itself, and reports whether anything did. */
  spin?: (parts: Parts, s: DeskState, ms: number) => boolean;
}

export const X = (x: number) => (x - 120) / 4;
export const Y = (y: number) => (246 - y) / 4;
export const PADS = [...Array.from({ length: 16 }, (_, i) => [COLS[i % 4], ROWS[1 + (i >> 2)]]), ...FUNCTIONS.map(({ x, y }) => [x, y])];

const rad = (deg: number) => (deg * Math.PI) / 180;
export const deskAt = (x: number, y: number): [number, number] => [(x - WORLD.w / 2) / 3, (y - WORLD.h / 2) / 3];

/** Pads that are pressed by a finger or by the computer's keyboard right now. */
export const pressed = new Set<number | string>();
type Ease = Parameters<Model['pose']>[2];
/** Keys of the cameras give way under a finger. `way` is where they go, in the scene's millimetres. */
const push = (parts: Parts, ease: Ease, device: string, key: string, way: 'x' | 'y' | 'z', by: number) => {
  const part = parts[`k-${key}`];
  ease(part, 'push', pressed.has(`${device}.${key}`) ? by : 0, (v) => { part.position[way] = part.userData[way] + v; }, 30);
};
const glow = (material: THREE.Material | undefined, color: string, power: number) => { if (material instanceof THREE.MeshStandardMaterial) { material.emissive.set(color); material.emissiveIntensity = power; } };

const po33: Model = {
  id: 'po33', file: 'po33', name: 'pocket operator', middle: [0, 0, 12], size: () => [60, 123, 26], contact: [-60.7, 60.1, -91.5, 91.5],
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
  id: 'camcorder', file: 'camcorder', name: 'camcorder', middle: [3, 63, 36],
  size: (s) => [72 + 170 * s.lid, 150, 72], contact: [-67.5, 72.2, -41.4, 171.7], bar: true, shift: (s) => [s.lid * -60, 0],
  views: { front: 'top', back: 'bottom', top: 'lens', bottom: 'battery', left: 'screen side', right: 'strap side' },
  rolls: { back: -90, top: 180, left: -90, right: 90 },
  lens: { at: [-2.5, 141, 37], way: [0, 1, 0], up: [0, 0, 1], half: 61, fisheye: true, height: 88 },
  rest: (s) => ({ prop: 0, lift: s.camcorder.tripod ? LEGS : 0 }),
  pose(parts, s, ease, made) {
    const { arm, turn, display } = parts, c = s.camcorder, inHand = s.held === 'camcorder';
    // The screen can only turn on its pin while it stands clear of the body.
    const clear = (arm.userData.swing ?? 0) > 0.98;
    const twisted = Math.abs(turn.userData.twist ?? 0) > 0.5;
    ease(arm, 'swing', twisted ? 1 : s.lid, (v) => { arm.rotation.y = -rad(v * 90); }, 170);
    ease(turn, 'twist', clear && s.lid === 1 ? (inHand ? s.lidTurn : -90) : 0, (v) => { turn.rotation.z = -rad(v); }, 170);
    display.visible = (arm.userData.swing ?? 0) > 0.04;
    for (const key of ['photo', 'mode']) push(parts, ease, 'camcorder', key, 'y', -0.7);
    for (const key of ['power', 'light', 'play']) push(parts, ease, 'camcorder', key, 'x', 0.5);
    push(parts, ease, 'camcorder', 'start', 'x', -0.9);
    const slide = (part: string, key: string, to: number, apply: (part: THREE.Object3D, v: number) => void, speed = 110) => ease(parts[part], key, to, (v) => apply(parts[part], v), speed);
    slide('k-zoom', 'zoom', c.zoom, (p, v) => { p.position.x = p.userData.x + (v - 0.5) * 5; }, 40);
    slide('door', 'open', c.door ? 1 : 0, (p, v) => { p.rotation.y = rad(v * 104); });
    slide('hatch', 'open', c.hatch && inHand ? 1 : 0, (p, v) => { p.rotation.x = rad(v * 104); });
    slide('shoe', 'open', c.shoe ? 1 : 0, (p, v) => { p.position.set(p.userData.x, p.userData.y + Math.min(1, v * 5) * 1.6, p.userData.z + v * 25); });
    slide('usb', 'out', c.lead ? 1 : 0, (p, v) => { p.position.set(p.userData.x + v * 15, p.userData.y, p.userData.z + v * 8); });
    slide('cell', 'out', c.battery ? 0 : 1, (p, v) => { p.position.z = p.userData.z + v * 40; p.visible = v < 0.98; });
    parts.card.visible = c.card;
    glow(made.charge, '#ff8a1e', c.dc && c.battery ? 1.6 : 0);
  },
};

const flipper: Model = {
  id: 'flipper', file: 'flipper', name: 'Flipper Zero', middle: [0, 0, 13],
  // In hand there is room for the boards in its pins.
  size: (s) => [100, s.held === 'flipper' && (s.flipper.board || s.flipper.horn) ? 86 : 40, 26], contact: [-80, 80.1, -50, 50],
  views: { front: 'front', back: 'back', top: 'pins', bottom: 'card slot', left: 'nose', right: 'tail' }, rolls: { top: 180, left: -90, right: 90 },
  pose(parts, s, ease, made) {
    // The ring rocks towards the finger.
    const { 'k-pad': pad, card } = parts, tip = (key: string) => (pressed.has(`flipper.${key}`) ? 1 : 0);
    ease(pad, 'nod', tip('down') - tip('up'), (v) => { pad.rotation.x = rad(v * 3.5); }, 30);
    ease(pad, 'lean', tip('left') - tip('right'), (v) => { pad.rotation.z = rad(v * 3.5); }, 30);
    push(parts, ease, 'flipper', 'ok', 'y', -0.8); push(parts, ease, 'flipper', 'back', 'y', -0.7);
    ease(card, 'out', s.flipper.card ? 0 : 1, (v) => { card.position.z = card.userData.z + v * 16; card.visible = v < 0.98; }, 110);
    const now = performance.now();
    glow(made['led-lens'], ...flipperLight(s, now));
    const lamp = parts['plug-2']?.getObjectByName('board-lamp');
    if (lamp instanceof THREE.Mesh) (lamp.material as THREE.MeshStandardMaterial).emissiveIntensity = s.flipper.on && s.flipper.high.some((p) => p < 8) ? 3 : 0;
  },
};

const switchLite: Model = {
  id: 'switch', file: 'switch', name: 'Switch Lite', middle: [0, 0, 7], size: () => [208, 91, 14], contact: [-134, 134, -76, 76],
  views: { front: 'front', back: 'back', top: 'top', bottom: 'bottom', left: 'left', right: 'right' },
  pose(parts, s, ease) {
    const { 'k-pad': pad, 'k-volume': volume, 'game-door': door, 'sd-door': flap, game, sd } = parts, l = s.lite, tip = (key: string) => (pressed.has(`switch.${key}`) ? 1 : 0);
    ease(pad, 'nod', tip('down') - tip('up'), (v) => { pad.rotation.x = rad(v * 4); }, 30);
    ease(pad, 'lean', tip('left') - tip('right'), (v) => { pad.rotation.z = rad(v * 4); }, 30);
    for (const key of ['a', 'b', 'x', 'y', 'home']) push(parts, ease, 'switch', key, 'y', -0.8);
    for (const key of ['plus', 'minus', 'capture']) push(parts, ease, 'switch', key, 'y', -0.5);
    push(parts, ease, 'switch', 'l', 'z', 0.5); push(parts, ease, 'switch', 'r', 'z', 0.5); push(parts, ease, 'switch', 'zl', 'y', 1); push(parts, ease, 'switch', 'zr', 'y', 1);
    push(parts, ease, 'switch', 'power', 'z', 0.4);
    ease(volume, 'tip', tip('louder') - tip('quieter'), (v) => { volume.position.z = volume.userData.z + Math.abs(v) * 0.4; }, 30);
    for (const side of ['left', 'right'] as const) {
      const stick = parts[`stick-${side}`], [x, y] = l[side];
      ease(stick, 'east', x, (v) => { stick.rotation.z = -rad(v * 17); }, 40);
      ease(stick, 'north', y, (v) => { stick.rotation.x = -rad(v * 17); }, 40);
      ease(stick, 'in', tip(`${side}-stick`), (v) => { stick.position.y = stick.userData.y - v * 1; }, 30);
    }
    ease(door, 'open', l.gameDoor ? 1 : 0, (v) => { door.rotation.x = -rad(v * 108); }, 110);
    ease(flap, 'open', l.sdDoor ? 1 : 0, (v) => { flap.rotation.x = rad(v * 108); }, 110);
    ease(game, 'out', l.game ? 0 : 1, (v) => { game.position.z = game.userData.z - v * 36; }, 110);
    ease(sd, 'out', l.sd ? 0 : 1, (v) => { sd.position.z = sd.userData.z + v * 18; }, 110);
    // Behind their shut doors the cards are not drawn, or their edges would shine through the case.
    game.visible = (door.userData.open ?? 0) > 0 && game.userData.out < 0.98;
    sd.visible = (flap.userData.open ?? 0) > 0 && sd.userData.out < 0.98;
  },
};

const cybershot: Model = {
  id: 'cybershot', file: 'cyber', name: 'Cyber-shot', middle: [0, 0, 10], size: () => [90, 57, 21], contact: [-75, 76, -59, 59], bar: true,
  views: { front: 'front', back: 'screen', top: 'top', bottom: 'bottom', left: 'left', right: 'right' }, rolls: { top: 180, left: -90, right: 90 },
  lens: { at: [28.6, 20.6, 19], way: [0, 0, 1], up: [0, 1, 0], half: 17, fisheye: false, height: 470 },
  // Switched on, it leans back on the desk, so that its screen faces you and its lens faces the other devices.
  rest: (s) => ({ prop: (cyberOn(s) && s.open.cybershot) || s.cybershot.tripod ? 1 : 0, lift: s.cybershot.tripod ? LEGS * 0.8 : 0 }),
  pose(parts, s, ease, made) {
    const { slide, lens, door, fill, stick } = parts, c = s.cybershot, inHand = s.held === 'cybershot', zoom = parts['k-zoom'];
    ease(slide, 'open', s.open.cybershot ? 1 : 0, (v) => { slide.position.z = slide.userData.z + v * 13.6; lens.visible = v > 0; });
    for (const key of ['power', 'play', 'shutter']) push(parts, ease, 'cybershot', key, 'z', key === 'shutter' ? 0.5 : 0.3);
    ease(zoom, 'zoom', c.zoom, (v) => { zoom.position.x = zoom.userData.x + (v - 0.5) * 1.6; }, 40);
    ease(door, 'open', c.door && inHand ? 1 : 0, (v) => { door.rotation.x = rad(v * 112); }, 110);
    ease(fill, 'out', c.battery ? 0 : 1, (v) => { fill.position.z = fill.userData.z + v * 24; }, 110);
    ease(stick, 'out', c.card ? 0 : 1, (v) => { stick.position.z = stick.userData.z + v * 20; }, 110);
    // Behind the shut door they are not drawn: walls seen edge-on would shine through the case as thin lines.
    const ajar = (door.userData.open ?? 0) > 0;
    fill.visible = ajar && fill.userData.out < 0.98; stick.visible = ajar && stick.userData.out < 0.98;
    glow(made['jack-green'], '#35ff7a', cyberOn(s) ? 1.4 : 0);
    glow(made.amber, '#ff9a2e', c.count % 2 ? 3 : 0);
  },
};

const psp: Model = {
  id: 'psp', file: 'psp', name: 'PSP', middle: [0, 0, 9], size: () => [170, 72, 19], contact: [-115, 115, -66, 66], bar: true,
  views: { front: 'front', back: 'disc', top: 'top', bottom: 'bottom', left: 'left', right: 'right' }, rolls: { top: 180, left: -90, right: 90 },
  // On the desk it lies on its disc door, so the door only stays open in hand.
  pose(parts, s, ease, made) {
    const { 'door-pivot': door, disc, 'stick-door': flap, stick, cover, battery } = parts, p = s.psp, inHand = s.held === 'psp', nub = parts['k-nub'], wlan = parts['k-wlan'], power = parts['k-power'];
    ease(door, 'open', s.open.psp && inHand ? 1 : 0, (v) => { door.rotation.x = -rad(v * 74); }, 130);
    for (const key of ['up', 'down', 'left', 'right', 'triangle', 'circle', 'cross', 'square', 'home', 'quieter', 'louder', 'display', 'note', 'select', 'start']) push(parts, ease, 'psp', key, 'y', -0.6);
    push(parts, ease, 'psp', 'l', 'z', 0.5); push(parts, ease, 'psp', 'r', 'z', 0.5);
    ease(nub, 'way', p.nub - 0.5, (v) => { nub.position.x = nub.userData.x + v * 4.4; }, 40);
    ease(wlan, 'on', p.wlan ? 1 : 0, (v) => { wlan.position.x = wlan.userData.x + (v - 0.5) * 2; }, 50);
    ease(power, 'slid', pressed.has('psp.power') ? 1 : 0, (v) => { power.position.z = power.userData.z - v * 2.2; power.position.x = power.userData.x - v * 0.6; }, 40);
    ease(flap, 'open', p.stickDoor ? 1 : 0, (v) => { flap.rotation.y = -rad(v * 100); }, 110);
    ease(stick, 'out', p.stick ? 0 : guest(s) ? 0.36 : 1, (v) => { stick.position.x = stick.userData.x - v * 24; }, 110);
    ease(disc, 'out', p.disc ? 0 : 1, (v) => { disc.position.y = disc.userData.y - v * 34; }, 110);
    ease(cover, 'off', p.cover ? 0 : 1, (v) => { cover.position.set(cover.userData.x + v * 46, cover.userData.y - Math.min(1, v * 4) * 5, cover.userData.z); cover.visible = v < 0.98; }, 120);
    ease(battery, 'out', p.battery ? 0 : 1, (v) => { battery.position.y = battery.userData.y - v * 30; }, 110);
    // What lies behind a shut door is not drawn, or its edges would shine through the case.
    disc.visible = (door.userData.open ?? 0) > 0 && disc.userData.out < 0.98;
    stick.visible = (flap.userData.open ?? 0) > 0 && stick.userData.out < 0.98 && (inHand || !guest(s));
    battery.visible = (cover.userData.off ?? 0) > 0 && battery.userData.out < 0.98;
    glow(made['jack-green'], '#35ff7a', pspOn(s) ? 1.4 : 0);
    glow(made.amber, '#ff9a2e', p.dc && p.battery ? 1.8 : 0);
  },
  spin: (parts, s, ms) => { const turns = s.open.psp && s.held === 'psp' ? turning(s) : 0; parts.disc.rotation.y -= (ms / 1000) * turns * Math.PI * 2; return turns > 0; },
};

const ds3: Model = {
  id: '3ds', file: 'ds3', name: 'Nintendo 3DS', middle: [0, 32, 10], contact: [-97, 97, -67, 136], bar: true,
  size: (s) => [134, s.open['3ds'] ? 140 : 76, 21], shift: (s) => [0, s.open['3ds'] ? 0 : -31], squash: (s) => (s.open['3ds'] ? 1 : 0.68),
  views: { front: 'front', back: 'back', top: 'hinge', bottom: 'headphones', left: 'left', right: 'right' }, rolls: { top: 180, left: -90, right: 90 },
  // Open, it stops a little short of flat, as the real hinge does.
  lens: { at: [0, 95, 4], way: [0, 0, -1], up: [0, 1, 0], half: 17, fisheye: false, height: 330 },
  pose(parts, s, ease, made) {
    const { 'k-dpad': pad, 'k-circle': circle, 'k-depth': depth, 'k-volume': volume, 'k-wifi': wifi, 'sd-door': door, sd, game, stylus, pen } = parts, d = s.ds, tip = (key: string) => (pressed.has(`3ds.${key}`) ? 1 : 0);
    ease(parts['lid-pivot'], 'open', s.open['3ds'] ? 1 : 0, (v) => { parts['lid-pivot'].rotation.x = rad(180 - v * 164); }, 150);
    ease(pad, 'nod', tip('down') - tip('up'), (v) => { pad.rotation.x = rad(v * 4); }, 30);
    ease(pad, 'lean', tip('left') - tip('right'), (v) => { pad.rotation.z = rad(v * 4); }, 30);
    for (const key of ['a', 'b', 'x', 'y']) push(parts, ease, '3ds', key, 'y', -0.8);
    for (const key of ['select', 'home', 'start', 'power']) push(parts, ease, '3ds', key, 'y', -0.3);
    push(parts, ease, '3ds', 'l', 'z', 0.5); push(parts, ease, '3ds', 'r', 'z', 0.5);
    ease(circle, 'way', d.stick - 0.5, (v) => { circle.position.x = circle.userData.x + v * 3.6; }, 40);
    ease(depth, 'at', d.depth, (v) => { depth.position.z = depth.userData.z + (1 - v) * 6.4; }, 40);
    ease(volume, 'at', d.volume, (v) => { volume.position.z = volume.userData.z - (v - 0.5) * 9; }, 40);
    ease(wifi, 'at', d.wifi ? 1 : 0, (v) => { wifi.position.z = wifi.userData.z + (1 - v) * 5; }, 50);
    ease(door, 'open', d.sdDoor ? 1 : 0, (v) => { door.rotation.z = rad(v * 105); }, 110);
    ease(sd, 'out', d.sd ? 0 : 1, (v) => { sd.position.x = sd.userData.x - v * 38; }, 110);
    ease(game, 'out', d.game ? 0 : 1, (v) => { game.position.z = game.userData.z - v * 36; game.visible = v < 0.98; }, 110);
    ease(stylus, 'out', d.stylus ? 1 : 0, (v) => { stylus.position.z = stylus.userData.z - v * 62; stylus.visible = v < 0.98; }, 130);
    // Behind its shut door the card is not drawn, or its edges would shine through the case.
    sd.visible = (door.userData.open ?? 0) > 0 && sd.userData.out < 0.98;
    // Pulled out, the stylus stands on the lower screen wherever the visitor draws.
    pen.visible = d.stylus && d.pen !== null && s.held === '3ds' && dsOn(s);
    if (d.pen) pen.position.set(-30.5 + (d.pen[0] / 320) * 61, 12.4 + (d.touching ? 0 : 5), -27 + (d.pen[1] / 240) * 46);
    glow(made['led-blue'], '#3f9bff', d.on ? (s.open['3ds'] ? 1.6 : 0.5) : 0);
    glow(made.amber, '#ff9a2e', d.dc ? 1.8 : 0);
    glow(made['led-wifi'], '#ffb13b', d.wifi && d.on ? 1.4 : 0);
  },
};

export const MODELS = [po33, camcorder, flipper, switchLite, cybershot, psp, ds3];
/** Leaning, the lens looks this far down, in degrees. */
export const LEAN = 48;
export const LAMP = { x: 128, y: 196 };
