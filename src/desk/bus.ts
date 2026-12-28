/** What devices tell each other. Every pair listens here, so no device has to know another one. */
import type { GadgetId } from './store';

export type Camera = 'camcorder' | 'cybershot';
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

/** What the 3D scene does for the two cameras. */
export const eyes: {
  /** Takes the picture that the lens sees now. */
  shoot: (camera: Camera, flash: boolean) => Promise<HTMLCanvasElement | null>;
} = { shoot: async () => null };

/** One soft pulse, and never more than three in a second, whoever asks. Reports whether it fired. */
let last = -1e9;
export function flash(from: GadgetId, now = performance.now()) {
  if (now - last < 340) return false;
  last = now;
  emit('flash', { from });
  return true;
}
