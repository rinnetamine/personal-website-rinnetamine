/** What the Switch Lite shows in its games and books. Fetched when the first of them is opened. */
import { gaze } from '../bus';
import { photos } from '../film';
import { type DeskState } from '../store';
import * as gapball from './gapball';
import * as kite from './kite';
import * as steps from './steps';
import { CAST, heroes, THEMES, type } from './switch';

type G = CanvasRenderingContext2D;
export { gapball, kite, steps };
/** The wind follows the device in hand as it tilts. On the desk there is a light breeze of its own. */
const wind = (s: DeskState, now: number) => (s.held === 'switch' || s.held === '3ds' ? gaze.x : gaze.still ? 0 : Math.sin(now / 2600) * 0.35);
export const blow = (s: DeskState, now: number) => kite.tick(now, wind(s, now));

const heart = (g: G, x: number, y: number, full: boolean) => { g.beginPath(); g.moveTo(x, y + 6); g.bezierCurveTo(x - 11, y - 2, x - 6, y - 10, x, y - 4); g.bezierCurveTo(x + 6, y - 10, x + 11, y - 2, x, y + 6); g.fillStyle = full ? '#ef5d60' : 'rgba(255,255,255,.35)'; g.fill(); };
/** The line above the game, and what it has to say. Also used by the 3DS. */
export function report(g: G, s: DeskState, w: number, h: number) {
  const { hearts, feathers, pocket, end, paused, level, film, drive, over } = s.lite, all = kite.standing().level;
  g.fillStyle = 'rgba(20,18,34,.55)'; g.fillRect(0, 0, w, 24);
  for (let i = 0; i < 3; i++) heart(g, 16 + i * 20, 12, i < hearts);
  type(g, `${feathers} of ${all.feathers.length} feathers`, 80, 13, 12.5); type(g, film === null ? `${level + 1}  ${all.name}` : all.name, w - 12, 13, 12.5, 'right');
  if (pocket) { kite.item(g, pocket, w / 2, 13, 10); type(g, 'X', w / 2 + 20, 13, 12.5); }
  const [big, small] = end === 'won' ? [film === null && level === kite.LEVELS.length - 1 ? 'the mill turns, and that was the last level' : 'the mill turns', film === null ? 'A: next level' : 'A: once more'] : end === 'lost' ? ['blown away', 'A: try again'] : paused ? ['paused', 'plus: go on'] : ['', ''];
  if (big) { g.fillStyle = 'rgba(20,18,34,.7)'; g.fillRect(0, h * 0.38, w, 62); type(g, big, w / 2, h * 0.38 + 22, 20, 'center'); type(g, small, w / 2, h * 0.38 + 46, 13, 'center', '#ffd35c'); }
  else if (!drive && s.held) type(g, 'it plays by itself. press left, right or A to take over', w / 2, h - 14, 12.5, 'center');
  if (over && w > 500) { g.fillStyle = 'rgba(20,18,34,.6)'; g.fillRect(0, h - 28, w, 28); type(g, 'the hero is on the 3DS now', w / 2, h - 13, 14, 'center'); }
}
function kitePage(g: G, s: DeskState, now: number) {
  blow(s, now);
  g.save(); g.scale(1.5, 1.5); kite.draw(g, 640 / 1.5, false, s.lite.far); g.restore();
  report(g, s, 640, 360);
  if (s.held === 'switch') { g.globalAlpha = 0.35; g.strokeStyle = '#fff'; g.lineWidth = 3; g.lineCap = 'round'; for (const [x, d] of [[46, -1], [138, 1]]) { g.beginPath(); g.moveTo(x - d * 6, 316); g.lineTo(x + d * 6, 326); g.lineTo(x - d * 6, 336); g.stroke(); } g.beginPath(); g.arc(566, 316, 24, 0, 7); g.moveTo(556, 320); g.lineTo(566, 308); g.lineTo(576, 320); g.stroke(); g.globalAlpha = 1; }
}
function heroPage(g: G, s: DeskState, now: number) {
  const all = heroes(s), { hero } = s.lite, [, soft] = THEMES[s.lite.theme], first = Math.max(0, Math.min(all.length - 5, hero - 2));
  g.fillStyle = '#ececee'; g.fillRect(0, 0, 640, 360); type(g, 'hero book', 28, 34, 20, 'left', '#34363a'); type(g, 'who walks over kite hill', 612, 34, 13, 'right', '#6b6e75');
  all.slice(first, first + 5).forEach((name, i) => {
    const n = first + i, x = 26 + i * 120, chosen = n === hero;
    g.fillStyle = chosen ? soft : '#dfe1e5'; g.beginPath(); g.roundRect(x, 70, 108, 170, 10); g.fill(); if (chosen) { g.strokeStyle = '#178a9c'; g.lineWidth = 4; g.stroke(); }
    g.save(); g.translate(x + 54, 200 + (chosen && !gaze.still ? -Math.abs(Math.sin(now / 260)) * 8 : 0)); g.scale(4, 4); kite.figure(g, 0, 0, n, true); g.restore(); type(g, name, x + 54, 222, 12.5, 'center', '#34363a');
  });
  type(g, all.length > CAST.length ? 'X: throw this one away, if it came from a photo' : 'lay the Cyber-shot beside it: whatever you photograph comes in here', 320, 268, 13, 'center', '#6b6e75');
}
function albumPage(g: G, s: DeskState) {
  const { shots, at, sd } = s.lite, picture = photos.get(shots[at]);
  g.fillStyle = '#26272b'; g.fillRect(0, 0, 640, 360);
  if (picture && sd) { g.drawImage(picture, 80, 24, 480, 270); type(g, `${at + 1} of ${shots.length}`, 320, 308, 13, 'center', '#c9cbd0'); }
  else type(g, sd ? 'no pictures yet. the square key takes one of whatever is on the screen' : 'the microSD card is out', 320, 160, 15, 'center');
}
/** The Switch in small, with the key that was pressed last lit up. */
const SPOTS: Record<string, [x: number, y: number, r: number]> = {
  up: [109, 196, 9], down: [109, 232, 9], left: [91, 214, 9], right: [127, 214, 9], a: [533, 150, 11], b: [512, 171, 11], x: [512, 129, 11], y: [491, 150, 11], plus: [482, 104, 8], minus: [158, 104, 8], capture: [146, 262, 8], home: [494, 262, 9],
  'left stick': [110, 142, 20], 'right stick': [518, 218, 20], l: [110, 84, 11], zl: [110, 62, 11], r: [530, 84, 11], zr: [530, 62, 11],
};
function keysPage(g: G, s: DeskState) {
  const { tried, tries, left, right } = s.lite;
  g.fillStyle = '#ececee'; g.fillRect(0, 0, 640, 360); g.fillStyle = '#ef5d60'; g.beginPath(); g.roundRect(70, 92, 500, 190, 44); g.fill(); g.fillStyle = '#26272b'; g.beginPath(); g.roundRect(172, 106, 296, 162, 8); g.fill();
  for (const [name, [x, y, r]] of Object.entries(SPOTS)) { const lean = name === 'left stick' ? left : name === 'right stick' ? right : [0, 0]; g.fillStyle = name === tried ? '#ffd35c' : '#f3efe4'; g.beginPath(); g.arc(x + lean[0] * 9, y - lean[1] * 9, r, 0, 7); g.fill(); if (r > 15) { g.strokeStyle = '#34363a'; g.lineWidth = 2; g.stroke(); } }
  type(g, tried || 'press anything', 320, 178, 26, 'center'); if (tries > 1) type(g, `${tries} times`, 320, 206, 14, 'center', '#c9cbd0');
  type(g, 'it works. home: leave', 320, 310, 14, 'center', '#34363a');
}
export function draw(g: G, s: DeskState, now: number) {
  switch (s.lite.page) {
    case 'kite': kitePage(g, s, now); return;
    case 'beat': steps.draw(g, s, now); return;
    case 'ball': gapball.tick(s, now); gapball.draw(g, 640, 360, 0, s); return;
    case 'heroes': heroPage(g, s, now); return;
    case 'album': albumPage(g, s); return;
    case 'keys': keysPage(g, s);
  }
}
