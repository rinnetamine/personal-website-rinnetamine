/** Pictures that the two cameras took. They live here and not in the state, which only knows their numbers. */
import type { Clip } from './store';

export const photos = new Map<number, HTMLCanvasElement>();
interface Reel { frames: { at: number; picture: HTMLCanvasElement }[]; sounds: Tape }
/** Sounds of a clip: when, in seconds, and how to make each again. */
export type Tape = [at: number, again: () => void][];
export const reels = new Map<number, Reel>();

export const LONGEST = 6, CLIPS = 4, PHOTOS = 12;
const EVERY = 0.095;

let ids = 0;
export const newId = () => ++ids;
/** Tests and reloads never share numbers, so nothing has to be reset. */
export const keep = (picture: HTMLCanvasElement) => { const id = newId(); photos.set(id, picture); return id; };

/** The frame that belongs to a moment of a clip. */
export function frameAt(id: number, seconds: number) {
  const frames = reels.get(id)?.frames;
  if (!frames?.length) return null;
  let found = frames[0];
  for (const frame of frames) if (frame.at <= seconds) found = frame;
  return found.picture;
}

/** The two frames around a moment, and how far it is from the first to the second, for a clip that runs slower than it was filmed. */
export function between(id: number, seconds: number): [HTMLCanvasElement, HTMLCanvasElement, number] | null {
  const frames = reels.get(id)?.frames;
  if (!frames?.length) return null;
  const next = frames.findIndex((frame) => frame.at > seconds), b = frames[next < 0 ? frames.length - 1 : next], a = next > 0 ? frames[next - 1] : b;
  return [a.picture, b.picture, a === b ? 0 : (seconds - a.at) / (b.at - a.at)];
}

const copy = (from: HTMLCanvasElement, width: number) => {
  const to = Object.assign(document.createElement('canvas'), { width, height: Math.round((width * from.height) / from.width) });
  to.getContext('2d')!.drawImage(from, 0, 0, to.width, to.height);
  return to;
};

/** A clip that is being recorded. */
export class Recording {
  readonly id = newId();
  private readonly from = performance.now();
  private last = -1;
  private freeze: { until: number; picture: HTMLCanvasElement } | null = null;
  private white = 0;
  readonly cuts: number[] = [];
  readonly sounds: Tape = [];
  constructor() { reels.set(this.id, { frames: [], sounds: this.sounds }); }
  get seconds() { return (performance.now() - this.from) / 1000; }
  add(live: HTMLCanvasElement) {
    const at = this.seconds;
    if (at - this.last < EVERY || at > LONGEST) return;
    this.last = at;
    const picture = copy(this.freeze && at < this.freeze.until ? this.freeze.picture : live, 480);
    if (at < this.white) { const g = picture.getContext('2d')!; g.fillStyle = `rgba(255,255,255,${Math.min(0.92, (this.white - at) * 4)})`; g.fillRect(0, 0, picture.width, picture.height); }
    reels.get(this.id)!.frames.push({ at, picture });
  }
  /** A flash whites the clip out and cuts it there. */
  cut() { this.cuts.push(this.seconds); this.white = this.seconds + 0.35; }
  /** A photo stands still in the clip for a moment. */
  still(picture: HTMLCanvasElement) { this.freeze = { until: this.seconds + 0.9, picture }; }
  done(): Clip { return { id: this.id, seconds: Math.max(0.3, Math.min(LONGEST, this.seconds)), cuts: this.cuts }; }
}

/** Puts a clip on a full card in place of the oldest one. */
export const addClip = (clips: Clip[], clip: Clip) => {
  clips.slice(0, Math.max(0, clips.length + 1 - CLIPS)).forEach(({ id }) => reels.delete(id));
  return [...clips, clip].slice(-CLIPS);
};
export const addPhoto = (all: number[], id: number) => {
  all.slice(0, Math.max(0, all.length + 1 - PHOTOS)).forEach((old) => photos.delete(old));
  return [...all, id].slice(-PHOTOS);
};

/** Fills a rectangle with a picture, cut to fit. */
export function cover(g: CanvasRenderingContext2D, picture: HTMLCanvasElement, x: number, y: number, w: number, h: number) {
  const k = Math.max(w / picture.width, h / picture.height), sw = w / k, sh = h / k;
  g.drawImage(picture, (picture.width - sw) / 2, (picture.height - sh) / 2, sw, sh, x, y, w, h);
}

/** A clip made from one picture: the camera moves across it and draws back. */
export function panned(picture: HTMLCanvasElement): Clip {
  const id = newId(), seconds = 4, n = 28;
  const frames = Array.from({ length: n }, (_, i) => {
    const t = i / (n - 1), ease = t * t * (3 - 2 * t), w = picture.width * (0.45 + 0.55 * ease), h = (w * 9) / 16, to = Object.assign(document.createElement('canvas'), { width: 480, height: 270 });
    to.getContext('2d')!.drawImage(picture, (picture.width - w) * (0.15 + 0.5 * ease), (picture.height - h) * 0.6, w, h, 0, 0, 480, 270);
    return { at: (i * seconds) / n, picture: to };
  });
  reels.set(id, { frames, sounds: [] });
  return { id, seconds, cuts: [] };
}
