/** What devices tell each other. Every pair listens here, so no device has to know another one. */
import type { CardId, CardPlace, GadgetId, Signal } from './store';

export type Camera = 'camcorder' | 'cybershot' | '3ds';
export interface Events {
  /** The sampler's clock reached a step, and these slots sound on it. */
  beat: { step: number; hits: number[] };
  /** A device made a sound of its own that the sampler should keep in a slot. */
  sound: { from: GadgetId; slot: number; samples: Float32Array };
  flash: { from: GadgetId };
  photo: { from: GadgetId; id: number };
  /** A clip was finished and lies on the memory card. */
  video: { from: GadgetId; id: number };
  /** Flipper's buzzer played a tune to its end. */
  tune: { from: 'flipper'; name: string; notes: (number | null)[] };
  /** An infrared window sent something. */
  infrared: { from: GadgetId };
  /** Flipper was held to an NFC reader with something that it has saved. */
  tap: { signal: Signal | null };
  /** The dolphin on Flipper smiles. */
  smile: object;
  /** A camera's memory card was moved on the desk. */
  card: { id: CardId; to: CardPlace };
  /** Someone calls the dolphin back from its visit. */
  call: object;
  /** Someone pressed "stop all". */
  hush: object;
}
type Listeners = { [K in keyof Events]?: Set<(event: Events[K]) => void> };
const listeners: Listeners = {};

export function on<K extends keyof Events>(type: K, fn: (event: Events[K]) => void) {
  const all = ((listeners[type] as Set<typeof fn> | undefined) ??= new Set<typeof fn>() as never) as Set<typeof fn>;
  all.add(fn);
  return () => void all.delete(fn);
}
export const emit = <K extends keyof Events>(type: K, event: Events[K]) =>
  (listeners[type] as Set<(event: Events[K]) => void> | undefined)?.forEach((fn) => fn(event));

/** How far the device in hand is turned away from the eye, sideways and up, from -1 to 1. A picture with depth shifts with it. */
export const gaze = { x: 0, y: 0, /** Movement is not wanted, so nothing sways by itself. */ still: false };

/** What the 3D scene does for the cameras. */
export const eyes: {
  /** Takes the picture that the lens sees now, or would see this many millimetres further right. */
  shoot: (camera: Camera, flash: boolean, aside?: number) => Promise<HTMLCanvasElement | null>;
} = { shoot: async () => null };

/** One soft pulse, and never more than three in a second, whoever asks. Reports whether it fired. */
let last = -1e9;
export function flash(from: GadgetId, now = performance.now()) {
  if (now - last < 340) return false;
  last = now;
  emit('flash', { from });
  return true;
}
