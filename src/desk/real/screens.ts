import * as flipper from '../devices/flipper';
import * as psp from '../devices/psp';
import { get } from '../store';

/** What the screens show, apart from the two cameras'. Everything on them is drawn here; `t` is the time in seconds. */
type Draw = (g: CanvasRenderingContext2D, t: number) => void;

// ---- Switch Lite ----

/** Home screen idea of my own: five tiles, a status line, a row of round tools. */
function home(g: CanvasRenderingContext2D, t: number) {
  g.fillStyle = '#ececee'; g.fillRect(0, 0, 640, 360);
  const now = new Date();
  g.fillStyle = '#34363a'; g.font = '600 15px Inter, sans-serif'; g.textAlign = 'right'; g.textBaseline = 'middle';
  g.fillText(`${now.getHours()}:${String(now.getMinutes()).padStart(2, '0')}`, 548, 32);
  g.strokeStyle = '#34363a'; g.lineWidth = 2; g.strokeRect(592, 25, 24, 13); g.fillRect(617, 29, 3, 5); g.fillRect(595, 28, 15, 7);
  for (let i = 0; i < 3; i++) { g.beginPath(); g.arc(571, 39, 4 + i * 5, -2.350, -0.8); g.stroke(); }
  g.beginPath(); g.arc(42, 32, 16, 0, 7); g.fillStyle = '#f77072'; g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(42, 27, 5.5, 0, 7); g.fill(); g.beginPath(); g.arc(42, 43, 9.500, Math.PI, 0); g.fill();
  const tile = (i: number, paint: (s: number) => void) => { const x = 46 + i * 148, y = 104; g.save(); g.beginPath(); g.rect(x, y, 138, 138); g.clip(); g.translate(x, y); paint(138); g.restore(); };
  tile(0, () => { // hills and a kite
    g.fillStyle = '#7cc6d6'; g.fillRect(0, 0, 138, 138); g.fillStyle = '#f7e08a'; g.beginPath(); g.arc(106, 32, 15, 0, 7); g.fill();
    g.fillStyle = '#4f9d69'; g.beginPath(); g.ellipse(34, 140, 80, 50, 0, 0, 7); g.fill(); g.fillStyle = '#357a52'; g.beginPath(); g.ellipse(120, 146, 70, 42, 0, 0, 7); g.fill();
    const y = 50 + Math.sin(t * 1.5) * 5; g.fillStyle = '#ef5d60'; g.beginPath(); g.moveTo(50, y - 20); g.lineTo(65, y); g.lineTo(50, y + 24); g.lineTo(35, y); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(50, y + 24); g.quadraticCurveTo(70, 100, 60, 138); g.stroke();
  });
  tile(1, () => { g.fillStyle = '#2b2d5b'; g.fillRect(0, 0, 138, 138); ['#ffd35c', '#ef5d60', '#5fc6b4', '#f3f1ea'].forEach((c, i) => { g.fillStyle = c; for (let j = 0; j < 4; j++) if ((i * 3 + j * 5) % 7 < 4) g.fillRect(17 + j * 27, 17 + i * 27, 24, 24); }); });
  tile(2, () => { g.fillStyle = '#f1b24a'; g.fillRect(0, 0, 138, 138); g.strokeStyle = '#5a2a1c'; g.lineWidth = 9; g.beginPath(); g.moveTo(20, 118); g.bezierCurveTo(24, 20, 70, 130, 118, 24); g.stroke(); g.fillStyle = '#5a2a1c'; g.beginPath(); g.arc(118, 24, 11, 0, 7); g.fill(); });
  tile(3, () => { g.fillStyle = '#d8dadd'; g.fillRect(0, 0, 138, 138); g.strokeStyle = '#c4c7cb'; g.lineWidth = 3; g.strokeRect(20, 20, 98, 98); });
  g.strokeStyle = `rgba(35,170,190,${0.65 + 0.35 * Math.sin(t * 4)})`; g.lineWidth = 5; g.strokeRect(41, 99, 148, 148);
  g.fillStyle = '#178a9c'; g.font = '600 18px Inter, sans-serif'; g.textAlign = 'left'; g.fillText('kite weather', 46, 82);
  ['#ef5d60', '#f1b24a', '#5fc6b4', '#5b7fd1', '#8b8f95', '#8b8f95'].forEach((c, i) => {
    const x = 170 + i * 60; g.fillStyle = '#fff'; g.beginPath(); g.arc(x, 288, 21, 0, 7); g.fill(); g.strokeStyle = c; g.lineWidth = 3; g.beginPath();
    if (i === 0) { g.rect(x - 8, 280, 16, 12); g.moveTo(x - 4, 297); g.lineTo(x + 4, 297); } else if (i === 1) { g.moveTo(x - 9, 283); g.lineTo(x + 9, 283); g.lineTo(x + 6, 297); g.lineTo(x - 6, 297); g.closePath(); }
    else if (i === 2) { g.rect(x - 9, 281, 18, 14); g.moveTo(x - 7, 293); g.lineTo(x, 286); g.lineTo(x + 7, 293); } else if (i === 3) { g.roundRect(x - 11, 282, 22, 12, 6); } else if (i === 4) { g.arc(x, 288, 6, 0, 7); g.moveTo(x, 278); g.lineTo(x, 282); g.moveTo(x, 294); g.lineTo(x, 298); g.moveTo(x - 10, 288); g.lineTo(x - 6, 288); g.moveTo(x + 6, 288); g.lineTo(x + 10, 288); } else { g.arc(x, 289, 8, -0.900, 4); g.moveTo(x, 278); g.lineTo(x, 288); }
    g.stroke();
  });
  g.strokeStyle = '#c9cbcf'; g.lineWidth = 1; g.beginPath(); g.moveTo(24, 326); g.lineTo(616, 326); g.stroke();
  g.fillStyle = '#34363a'; g.font = '600 13px Inter, sans-serif'; g.textAlign = 'right'; g.fillText('start', 612, 343); g.beginPath(); g.arc(566, 343, 8, 0, 7); g.fill(); g.fillStyle = '#ececee'; g.textAlign = 'center'; g.font = '600 10px Inter, sans-serif'; g.fillText('A', 566, 343.5);
}

// ---- 3DS ----

/** Upper screen: a paper boat on a slow sea, with depth layers. */
function sea(g: CanvasRenderingContext2D, t: number) {
  const sky = g.createLinearGradient(0, 0, 0, 240); sky.addColorStop(0, '#1d3b6b'); sky.addColorStop(0.7, '#e39a78'); sky.addColorStop(1, '#f3c58f'); g.fillStyle = sky; g.fillRect(0, 0, 400, 240);
  g.fillStyle = '#ffe9bd'; g.beginPath(); g.arc(292, 128, 24, 0, 7); g.fill();
  ['#6f7fa8', '#46618f', '#27426e', '#152a4b'].forEach((c, k) => {
    if (k === 2) { const y = 148 + Math.sin(t) * 3; g.save(); g.translate(150, y); g.rotate(Math.sin(t * 1.1) * 0.06); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(-46, 0); g.lineTo(46, 0); g.lineTo(28, 24); g.lineTo(-28, 24); g.fill(); g.fillStyle = '#d9dfe8'; g.beginPath(); g.moveTo(0, -46); g.lineTo(24, 0); g.lineTo(-24, 0); g.fill(); g.fillStyle = '#f4f6f9'; g.beginPath(); g.moveTo(0, -46); g.lineTo(0, 0); g.lineTo(-24, 0); g.fill(); g.restore(); }
    g.fillStyle = c; g.beginPath(); g.moveTo(0, 240); for (let x = 0; x <= 400; x += 8) g.lineTo(x, 146 + k * 18 + Math.sin(x / (34 + k * 9) + t * (0.500 + k * 0.300)) * (3 + k * 1.500)); g.lineTo(400, 240); g.fill();
  });
  g.fillStyle = 'rgba(0,0,0,.4)'; g.fillRect(0, 0, 400, 20); g.fillStyle = '#fff'; g.font = '600 12px Inter, sans-serif'; g.textBaseline = 'middle';
  const now = new Date(); g.textAlign = 'right'; g.fillText(`${now.getDate()}/${now.getMonth() + 1}  ${now.getHours()}:${String(now.getMinutes()).padStart(2, '0')}`, 362, 11); g.strokeStyle = '#fff'; g.strokeRect(370.500, 5.500, 20, 10); g.fillRect(373, 8, 11, 5);
  g.fillStyle = '#fff'; g.textAlign = 'left'; for (let i = 0; i < 3; i++) g.fillRect(8 + i * 5, 14 - i * 4, 3, 2 + i * 4);
}
const TILES = ['#e86b5a', '#f0b24b', '#59b39c', '#5a86cf', '#a274c4', '#d67aa2', '#7a8791', '#e8e4da', '#4b5a86', '#c9783f', '#6fae57', '#3f8fa8'];
function grid(g: CanvasRenderingContext2D, t: number) {
  g.fillStyle = '#e9ebee'; g.fillRect(0, 0, 320, 240); g.fillStyle = '#d7dbe0'; for (let y = 0; y < 240; y += 6) g.fillRect(0, y, 320, 1);
  TILES.forEach((c, i) => {
    const x = 22 + (i % 4) * 72, y = 28 + Math.floor(i / 4) * 62;
    g.fillStyle = '#fff'; g.beginPath(); g.roundRect(x, y, 58, 52, 9); g.fill(); g.strokeStyle = '#b9bfc7'; g.lineWidth = 1; g.stroke(); g.fillStyle = c; g.beginPath(); g.roundRect(x + 8, y + 5, 42, 42, 7); g.fill();
    g.fillStyle = 'rgba(255,255,255,.88)'; g.beginPath(); if (i % 4 === 0) g.arc(x + 29, y + 26, 11, 0, 7); else if (i % 4 === 1) g.rect(x + 19, y + 17, 20, 18); else if (i % 4 === 2) { g.moveTo(x + 29, y + 13); g.lineTo(x + 41, y + 37); g.lineTo(x + 17, y + 37); } else { g.rect(x + 17, y + 23, 24, 6); g.rect(x + 26, y + 14, 6, 24); } g.fill();
  });
  g.strokeStyle = '#2aa7c9'; g.lineWidth = 3 + Math.sin(t * 5); g.beginPath(); g.roundRect(19, 25, 64, 58, 11); g.stroke();
  g.fillStyle = '#3b4149'; g.fillRect(0, 216, 320, 24); g.fillStyle = '#fff'; g.font = '600 13px Inter, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('open', 160, 229); g.fillStyle = '#3b4149'; g.fillRect(0, 0, 320, 18);
  g.fillStyle = '#8f97a1'; for (let i = 0; i < 4; i++) g.fillRect(12 + i * 16, 5, 9, 8);
}

/** The screens by the name of their part in the model: whose they are, their size in dots, how many of those make one drawing unit, and how often they move. */
export const SCREENS: Record<string, { device: string; w: number; h: number; k: number; fps: number; draw: Draw }> = {
  'screen-flipper': { device: 'flipper', w: 512, h: 256, k: 4, fps: 15, draw: (g, t) => flipper.draw(g, get(), t * 1000) },
  'screen-switch': { device: 'switch', w: 1280, h: 720, k: 2, fps: 20, draw: home },
  'screen-psp': { device: 'psp', w: 960, h: 544, k: 2, fps: 30, draw: (g, t) => psp.draw(g, get(), t * 1000) },
  'screen-3ds-top': { device: '3ds', w: 800, h: 480, k: 2, fps: 20, draw: sea },
  'screen-3ds-low': { device: '3ds', w: 640, h: 480, k: 2, fps: 20, draw: grid },
};
