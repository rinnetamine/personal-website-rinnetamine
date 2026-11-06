import type { Project } from '../data/projects';
import { drawArt } from './art';

export const SCREEN_W = 960;
export const SCREEN_H = 544;
export const SECTIONS = ['Overview', 'Screens', 'Tech'] as const;

export type ScreenMode = 'idle' | 'reading' | 'loaded' | 'home' | 'ejecting';

export interface ScreenState {
  mode: ScreenMode;
  project: Project | null;
  section: number;
  shot: number;
  /** Seconds since mount (for animation). */
  t: number;
  /** Seconds since the current mode started. */
  modeT: number;
  hover: string | null;
  /** Legend/action id that should flash as "pressed". */
  flash: string | null;
}

export interface Region {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

type Ctx = CanvasRenderingContext2D;
const FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';

export type SymbolKind = 'cross' | 'circle' | 'triangle' | 'square';
export const SYMBOL_COLORS: Record<SymbolKind, string> = {
  cross: '#7aa2ff',
  circle: '#ff6b7a',
  triangle: '#4ee0a8',
  square: '#f59ad8',
};

export function drawSymbol(ctx: Ctx, kind: SymbolKind, cx: number, cy: number, r: number, color = SYMBOL_COLORS[kind], lw = r * 0.28) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = lw;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  if (kind === 'cross') {
    ctx.moveTo(cx - r * 0.7, cy - r * 0.7);
    ctx.lineTo(cx + r * 0.7, cy + r * 0.7);
    ctx.moveTo(cx + r * 0.7, cy - r * 0.7);
    ctx.lineTo(cx - r * 0.7, cy + r * 0.7);
  } else if (kind === 'circle') {
    ctx.arc(cx, cy, r * 0.75, 0, Math.PI * 2);
  } else if (kind === 'triangle') {
    ctx.moveTo(cx, cy - r * 0.8);
    ctx.lineTo(cx + r * 0.8, cy + r * 0.6);
    ctx.lineTo(cx - r * 0.8, cy + r * 0.6);
    ctx.closePath();
  } else {
    ctx.rect(cx - r * 0.65, cy - r * 0.65, r * 1.3, r * 1.3);
  }
  ctx.stroke();
  ctx.restore();
}

function hexToRgb(hex: string) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function wrap(ctx: Ctx, text: string, maxW: number) {
  const words = text.split(' ');
  const lines: string[] = [];
  let line = '';
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (ctx.measureText(test).width > maxW && line) {
      lines.push(line);
      line = w;
    } else line = test;
  }
  if (line) lines.push(line);
  return lines;
}

function background(ctx: Ctx, s: ScreenState) {
  if (!s.project || s.mode === 'idle') {
    const g = ctx.createLinearGradient(0, 0, SCREEN_W, SCREEN_H);
    g.addColorStop(0, '#5a3d9a');
    g.addColorStop(0.5, '#7c52b8');
    g.addColorStop(1, '#9b4dca');
    ctx.fillStyle = g;
  } else {
    const base = hexToRgb(s.project.accent);
    const g = ctx.createLinearGradient(0, 0, SCREEN_W * 0.4, SCREEN_H);
    g.addColorStop(0, `rgb(${base[0] * 0.9 + 10},${base[1] * 0.9 + 20},${base[2] * 0.9 + 30})`);
    g.addColorStop(1, `rgb(${base[0] * 0.25},${base[1] * 0.25 + 6},${base[2] * 0.25 + 12})`);
    ctx.fillStyle = g;
  }
  ctx.fillRect(0, 0, SCREEN_W, SCREEN_H);

  // Classic PSP XMB dual silk ribbon waves (across middle and bottom like the reference photo)
  const ribbons = [
    { yBase: SCREEN_H * 0.43, amp: 28, freq: 0.0045, speed: 0.45, alpha: 0.22 },
    { yBase: SCREEN_H * 0.78, amp: 24, freq: 0.0052, speed: -0.38, alpha: 0.18 },
  ];
  ribbons.forEach((rb, i) => {
    ctx.beginPath();
    for (let x = 0; x <= SCREEN_W; x += 10) {
      const y = rb.yBase + Math.sin(x * rb.freq + s.t * rb.speed + i * 1.7) * rb.amp;
      x ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
    }
    for (let x = SCREEN_W; x >= 0; x -= 10) {
      const y = rb.yBase + 38 + Math.sin(x * rb.freq + s.t * rb.speed + i * 1.7 + 0.55) * (rb.amp * 0.85);
      ctx.lineTo(x, y);
    }
    ctx.closePath();
    const wg = ctx.createLinearGradient(0, rb.yBase - 30, 0, rb.yBase + 60);
    wg.addColorStop(0, `rgba(215, 240, 255, ${rb.alpha})`);
    wg.addColorStop(1, 'rgba(255, 255, 255, 0.02)');
    ctx.fillStyle = wg;
    ctx.fill();
    ctx.strokeStyle = 'rgba(235, 248, 255, 0.42)';
    ctx.lineWidth = 2;
    ctx.stroke();
  });
}

function statusBar(ctx: Ctx) {
  const now = new Date();
  const time = now.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit', hour12: true });
  const date = `${now.getMonth() + 1}/${now.getDate()}`;
  ctx.font = `600 22px ${FONT}`;
  ctx.fillStyle = 'rgba(255,255,255,0.95)';
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'right';
  ctx.fillText(`${date}  ${time}`, SCREEN_W - 82, 26);
  // segmented battery icon (like Sketchfab PSP screen)
  ctx.strokeStyle = 'rgba(255,255,255,0.95)';
  ctx.lineWidth = 2.2;
  ctx.strokeRect(SCREEN_W - 68, 16, 40, 20);
  ctx.fillStyle = 'rgba(255,255,255,0.95)';
  ctx.fillRect(SCREEN_W - 72, 21, 4, 10);
  for (let i = 0; i < 3; i++) {
    ctx.fillRect(SCREEN_W - 63 + i * 11, 20, 8, 12);
  }
  ctx.textAlign = 'left';
}

/** Simple line icons for the XMB category bar. */
function xmbIcon(ctx: Ctx, kind: number, cx: number, cy: number, s: number, alpha: number) {
  ctx.save();
  ctx.strokeStyle = `rgba(255,255,255,${alpha})`;
  ctx.fillStyle = `rgba(255,255,255,${alpha})`;
  ctx.lineWidth = s * 0.085;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  switch (kind) {
    case 0: // settings (solid toolbox with handle & clasp)
      ctx.roundRect(cx - s * 0.42, cy - s * 0.16, s * 0.84, s * 0.5, s * 0.07);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(cx - s * 0.16, cy - s * 0.16);
      ctx.lineTo(cx - s * 0.16, cy - s * 0.32);
      ctx.lineTo(cx + s * 0.16, cy - s * 0.32);
      ctx.lineTo(cx + s * 0.16, cy - s * 0.16);
      ctx.stroke();
      ctx.clearRect(cx - s * 0.42, cy - s * 0.01, s * 0.84, s * 0.05);
      break;
    case 1: // photo (camera body with lens circle)
      ctx.roundRect(cx - s * 0.42, cy - s * 0.24, s * 0.84, s * 0.56, s * 0.08);
      ctx.roundRect(cx - s * 0.16, cy - s * 0.36, s * 0.32, s * 0.16, s * 0.04);
      ctx.fill();
      ctx.globalCompositeOperation = 'destination-out';
      ctx.beginPath();
      ctx.arc(cx, cy + s * 0.04, s * 0.17, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalCompositeOperation = 'source-over';
      break;
    case 2: // music (beamed eighth notes)
      ctx.lineWidth = s * 0.1;
      ctx.moveTo(cx - s * 0.14, cy + s * 0.28);
      ctx.lineTo(cx - s * 0.14, cy - s * 0.32);
      ctx.lineTo(cx + s * 0.28, cy - s * 0.4);
      ctx.lineTo(cx + s * 0.28, cy + s * 0.2);
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(cx - s * 0.24, cy + s * 0.3, s * 0.13, s * 0.095, -0.35, 0, Math.PI * 2);
      ctx.ellipse(cx + s * 0.18, cy + s * 0.22, s * 0.13, s * 0.095, -0.35, 0, Math.PI * 2);
      ctx.fill();
      break;
    case 3: // video (film strip frame)
      ctx.rect(cx - s * 0.44, cy - s * 0.28, s * 0.88, s * 0.56);
      ctx.moveTo(cx - s * 0.22, cy - s * 0.28);
      ctx.lineTo(cx - s * 0.22, cy + s * 0.28);
      ctx.moveTo(cx + s * 0.22, cy - s * 0.28);
      ctx.lineTo(cx + s * 0.22, cy + s * 0.28);
      ctx.moveTo(cx - s * 0.44, cy);
      ctx.lineTo(cx - s * 0.22, cy);
      ctx.moveTo(cx + s * 0.22, cy);
      ctx.lineTo(cx + s * 0.44, cy);
      ctx.stroke();
      break;
    case 4: // game (solid controller silhouette)
      ctx.moveTo(cx - s * 0.28, cy - s * 0.18);
      ctx.lineTo(cx + s * 0.28, cy - s * 0.18);
      ctx.quadraticCurveTo(cx + s * 0.52, cy - s * 0.18, cx + s * 0.46, cy + s * 0.28);
      ctx.quadraticCurveTo(cx + s * 0.38, cy + s * 0.38, cx + s * 0.18, cy + s * 0.14);
      ctx.lineTo(cx - s * 0.18, cy + s * 0.14);
      ctx.quadraticCurveTo(cx - s * 0.38, cy + s * 0.38, cx - s * 0.46, cy + s * 0.28);
      ctx.quadraticCurveTo(cx - s * 0.52, cy - s * 0.18, cx - s * 0.28, cy - s * 0.18);
      ctx.fill();
      break;
    case 5: // network (globe with meridians)
      ctx.arc(cx, cy, s * 0.38, 0, Math.PI * 2);
      ctx.moveTo(cx - s * 0.38, cy);
      ctx.lineTo(cx + s * 0.38, cy);
      ctx.moveTo(cx, cy - s * 0.38);
      ctx.ellipse(cx, cy, s * 0.18, s * 0.38, 0, -Math.PI / 2, Math.PI * 1.5);
      ctx.stroke();
      break;
  }
  ctx.restore();
}

const XMB_LABELS = ['Settings', 'Photo', 'Music', 'Video', 'Game', 'Network'];

function xmbBar(ctx: Ctx, s: ScreenState, selected = 4, compact = false) {
  const y = compact ? 70 : 110;
  const gap = compact ? 62 : 112;
  const x0 = compact ? 60 : 120;
  for (let i = 0; i < 6; i++) {
    const sel = i === selected;
    const size = compact ? (sel ? 38 : 30) : sel ? 70 : 52;
    const x = x0 + i * gap + (sel && !compact ? 0 : 0);
    xmbIcon(ctx, i, x, y, size, compact ? (sel ? 0.95 : 0.4) : sel ? 1 : 0.55);
    if (sel && !compact) {
      ctx.font = `600 20px ${FONT}`;
      ctx.fillStyle = 'rgba(255,255,255,0.95)';
      ctx.textAlign = 'center';
      ctx.fillText(XMB_LABELS[i], x, y + 58);
      ctx.textAlign = 'left';
    }
  }
}

function discIcon(ctx: Ctx, cx: number, cy: number, r: number, color: string, spin = 0) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(spin);
  ctx.strokeStyle = color;
  ctx.lineWidth = r * 0.12;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.3, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.65, -0.4, 0.9);
  ctx.stroke();
  ctx.restore();
}

function legend(ctx: Ctx, s: ScreenState, regions: Region[], items: { id: string; kind: SymbolKind; label: string }[]) {
  ctx.fillStyle = 'rgba(0,0,0,0.38)';
  ctx.fillRect(0, SCREEN_H - 58, SCREEN_W, 58);
  ctx.fillStyle = 'rgba(255,255,255,0.15)';
  ctx.fillRect(0, SCREEN_H - 58, SCREEN_W, 1.5);

  ctx.font = `600 21px ${FONT}`;
  ctx.textBaseline = 'middle';
  let x = SCREEN_W - 24;
  const cy = SCREEN_H - 29;
  // lay out right-to-left
  const laid = [...items].reverse().map((it) => {
    const w = ctx.measureText(it.label).width + 52;
    x -= w;
    const r = { id: it.id, x, y: SCREEN_H - 52, w: w - 10, h: 46 };
    x -= 14;
    return { it, r };
  });
  laid.forEach(({ it, r }) => {
    const hot = s.hover === it.id || s.flash === it.id;
    ctx.fillStyle = hot ? 'rgba(255,255,255,0.22)' : 'rgba(255,255,255,0.06)';
    ctx.beginPath();
    ctx.roundRect(r.x, r.y, r.w, r.h, 23);
    ctx.fill();
    if (hot) {
      ctx.strokeStyle = 'rgba(255,255,255,0.6)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
    drawSymbol(ctx, it.kind, r.x + 24, cy, 12);
    ctx.fillStyle = '#fff';
    ctx.textAlign = 'left';
    ctx.fillText(it.label, r.x + 44, cy + 1);
    regions.push(r);
  });
  return x;
}

function drawIdle(ctx: Ctx, s: ScreenState, regions: Region[]) {
  xmbBar(ctx, s, 4, false);
  // vertical list under "Game" (matching the Sketchfab XMB layout with horizontal divider rule)
  const x = 120 + 4 * 112;
  const pulse = 0.55 + 0.45 * Math.sin(s.t * 2.4);

  discIcon(ctx, x, 232, 28, `rgba(255,255,255,${0.65 + pulse * 0.35})`, s.t * 0.5);
  ctx.textAlign = 'left';
  ctx.font = `600 24px ${FONT}`;
  ctx.fillStyle = '#fff';
  ctx.fillText('UMD™', x + 48, 224);
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.fillRect(x + 48, 234, SCREEN_W - (x + 48), 2);
  ctx.font = `500 18px ${FONT}`;
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.fillText('No disc inserted', x + 48, 258);

  // Memory Stick card icon below UMD
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.beginPath();
  ctx.roundRect(x - 22, 294, 44, 30, 4);
  ctx.fill();
  ctx.font = `600 22px ${FONT}`;
  ctx.fillText('Memory Stick™', x + 48, 308);
  ctx.font = `400 17px ${FONT}`;
  ctx.fillStyle = 'rgba(255,255,255,0.78)';
  ctx.fillText('Free Space 43 MB · 5 Projects', x + 48, 332);

  // prompt
  ctx.textAlign = 'center';
  ctx.font = `600 23px ${FONT}`;
  ctx.fillStyle = `rgba(255,255,255,${0.65 + pulse * 0.35})`;
  ctx.shadowColor = 'rgba(0,0,0,0.45)';
  ctx.shadowBlur = 8;
  ctx.fillText('Insert a UMD disc from the binder to inspect project', SCREEN_W / 2, 438);
  ctx.shadowBlur = 0;
  ctx.textAlign = 'left';
  legend(ctx, s, regions, [{ id: 'hint', kind: 'cross', label: 'Click or drag a disc' }]);
  regions.length = 0; // hint pill is not actionable
}

function drawReading(ctx: Ctx, s: ScreenState, label: string) {
  xmbBar(ctx, s, 4, true);
  const color = s.project?.color ?? '#fff';
  discIcon(ctx, SCREEN_W / 2, SCREEN_H / 2 - 30, 56, color, s.t * 6);
  ctx.textAlign = 'center';
  ctx.font = `600 30px ${FONT}`;
  ctx.fillStyle = '#fff';
  ctx.fillText(label, SCREEN_W / 2, SCREEN_H / 2 + 70);
  if (s.project) {
    ctx.font = `400 20px ${FONT}`;
    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    ctx.fillText(s.project.title, SCREEN_W / 2, SCREEN_H / 2 + 104);
  }
  // progress dots
  for (let i = 0; i < 3; i++) {
    const a = 0.3 + 0.7 * Math.max(0, Math.sin(s.t * 6 - i * 0.8));
    ctx.fillStyle = `rgba(255,255,255,${a})`;
    ctx.beginPath();
    ctx.arc(SCREEN_W / 2 - 20 + i * 20, SCREEN_H / 2 + 140, 5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.textAlign = 'left';
}

function drawHome(ctx: Ctx, s: ScreenState, regions: Region[]) {
  const p = s.project!;
  xmbBar(ctx, s);
  const x = 120 + 4 * 112;
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  ctx.beginPath();
  ctx.roundRect(x - 50, 196, 400, 74, 10);
  ctx.fill();
  drawArt(ctx, p, x - 42, 204, 104, 58, 0, s.t);
  ctx.font = `600 24px ${FONT}`;
  ctx.fillStyle = '#fff';
  ctx.fillText(p.title, x + 76, 225);
  ctx.font = `400 17px ${FONT}`;
  ctx.fillStyle = 'rgba(255,255,255,0.7)';
  ctx.fillText(`UMD™ · ${p.category}`, x + 76, 250);
  regions.push({ id: 'start', x: x - 50, y: 196, w: 400, h: 74 });

  const now = new Date();
  ctx.font = `200 92px ${FONT}`;
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.fillText(now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false }), 60, 270);
  legend(ctx, s, regions, [
    { id: 'start', kind: 'cross', label: 'Open Project' },
    { id: 'eject', kind: 'circle', label: 'Eject Disc' },
  ]);
}

function badge(ctx: Ctx, text: string, x: number, y: number, color: string, size = 18) {
  ctx.font = `600 ${size}px ${FONT}`;
  const w = ctx.measureText(text).width + size * 1.4;
  const h = size * 1.8;
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, h / 2);
  ctx.fill();
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#fff';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x + size * 0.7, y + h / 2 + 1);
  return w;
}

function drawLoaded(ctx: Ctx, s: ScreenState, regions: Region[]) {
  const p = s.project!;
  const fade = Math.min(1, s.modeT / 0.4);
  ctx.globalAlpha = fade;

  xmbBar(ctx, s, 4, true);

  // section tabs
  ctx.font = `600 19px ${FONT}`;
  ctx.textBaseline = 'middle';
  let tx = SCREEN_W - 40;
  const tabs = SECTIONS.map((name, i) => ({ name, i })).reverse();
  tabs.forEach(({ name, i }) => {
    const w = ctx.measureText(name.toUpperCase()).width + 28;
    tx -= w;
    const active = s.section === i;
    const hot = s.hover === `sec-${i}`;
    if (active || hot) {
      ctx.fillStyle = active ? 'rgba(255,255,255,0.2)' : 'rgba(255,255,255,0.1)';
      ctx.beginPath();
      ctx.roundRect(tx, 54, w, 34, 17);
      ctx.fill();
    }
    ctx.fillStyle = active ? '#fff' : 'rgba(255,255,255,0.6)';
    ctx.fillText(name.toUpperCase(), tx + 14, 72);
    regions.push({ id: `sec-${i}`, x: tx, y: 50, w, h: 42 });
    tx -= 6;
  });

  // Title & category
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#fff';
  ctx.font = `700 40px ${FONT}`;
  ctx.fillText(p.title, 40, 140);
  const tw = ctx.measureText(p.title).width;
  ctx.fillStyle = p.color;
  ctx.beginPath();
  ctx.arc(40 + tw + 22, 127, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.font = `500 19px ${FONT}`;
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.fillText(`${p.category} · ${p.year}`, 40 + tw + 38, 134);

  if (s.section === 0) {
    // thumbnail
    const ax = 40;
    const ay = 162;
    const aw = 400;
    const ah = 225;
    ctx.shadowColor = p.color;
    ctx.shadowBlur = 24;
    ctx.fillStyle = '#000';
    ctx.fillRect(ax, ay, aw, ah);
    ctx.shadowBlur = 0;
    drawArt(ctx, p, ax, ay, aw, ah, s.shot, s.t);
    ctx.strokeStyle = 'rgba(255,255,255,0.7)';
    ctx.lineWidth = 2;
    ctx.strokeRect(ax, ay, aw, ah);
    regions.push({ id: 'shot-next', x: ax, y: ay, w: aw, h: ah });
    ctx.font = `500 16px ${FONT}`;
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.fillText(`▲▼  ${p.shots[s.shot]}  ·  ${s.shot + 1}/${p.shots.length}`, ax, ay + ah + 26);

    // description
    const rx = 470;
    ctx.font = `400 19px ${FONT}`;
    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    const lines = wrap(ctx, p.description, 450).slice(0, 4);
    lines.forEach((l, i) => ctx.fillText(l, rx, 182 + i * 26));
    // stats
    let sy = 182 + lines.length * 26 + 18;
    p.stats.forEach((st) => {
      ctx.font = `400 17px ${FONT}`;
      ctx.fillStyle = 'rgba(255,255,255,0.65)';
      ctx.fillText(st.label, rx, sy);
      ctx.font = `700 18px ${FONT}`;
      ctx.fillStyle = '#fff';
      ctx.textAlign = 'right';
      ctx.fillText(st.value, rx + 440, sy);
      ctx.textAlign = 'left';
      ctx.fillStyle = 'rgba(255,255,255,0.12)';
      ctx.fillRect(rx, sy + 9, 440, 1);
      sy += 30;
    });
    // badges
    let bx = rx;
    p.tech.forEach((t) => {
      const w = badge(ctx, t, bx, 420, p.color, 16);
      bx += w + 10;
    });
  } else if (s.section === 1) {
    const aw = 560;
    const ah = 315;
    const ax = (SCREEN_W - aw) / 2;
    const ay = 158;
    ctx.shadowColor = p.color;
    ctx.shadowBlur = 30;
    ctx.fillStyle = '#000';
    ctx.fillRect(ax, ay, aw, ah);
    ctx.shadowBlur = 0;
    drawArt(ctx, p, ax, ay, aw, ah, s.shot, s.t);
    ctx.strokeStyle = 'rgba(255,255,255,0.75)';
    ctx.lineWidth = 2;
    ctx.strokeRect(ax, ay, aw, ah);
    // arrows
    const arrow = (id: string, cx: number, dir: number) => {
      const hot = s.hover === id;
      ctx.fillStyle = hot ? 'rgba(255,255,255,0.3)' : 'rgba(255,255,255,0.12)';
      ctx.beginPath();
      ctx.arc(cx, ay + ah / 2, 30, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(cx - 6 * dir, ay + ah / 2 - 12);
      ctx.lineTo(cx + 8 * dir, ay + ah / 2);
      ctx.lineTo(cx - 6 * dir, ay + ah / 2 + 12);
      ctx.stroke();
      regions.push({ id, x: cx - 34, y: ay + ah / 2 - 34, w: 68, h: 68 });
    };
    arrow('shot-prev', ax - 60, -1);
    arrow('shot-next', ax + aw + 60, 1);
    ctx.font = `500 17px ${FONT}`;
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.textAlign = 'center';
    ctx.fillText(`${p.shots[s.shot]}  ·  ${s.shot + 1}/${p.shots.length}`, SCREEN_W / 2, ay - 14 + 0);
    ctx.textAlign = 'left';
  } else {
    // Tech section
    ctx.font = `600 18px ${FONT}`;
    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    ctx.fillText('TECH STACK', 40, 190);
    let bx = 40;
    let by = 206;
    p.tech.forEach((t) => {
      const w = badge(ctx, t, bx, by, p.color, 22);
      bx += w + 14;
      if (bx > 420) {
        bx = 40;
        by += 56;
      }
    });
    ctx.textBaseline = 'alphabetic';
    ctx.font = `600 18px ${FONT}`;
    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    ctx.fillText('PROJECT STATS', 500, 190);
    p.meters.forEach((m, i) => {
      const y = 228 + i * 62;
      ctx.font = `500 18px ${FONT}`;
      ctx.fillStyle = '#fff';
      ctx.fillText(m.label, 500, y);
      ctx.textAlign = 'right';
      ctx.fillText(`${Math.round(m.value * 100)}%`, 920, y);
      ctx.textAlign = 'left';
      ctx.fillStyle = 'rgba(255,255,255,0.12)';
      ctx.beginPath();
      ctx.roundRect(500, y + 12, 420, 12, 6);
      ctx.fill();
      const grow = Math.min(1, s.modeT * 1.5);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.roundRect(500, y + 12, 420 * m.value * grow, 12, 6);
      ctx.fill();
    });
  }

  // d-pad hint at bottom-left of legend
  const left = legend(ctx, s, regions, [
    { id: 'demo', kind: 'cross', label: 'Live Demo' },
    { id: 'eject', kind: 'circle', label: 'Eject Disc' },
    { id: 'github', kind: 'triangle', label: 'GitHub' },
  ]);
  ctx.font = `500 16px ${FONT}`;
  ctx.fillStyle = 'rgba(255,255,255,0.6)';
  ctx.textBaseline = 'middle';
  if (left > 260) ctx.fillText('◀▶ Section   ▲▼ Screenshot', 24, SCREEN_H - 29);
  ctx.globalAlpha = 1;
}

export function drawScreen(ctx: Ctx, s: ScreenState): Region[] {
  const regions: Region[] = [];
  ctx.save();
  ctx.textBaseline = 'alphabetic';
  background(ctx, s);
  statusBar(ctx);
  ctx.textBaseline = 'alphabetic';
  switch (s.mode) {
    case 'idle':
      drawIdle(ctx, s, regions);
      break;
    case 'reading':
      drawReading(ctx, s, 'Reading UMD…');
      break;
    case 'ejecting':
      drawReading(ctx, s, 'Ejecting disc…');
      break;
    case 'home':
      drawHome(ctx, s, regions);
      break;
    case 'loaded':
      drawLoaded(ctx, s, regions);
      break;
  }
  // subtle scanline / vignette
  const vg = ctx.createRadialGradient(SCREEN_W / 2, SCREEN_H / 2, SCREEN_H * 0.4, SCREEN_W / 2, SCREEN_H / 2, SCREEN_W * 0.65);
  vg.addColorStop(0, 'rgba(0,0,0,0)');
  vg.addColorStop(1, 'rgba(0,0,0,0.35)');
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, SCREEN_W, SCREEN_H);
  ctx.restore();
  return regions;
}
