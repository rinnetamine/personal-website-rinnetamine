import * as ds3 from '../devices/ds3';
import * as flipper from '../devices/flipper';
import * as psp from '../devices/psp';
import * as switchLite from '../devices/switch';
import { get } from '../store';

/** What the screens show, apart from the two cameras'. Everything on them is drawn here; `t` is the time in seconds. */
type Draw = (g: CanvasRenderingContext2D, t: number) => void;

/** The screens by the name of their part in the model: whose they are, their size in dots, how many of those make one drawing unit, and how often they move. */
export const SCREENS: Record<string, { device: string; w: number; h: number; k: number; fps: number; draw: Draw }> = {
  'screen-flipper': { device: 'flipper', w: 512, h: 256, k: 4, fps: 15, draw: (g, t) => flipper.draw(g, get(), t * 1000) },
  'screen-switch': { device: 'switch', w: 1280, h: 720, k: 2, fps: 30, draw: (g, t) => switchLite.draw(g, get(), t * 1000) },
  'screen-psp': { device: 'psp', w: 960, h: 544, k: 2, fps: 30, draw: (g, t) => psp.draw(g, get(), t * 1000) },
  'screen-3ds-top': { device: '3ds', w: 800, h: 480, k: 2, fps: 30, draw: (g, t) => ds3.drawTop(g, get(), t * 1000) },
  'screen-3ds-low': { device: '3ds', w: 640, h: 480, k: 2, fps: 30, draw: (g, t) => ds3.drawLow(g, get(), t * 1000) },
};
