/** The 20-second OCTA Coach drive. Pure state in, state out, so it can be tested without a screen. */
export const TRIP = 20;
export const MAX_SPEED = 90;
const LIMITS: [from: number, limit: number][] = [[0, 50], [6, 30], [11, 80], [16, 50]];
/** Seconds between a sign appearing on the horizon and passing the car. */
export const SIGN_LEAD = 2.8;

export type Fault = 'brake' | 'accel' | 'fast' | 'slow';
export interface Trip { t: number; speed: number; distance: number; score: number; faults: Fault[]; done: boolean }

export const newTrip = (): Trip => ({ t: 0, speed: 0, distance: 0, score: 100, faults: [], done: false });
export const limitAt = (t: number) => LIMITS.filter(([from]) => from <= t).at(-1)![1];

/** The next sign on the road: its limit and how close it is, 0 on the horizon to 1 at the car. */
export function signAt(t: number) {
  const next = LIMITS.find(([from]) => from > t && from - t <= SIGN_LEAD);
  return next ? { limit: next[1], near: 1 - (next[0] - t) / SIGN_LEAD } : null;
}

/** `dial` is the speed asked for. The further it sits from the real speed, the harder the car reacts. */
export function drive(s: Trip, dial: number, dt: number): Trip {
  if (s.done) return s;
  const change = Math.max(-75, Math.min(55, (dial - s.speed) * 1.8));
  const speed = Math.max(0, s.speed + change * dt);
  const limit = limitAt(s.t);
  const faults: Fault[] = [];
  let loss = 0;
  if (change < -32) { faults.push('brake'); loss += (-change - 20) * 0.55; }
  if (change > 26) { faults.push('accel'); loss += (change - 14) * 0.55; }
  if (speed > limit + 4) { faults.push('fast'); loss += 5; }
  // Four seconds to pull away, and time to gather speed again after a slow zone.
  if (s.t > 4 && speed < limit - 25 && limitAt(s.t - 3) === limit) { faults.push('slow'); loss += 4; }
  const t = s.t + dt;
  return { t: Math.min(t, TRIP), speed, distance: s.distance + speed * dt, score: Math.max(0, s.score - loss * dt), faults, done: t >= TRIP };
}
