/** The memory cards of the two cameras. While a camera lies beside the PSP, its card is a thing on the desk: it sticks out of the camera, lies on the desk, or sits in the PSP. */
import { emit, on } from './bus';
import { covers, free, MM } from './place';
import { deviceSound } from './audio';
import { clunk, tray } from './sounds';
import { get, set, setCam, setCyber, setPsp, subscribe, type CardId, type CardPlace } from './store';

export const CARDS: Record<CardId, { name: string; of: 'camcorder' | 'cybershot'; /** Width, length and thickness in millimetres. */ size: [number, number, number] }> = {
  video: { name: 'memory card of the camcorder', of: 'camcorder', size: [24, 32, 2.1] },
  duo: { name: 'Memory Stick Duo of the Cyber-shot', of: 'cybershot', size: [20, 31, 1.6] },
};
const IDS = Object.keys(CARDS) as CardId[];
const OUT = 13;
/** The cards that are things on the desk right now. */
const loose = new Set<CardId>();
export const isLoose = (id: CardId) => loose.has(id);

type Rect = [left: number, top: number, right: number, bottom: number];
const around = (id: CardId, x: number, y: number): Rect => { const [w, l] = CARDS[id].size, r = (Math.max(w, l) / 2) * MM; return [x - r, y - r, x + r, y + r]; };
const meet = (p: Rect, q: Rect, more = 0) => p[0] < q[2] + more && p[2] > q[0] - more && p[1] < q[3] + more && p[3] > q[1] - more;

/** Where a card is: its middle on the desk, how high above it in millimetres, and how it is turned, in degrees. */
export function spot(id: CardId): { x: number; y: number; z: number; turn: number } {
  const { cards, at } = get(), { of, size: [, length] } = CARDS[id], hidden = (length / 2 - OUT) * MM;
  if (cards[id].in === 'desk') return { x: cards[id].at[0], y: cards[id].at[1], z: 0, turn: 0 };
  // The slot of the PSP is in its left side.
  if (cards[id].in === 'psp') return { x: covers('psp')[0] + hidden, y: at.psp[1] - 9.4 * MM, z: 7.6, turn: 90 };
  // It looks out from under its camera, on a side where nothing covers it.
  const [l, t, r, b] = covers(of), [x, y] = at[of], ways = [{ x, y: b - hidden, turn: 180 }, { x: r - hidden, y, turn: -90 }, { x: l + hidden, y, turn: 90 }, { x, y: t + hidden, turn: 0 }];
  return { ...(ways.find((way) => free(around(id, way.x, way.y), [of])) ?? ways[0]), z: 0 };
}

/** The PSP's own Memory Stick waits outside while another card is in the slot. */
let own: { stick: boolean; stickDoor: boolean } | null = null;
let busy = false;
export function put(id: CardId, to: CardPlace, at = get().cards[id].at) {
  const cards = { ...get().cards }, from = cards[id].in;
  if (to === 'psp') for (const other of IDS) if (other !== id && cards[other].in === 'psp') cards[other] = { ...cards[other], in: 'home' };
  cards[id] = { in: to, at: to === 'desk' ? rest(id, at) : at };
  if (from === to && to !== 'desk') return;
  busy = true;
  const { stick, stickDoor } = get().psp, full = IDS.some((c) => cards[c].in === 'psp');
  set({ cards });
  setCam({ card: cards.video.in === 'home' }); setCyber({ card: cards.duo.in === 'home' });
  if (full && !own) { own = { stick, stickDoor }; setPsp({ stick: false, stickDoor: true }); } else if (!full && own) { setPsp(own); own = null; }
  emit('card', { id, to });
  if (from !== to) deviceSound(to === 'home' ? clunk : tray, 0.7, to === 'psp' ? 1.5 : 1.8);
  busy = false;
}
/** A free place for it on the desk, as near as possible. */
function rest(id: CardId, [x, y]: [number, number]): [number, number] {
  for (let n = 0; n < 4000; n++) {
    const far = Math.sqrt(n) * 9, px = x + Math.cos(n * 2.4) * far, py = y + Math.sin(n * 2.4) * far, here = around(id, px, py);
    if (free(here, []) && !IDS.some((other) => other !== id && loose.has(other) && get().cards[other].in === 'desk' && meet(here, around(other, ...get().cards[other].at)))) return [px, py];
  }
  return [x, y];
}
/** Lets go of a card here: in the PSP, back in its camera, or on the desk. */
export function letGo(id: CardId, x: number, y: number) {
  const here = around(id, x, y);
  put(id, meet(here, covers('psp'), 4 * MM) ? 'psp' : meet(here, covers(CARDS[id].of)) ? 'home' : 'desk', [x, y]);
  set({ carried: null });
}
/** A click or Enter: into the PSP, or from there back home. */
export const swap = (id: CardId) => put(id, get().cards[id].in === 'psp' ? 'home' : 'psp');
/** An arrow key moves it. It goes into the PSP or its camera when it gets there, and past anything else. */
export function step(id: CardId, dx: number, dy: number) {
  const { x, y } = spot(id), was = get().cards[id].in;
  for (let n = 1; n < 400; n++) {
    const px = x + dx * n, py = y + dy * n, here = around(id, px, py);
    if (was !== 'psp' && meet(here, covers('psp'))) { put(id, 'psp'); return; }
    if (was !== 'home' && meet(here, covers(CARDS[id].of))) { put(id, 'home'); return; }
    if (free(here, [])) { put(id, 'desk', [px, py]); return; }
  }
}

/** Makes a card loose for as long as a pair runs, and brings it home at the end. */
export function lend(id: CardId) {
  loose.add(id);
  busy = true; setCam(id === 'video' ? { card: true } : {}); setCyber(id === 'duo' ? { card: true } : {}); busy = false;
  const home = () => { put(id, 'home'); if (get().carried === id) set({ carried: null }); };
  let lay = get().at;
  const deaf = [
    on('hush', home),
    subscribe(() => {
      if (busy || get().carried === id) return;
      const { cards, camcorder, cybershot, psp, at, dragging } = get(), here = cards[id].in, inside = id === 'video' ? camcorder.card : cybershot.card;
      // Someone used the slot of the camera or of the PSP by hand.
      if (inside && here !== 'home') put(id, 'home');
      else if (!inside && here === 'home') { const { x, y } = spot(id); put(id, 'desk', [x, y]); } else if (here === 'psp' && psp.stick) { own = { stick: true, stickDoor: true }; put(id, 'desk', [covers('psp')[0] - 60, at.psp[1]]); }
      // A device that is put down on a card pushes it aside.
      else if (at !== lay && !dragging) { lay = at; if (here === 'desk') { const [x, y] = rest(id, cards[id].at); if (x !== cards[id].at[0] || y !== cards[id].at[1]) put(id, 'desk', [x, y]); } }
    }),
  ];
  return () => { deaf.forEach((end) => end()); home(); loose.delete(id); set({}); };
}
