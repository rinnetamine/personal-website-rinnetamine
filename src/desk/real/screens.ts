import * as ds3 from '../devices/ds3';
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

/** The screens by the name of their part in the model: whose they are, their size in dots, how many of those make one drawing unit, and how often they move. */
export const SCREENS: Record<string, { device: string; w: number; h: number; k: number; fps: number; draw: Draw }> = {
  'screen-flipper': { device: 'flipper', w: 512, h: 256, k: 4, fps: 15, draw: (g, t) => flipper.draw(g, get(), t * 1000) },
  'screen-switch': { device: 'switch', w: 1280, h: 720, k: 2, fps: 20, draw: home },
  'screen-psp': { device: 'psp', w: 960, h: 544, k: 2, fps: 30, draw: (g, t) => psp.draw(g, get(), t * 1000) },
  'screen-3ds-top': { device: '3ds', w: 800, h: 480, k: 2, fps: 30, draw: (g, t) => ds3.drawTop(g, get(), t * 1000) },
  'screen-3ds-low': { device: '3ds', w: 640, h: 480, k: 2, fps: 30, draw: (g, t) => ds3.drawLow(g, get(), t * 1000) },
};
