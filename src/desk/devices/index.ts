/** The devices that work, by what they share: things to press, and plugs to put in. */
import type { GadgetId } from '../store';
import * as camcorder from './camcorder';
import type { Control, Keys, Port } from './control';
import * as cybershot from './cybershot';
import * as ds3 from './ds3';
import * as flipper from './flipper';
import * as psp from './psp';
import * as switchLite from './switch';

export const DEVICES: Partial<Record<GadgetId, { CONTROLS: Control[]; PORTS: Port[]; KEYS?: Keys }>> = { camcorder, cybershot, flipper, psp, '3ds': ds3, switch: switchLite };
