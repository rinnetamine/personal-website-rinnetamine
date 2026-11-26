import type { Project } from '../data/projects';

type Ctx = CanvasRenderingContext2D;

/** Small deterministic PRNG so procedural art is stable per project/variant. */
function rng(seed: number) {
  let s = seed >>> 0 || 1;
  return () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return ((s >>> 0) % 10000) / 10000;
  };
}

/**
 * Draws procedural "screenshot" art for a project into the rect (x, y, w, h).
 * `variant` selects a different screenshot, `t` (seconds) animates it.
 */
const images = new Map<string, HTMLImageElement>();

/** Returns the screenshot once it has loaded; starts loading it on first request. */
function screenshot(src: string) {
  let img = images.get(src);
  if (!img) {
    img = new Image();
    img.src = src;
    images.set(src, img);
  }
  return img.complete && img.naturalWidth > 0 ? img : null;
}

export function drawArt(ctx: Ctx, p: Project, x: number, y: number, w: number, h: number, variant = 0, t = 0) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  ctx.translate(x, y);
  const src = p.shots[variant]?.src;
  const img = src ? screenshot(src) : null;
  if (img) {
    // cover-fit, anchored to the top so page headers stay visible
    const k = Math.max(w / img.naturalWidth, h / img.naturalHeight);
    ctx.drawImage(img, (w - img.naturalWidth * k) / 2, 0, img.naturalWidth * k, img.naturalHeight * k);
    ctx.restore();
    return;
  }
  switch (p.id) {
    case 'octa-coach':
      drawCyberOs(ctx, w, h, variant, t);
      break;
    case 'my-vsaa':
      drawWebEngine(ctx, w, h, variant, t);
      break;
    case 'timerr':
      drawAssistant(ctx, w, h, variant, t);
      break;
  }
  ctx.restore();
}

function drawWebEngine(ctx: Ctx, w: number, h: number, v: number, t: number) {
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, '#04111c');
  g.addColorStop(1, '#0a2a3a');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);

  // perspective floor grid
  const horizon = h * 0.55;
  ctx.strokeStyle = 'rgba(34,211,238,0.35)';
  ctx.lineWidth = Math.max(1, w / 400);
  for (let i = -12; i <= 12; i++) {
    ctx.beginPath();
    ctx.moveTo(w / 2 + i * (w / 40), horizon);
    ctx.lineTo(w / 2 + i * (w / 5), h);
    ctx.stroke();
  }
  const off = (t * 0.4) % 1;
  for (let i = 0; i < 10; i++) {
    const k = (i + off) / 10;
    const yy = horizon + (h - horizon) * k * k;
    ctx.beginPath();
    ctx.moveTo(0, yy);
    ctx.lineTo(w, yy);
    ctx.stroke();
  }

  // wireframe cubes
  const cubes = v === 0 ? [[0.5, 0.42, 0.22]] : v === 1 ? [[0.32, 0.45, 0.14], [0.68, 0.4, 0.17]] : [[0.25, 0.4, 0.1], [0.5, 0.36, 0.13], [0.75, 0.42, 0.1]];
  cubes.forEach(([cx, cy, s], idx) => {
    const size = s * h;
    const a = t * 0.7 + idx;
    const b = 0.6 + idx * 0.3;
    const pts: [number, number][] = [];
    for (let i = 0; i < 8; i++) {
      let px = i & 1 ? 1 : -1;
      let py = i & 2 ? 1 : -1;
      let pz = i & 4 ? 1 : -1;
      // rotate y then x
      const x1 = px * Math.cos(a) - pz * Math.sin(a);
      const z1 = px * Math.sin(a) + pz * Math.cos(a);
      const y1 = py * Math.cos(b) - z1 * Math.sin(b);
      const z2 = py * Math.sin(b) + z1 * Math.cos(b);
      const persp = 3 / (3 + z2);
      pts.push([cx * w + x1 * size * persp, cy * h + y1 * size * persp]);
    }
    const edges = [[0, 1], [1, 3], [3, 2], [2, 0], [4, 5], [5, 7], [7, 6], [6, 4], [0, 4], [1, 5], [2, 6], [3, 7]];
    ctx.strokeStyle = idx % 2 ? '#f0abfc' : '#67e8f9';
    ctx.lineWidth = Math.max(1.5, w / 220);
    ctx.shadowColor = ctx.strokeStyle;
    ctx.shadowBlur = w / 40;
    ctx.beginPath();
    edges.forEach(([e0, e1]) => {
      ctx.moveTo(pts[e0][0], pts[e0][1]);
      ctx.lineTo(pts[e1][0], pts[e1][1]);
    });
    ctx.stroke();
    ctx.shadowBlur = 0;
  });

  if (v === 2) {
    // profiler bars
    for (let i = 0; i < 24; i++) {
      const bh = (0.2 + 0.8 * Math.abs(Math.sin(i * 1.7 + t * 2))) * h * 0.18;
      ctx.fillStyle = i % 5 === 0 ? 'rgba(251,146,60,0.8)' : 'rgba(34,211,238,0.7)';
      ctx.fillRect(w * 0.05 + i * (w * 0.9 / 24), h * 0.95 - bh, w * 0.9 / 24 - 2, bh);
    }
  }
}

function drawAssistant(ctx: Ctx, w: number, h: number, v: number, t: number) {
  const g = ctx.createLinearGradient(0, 0, w, h);
  g.addColorStop(0, '#1b1036');
  g.addColorStop(1, '#3b1a6e');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);

  // glowing orb
  const ox = v === 2 ? w * 0.5 : w * 0.82;
  const oy = v === 2 ? h * 0.48 : h * 0.22;
  const orr = (v === 2 ? 0.22 : 0.1) * h * (1 + 0.06 * Math.sin(t * 3));
  const og = ctx.createRadialGradient(ox, oy, 0, ox, oy, orr * 2);
  og.addColorStop(0, 'rgba(216,180,254,1)');
  og.addColorStop(0.4, 'rgba(167,139,250,0.7)');
  og.addColorStop(1, 'rgba(167,139,250,0)');
  ctx.fillStyle = og;
  ctx.beginPath();
  ctx.arc(ox, oy, orr * 2, 0, Math.PI * 2);
  ctx.fill();

  if (v === 2) {
    // voice waveform
    ctx.strokeStyle = 'rgba(255,255,255,0.8)';
    ctx.lineWidth = Math.max(1.5, w / 200);
    ctx.beginPath();
    for (let i = 0; i <= 60; i++) {
      const xx = w * 0.1 + (i / 60) * w * 0.8;
      const yy = h * 0.85 + Math.sin(i * 0.6 + t * 6) * h * 0.06 * Math.sin((i / 60) * Math.PI);
      i ? ctx.lineTo(xx, yy) : ctx.moveTo(xx, yy);
    }
    ctx.stroke();
    return;
  }

  const r = rng(7 + v * 13);
  const n = v === 0 ? 4 : 3;
  let yy = h * 0.12;
  for (let i = 0; i < n; i++) {
    const mine = i % 2 === 1;
    const bw = w * (0.35 + r() * 0.25);
    const bh = h * (0.12 + r() * 0.06);
    const bx = mine ? w * 0.92 - bw : w * 0.08;
    ctx.fillStyle = mine ? 'rgba(167,139,250,0.9)' : 'rgba(255,255,255,0.12)';
    ctx.beginPath();
    ctx.roundRect(bx, yy, bw, bh, bh * 0.35);
    ctx.fill();
    ctx.fillStyle = mine ? 'rgba(255,255,255,0.85)' : 'rgba(255,255,255,0.45)';
    const lines = Math.max(1, Math.round(bh / (h * 0.06)));
    for (let l = 0; l < lines; l++) {
      ctx.fillRect(bx + bw * 0.08, yy + bh * (0.3 + l * 0.32), bw * (0.84 - l * 0.25), Math.max(2, h * 0.018));
    }
    if (v === 1 && !mine) {
      // tool call chip
      ctx.fillStyle = 'rgba(34,211,238,0.85)';
      ctx.beginPath();
      ctx.roundRect(bx + bw + w * 0.02, yy + bh * 0.25, w * 0.12, bh * 0.5, bh * 0.25);
      ctx.fill();
    }
    yy += bh + h * 0.07;
  }
  // input bar
  ctx.fillStyle = 'rgba(255,255,255,0.1)';
  ctx.beginPath();
  ctx.roundRect(w * 0.06, h * 0.84, w * 0.88, h * 0.1, h * 0.05);
  ctx.fill();
  const blink = Math.sin(t * 5) > 0 ? 1 : 0;
  ctx.fillStyle = `rgba(255,255,255,${0.7 * blink})`;
  ctx.fillRect(w * 0.1, h * 0.865, Math.max(2, w * 0.004), h * 0.05);
}

const plasmaCanvas = typeof document !== 'undefined' ? document.createElement('canvas') : null;
function drawShader(ctx: Ctx, w: number, h: number, v: number, t: number) {
  if (!plasmaCanvas) return;
  const pw = 64;
  const ph = 36;
  plasmaCanvas.width = pw;
  plasmaCanvas.height = ph;
  const pc = plasmaCanvas.getContext('2d')!;
  const img = pc.createImageData(pw, ph);
  for (let j = 0; j < ph; j++) {
    for (let i = 0; i < pw; i++) {
      const u = i / pw;
      const q = j / ph;
      let val: number;
      if (v === 0) {
        val = Math.sin(u * 10 + t) + Math.sin(q * 8 - t * 1.3) + Math.sin((u + q) * 7 + t * 0.7) + Math.sin(Math.hypot(u - 0.5, q - 0.5) * 16 - t * 2);
      } else if (v === 1) {
        val = Math.sin(Math.atan2(q - 0.5, u - 0.5) * 6 + t * 1.5) * 2 + Math.sin(Math.hypot(u - 0.5, q - 0.5) * 30 - t * 3);
      } else {
        val = Math.sin(u * 30 + Math.sin(q * 6 + t) * 3) + Math.cos(q * 20 - t);
      }
      const k = (i + j * pw) * 4;
      img.data[k] = 128 + 127 * Math.sin(val * Math.PI * 0.5);
      img.data[k + 1] = 60 + 60 * Math.sin(val * Math.PI * 0.5 + 2);
      img.data[k + 2] = 150 + 105 * Math.sin(val * Math.PI * 0.5 + 4);
      img.data[k + 3] = 255;
    }
  }
  pc.putImageData(img, 0, 0);
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(plasmaCanvas, 0, 0, w, h);

  if (v === 1) {
    // node graph overlay
    ctx.fillStyle = 'rgba(10,10,20,0.55)';
    const nodes = [[0.1, 0.2], [0.1, 0.6], [0.45, 0.4], [0.75, 0.3]];
    ctx.strokeStyle = 'rgba(255,255,255,0.7)';
    ctx.lineWidth = Math.max(1, w / 300);
    ctx.beginPath();
    ctx.moveTo(w * 0.28, h * 0.27);
    ctx.bezierCurveTo(w * 0.36, h * 0.27, w * 0.38, h * 0.47, w * 0.45, h * 0.47);
    ctx.moveTo(w * 0.28, h * 0.67);
    ctx.bezierCurveTo(w * 0.36, h * 0.67, w * 0.38, h * 0.5, w * 0.45, h * 0.5);
    ctx.moveTo(w * 0.63, h * 0.47);
    ctx.bezierCurveTo(w * 0.7, h * 0.47, w * 0.7, h * 0.37, w * 0.75, h * 0.37);
    ctx.stroke();
    nodes.forEach(([nx, ny]) => {
      ctx.beginPath();
      ctx.roundRect(nx * w, ny * h, w * 0.18, h * 0.16, w * 0.01);
      ctx.fill();
    });
  }
  if (v === 2) {
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillRect(0, h * 0.78, w, h * 0.22);
    ctx.fillStyle = '#f472b6';
    ctx.fillRect(w * 0.05, h * 0.86, w * 0.9 * ((t * 0.2) % 1), h * 0.05);
  }
}

function drawRpg(ctx: Ctx, w: number, h: number, v: number, t: number) {
  ctx.imageSmoothingEnabled = false;
  const cols = 16;
  const tile = w / cols;
  const rows = Math.ceil(h / tile);
  const r = rng(42 + v * 99);
  const palettes = [
    ['#3f8f3a', '#4ca744', '#2f6f2b'],
    ['#4b4558', '#5a536a', '#3a3546'],
    ['#2a2440', '#2a2440', '#2a2440'],
  ];
  const pal = palettes[v];
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++) {
      const k = r();
      ctx.fillStyle = pal[k < 0.6 ? 0 : k < 0.85 ? 1 : 2];
      ctx.fillRect(Math.floor(i * tile), Math.floor(j * tile), Math.ceil(tile), Math.ceil(tile));
      if (v === 0) {
        if (k > 0.93) {
          // tree
          ctx.fillStyle = '#1f5122';
          ctx.fillRect(i * tile + tile * 0.15, j * tile + tile * 0.05, tile * 0.7, tile * 0.6);
          ctx.fillStyle = '#6b4423';
          ctx.fillRect(i * tile + tile * 0.4, j * tile + tile * 0.6, tile * 0.2, tile * 0.35);
        }
        if (j >= rows - 3 && i > 9) {
          ctx.fillStyle = Math.sin(t * 3 + i + j) > 0.6 ? '#4aa3df' : '#3b82c4';
          ctx.fillRect(i * tile, j * tile, tile + 1, tile + 1);
        }
      }
      if (v === 1 && (i === 0 || j === 0 || i === cols - 1 || j === rows - 1 || (k > 0.9 && i % 3 === 0))) {
        ctx.fillStyle = '#26222e';
        ctx.fillRect(i * tile, j * tile, tile + 1, tile + 1);
        ctx.fillStyle = '#7a6f8f';
        ctx.fillRect(i * tile, j * tile, tile + 1, tile * 0.18);
      }
    }
  }
  if (v === 1) {
    // torches
    [[3, 1], [12, 1]].forEach(([i, j]) => {
      ctx.fillStyle = Math.sin(t * 10 + i) > 0 ? '#fbbf24' : '#f97316';
      ctx.fillRect(i * tile + tile * 0.35, j * tile + tile * 0.2, tile * 0.3, tile * 0.4);
    });
  }
  const hero = (cx: number, cy: number, s: number, flip = false) => {
    const px = s / 8;
    const sprite = [
      '..aaaa..',
      '.abbbba.',
      '.bcbbcb.',
      '.bbbbbb.',
      '..dddd..',
      '.dddddd.',
      '..e..e..',
      '..e..e..',
    ];
    const colors: Record<string, string> = { a: '#7c2d12', b: '#fcd34d', c: '#111827', d: '#2563eb', e: '#78350f' };
    sprite.forEach((row, j) => {
      [...row].forEach((ch, i) => {
        if (ch === '.') return;
        ctx.fillStyle = colors[ch];
        const ii = flip ? 7 - i : i;
        ctx.fillRect(Math.floor(cx + ii * px), Math.floor(cy + j * px), Math.ceil(px), Math.ceil(px));
      });
    });
  };
  const bob = Math.floor(Math.sin(t * 4) * 2) * (tile / 16);
  if (v === 2) {
    // battle
    ctx.fillStyle = '#1e1b4b';
    ctx.fillRect(0, h * 0.7, w, h * 0.3);
    ctx.strokeStyle = '#e5e7eb';
    ctx.lineWidth = Math.max(2, w / 200);
    ctx.strokeRect(w * 0.03, h * 0.73, w * 0.94, h * 0.24);
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(w * 0.55, h * 0.78, w * 0.35, h * 0.04);
    ctx.fillStyle = '#22c55e';
    ctx.fillRect(w * 0.08, h * 0.78, w * 0.3, h * 0.04);
    hero(w * 0.18, h * 0.32 + bob, tile * 3);
    // slime
    ctx.fillStyle = '#a3e635';
    ctx.beginPath();
    ctx.ellipse(w * 0.72, h * 0.55 - bob, tile * 1.6, tile * 1.1, 0, Math.PI, 0);
    ctx.fill();
    ctx.fillRect(w * 0.72 - tile * 1.6, h * 0.55 - bob, tile * 3.2, tile * 0.3);
    ctx.fillStyle = '#111';
    ctx.fillRect(w * 0.7, h * 0.48 - bob, tile * 0.3, tile * 0.3);
    ctx.fillRect(w * 0.76, h * 0.48 - bob, tile * 0.3, tile * 0.3);
  } else {
    hero(w * 0.45, h * 0.45 + bob, tile * 1.5, v === 1);
  }
  ctx.imageSmoothingEnabled = true;
}

function drawSynth(ctx: Ctx, w: number, h: number, v: number, t: number) {
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, '#1c0f0a');
  g.addColorStop(1, '#3a1a0c');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);

  if (v === 1) {
    // step sequencer
    const cols = 16;
    const rows = 6;
    const cw = (w * 0.9) / cols;
    const rh = (h * 0.8) / rows;
    const step = Math.floor(t * 6) % cols;
    const r = rng(5);
    for (let j = 0; j < rows; j++) {
      for (let i = 0; i < cols; i++) {
        const on = r() > 0.65;
        ctx.fillStyle = i === step ? (on ? '#fde68a' : 'rgba(253,230,138,0.25)') : on ? '#fb923c' : 'rgba(255,255,255,0.08)';
        ctx.beginPath();
        ctx.roundRect(w * 0.05 + i * cw + 2, h * 0.1 + j * rh + 2, cw - 4, rh - 4, 3);
        ctx.fill();
      }
    }
    return;
  }

  // waveforms
  const waves = v === 0 ? 3 : 1;
  for (let k = 0; k < waves; k++) {
    ctx.strokeStyle = ['#fb923c', '#f472b6', '#fde68a'][k];
    ctx.lineWidth = Math.max(1.5, w / 220);
    ctx.shadowColor = ctx.strokeStyle;
    ctx.shadowBlur = w / 50;
    ctx.beginPath();
    for (let i = 0; i <= 120; i++) {
      const xx = (i / 120) * w;
      const ph = (i / 120) * Math.PI * (4 + k * 2) + t * (2 + k);
      let val = Math.sin(ph);
      if (k === 1) val = ((ph / Math.PI) % 2) - 1;
      if (k === 2) val = Math.sign(Math.sin(ph)) * 0.6;
      const yy = h * (v === 0 ? 0.3 : 0.25) + val * h * 0.12;
      i ? ctx.lineTo(xx, yy) : ctx.moveTo(xx, yy);
    }
    ctx.stroke();
  }
  ctx.shadowBlur = 0;

  if (v === 0) {
    // knobs
    for (let i = 0; i < 5; i++) {
      const cx = w * (0.14 + i * 0.18);
      const cy = h * 0.7;
      const rr = h * 0.1;
      ctx.fillStyle = '#2a1a12';
      ctx.beginPath();
      ctx.arc(cx, cy, rr, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#fb923c';
      ctx.lineWidth = Math.max(2, w / 160);
      const a = -Math.PI * 1.25 + (0.3 + 0.5 * Math.abs(Math.sin(i + t * 0.5))) * Math.PI * 1.5;
      ctx.beginPath();
      ctx.arc(cx, cy, rr * 1.2, -Math.PI * 1.25, a);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.cos(a) * rr * 0.8, cy + Math.sin(a) * rr * 0.8);
      ctx.stroke();
    }
  } else {
    // keyboard
    const keys = 14;
    const kw = w / keys;
    const active = Math.floor(t * 3) % keys;
    for (let i = 0; i < keys; i++) {
      ctx.fillStyle = i === active ? '#fdba74' : '#f5f5f4';
      ctx.fillRect(i * kw + 1, h * 0.5, kw - 2, h * 0.5);
    }
    for (let i = 0; i < keys - 1; i++) {
      if (i % 7 === 2 || i % 7 === 6) continue; // no black key between E-F and B-C
      ctx.fillStyle = '#1c1917';
      ctx.fillRect((i + 1) * kw - kw * 0.3, h * 0.5, kw * 0.6, h * 0.3);
    }
  }
}

function drawCyberOs(ctx: Ctx, w: number, h: number, v: number, t: number) {
  const g = ctx.createLinearGradient(0, 0, w, h);
  g.addColorStop(0, '#1c1404');
  g.addColorStop(1, '#3b2806');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);

  // subtle hex/circuit grid
  ctx.strokeStyle = 'rgba(250,204,21,0.18)';
  ctx.lineWidth = Math.max(1, w / 350);
  const step = w / 10;
  for (let x = 0; x < w; x += step) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, h);
    ctx.stroke();
  }
  for (let y = 0; y < h; y += step) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }

  // Tiling windows / kernel bars
  const wins =
    v === 0
      ? [
          [0.08, 0.14, 0.4, 0.72],
          [0.52, 0.14, 0.4, 0.34],
          [0.52, 0.52, 0.4, 0.34],
        ]
      : v === 1
        ? [
            [0.1, 0.16, 0.8, 0.32],
            [0.1, 0.52, 0.38, 0.34],
            [0.52, 0.52, 0.38, 0.34],
          ]
        : [
            [0.08, 0.14, 0.84, 0.72],
          ];
  wins.forEach(([rx, ry, rw, rh], idx) => {
    const wx = rx * w;
    const wy = ry * h;
    const ww = rw * w;
    const wh = rh * h;
    ctx.fillStyle = 'rgba(15,12,4,0.82)';
    ctx.fillRect(wx, wy, ww, wh);
    ctx.strokeStyle = idx === 0 ? '#facc15' : 'rgba(250,204,21,0.5)';
    ctx.lineWidth = Math.max(1.5, w / 220);
    ctx.strokeRect(wx, wy, ww, wh);

    // terminal lines or waveform
    ctx.fillStyle = '#fde047';
    const lines = 5;
    for (let l = 0; l < lines; l++) {
      const lw = (0.3 + 0.55 * Math.abs(Math.sin(l * 2.1 + idx + t))) * (ww * 0.8);
      ctx.fillRect(wx + ww * 0.08, wy + wh * (0.2 + l * 0.15), lw, Math.max(2, h * 0.025));
    }
  });
}

/** Draws a realistic UMD optical disc label (artwork + silver outer rim + large white center hub with blue UMD logo + title banner). */
export function drawDiscLabel(ctx: Ctx, p: Project, size: number) {
  const c = size / 2;
  ctx.clearRect(0, 0, size, size);
  ctx.save();
  ctx.beginPath();
  ctx.arc(c, c, c, 0, Math.PI * 2);
  ctx.clip();

  // 1. Project artwork background across the disc
  drawArt(ctx, p, 0, 0, size, size, 0, 1.2);

  // Subtle radial shading & optical sheen
  const vg = ctx.createRadialGradient(c, c, size * 0.12, c, c, c);
  vg.addColorStop(0, 'rgba(0,0,0,0)');
  vg.addColorStop(0.82, 'rgba(0,0,0,0.2)');
  vg.addColorStop(1, 'rgba(0,0,0,0.65)');
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, size, size);

  // Diagonal optical reflection streak
  const sheen = ctx.createLinearGradient(0, 0, size, size);
  sheen.addColorStop(0.35, 'rgba(255,255,255,0)');
  sheen.addColorStop(0.48, 'rgba(255,255,255,0.18)');
  sheen.addColorStop(0.55, 'rgba(255,255,255,0)');
  ctx.fillStyle = sheen;
  ctx.fillRect(0, 0, size, size);

  // 2. Metallic silver outer disc rim + thin project accent ring
  ctx.lineWidth = size * 0.045;
  ctx.strokeStyle = '#d4dbe6';
  ctx.beginPath();
  ctx.arc(c, c, c - ctx.lineWidth / 2, 0, Math.PI * 2);
  ctx.stroke();

  ctx.lineWidth = size * 0.014;
  ctx.strokeStyle = p.color;
  ctx.beginPath();
  ctx.arc(c, c, c - size * 0.052, 0, Math.PI * 2);
  ctx.stroke();

  // Curved legal micro-text along the top/bottom rim like real UMD discs
  ctx.lineWidth = size * 0.008;
  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.setLineDash([size * 0.018, size * 0.008]);
  ctx.beginPath();
  ctx.arc(c, c, c - size * 0.072, -Math.PI * 0.78, -Math.PI * 0.22);
  ctx.stroke();
  ctx.setLineDash([]);

  // 3. Prominent stylized title banner across the upper half of the disc (above the center hub)
  const titleY = c - size * 0.27;
  ctx.save();
  ctx.font = `900 ${size * 0.088}px system-ui, -apple-system, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.lineWidth = size * 0.022;
  ctx.strokeStyle = 'rgba(8, 12, 20, 0.92)';
  ctx.strokeText(p.title.toUpperCase(), c, titleY);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(p.title.toUpperCase(), c, titleY);

  // Category sub-banner
  ctx.font = `700 ${size * 0.044}px system-ui, sans-serif`;
  ctx.fillStyle = p.color;
  ctx.strokeStyle = 'rgba(8, 12, 20, 0.9)';
  ctx.lineWidth = size * 0.014;
  ctx.strokeText(p.category.toUpperCase(), c, titleY + size * 0.068);
  ctx.fillText(p.category.toUpperCase(), c, titleY + size * 0.068);
  ctx.restore();

  // 4. Authentic large white UMD center hub ring (like the discs in the case photo)
  const hubR = size * 0.23;
  ctx.fillStyle = '#f3f6fa';
  ctx.beginPath();
  ctx.arc(c, c, hubR, 0, Math.PI * 2);
  ctx.fill();

  ctx.lineWidth = size * 0.01;
  ctx.strokeStyle = '#cbd4e1';
  ctx.beginPath();
  ctx.arc(c, c, hubR, 0, Math.PI * 2);
  ctx.stroke();

  // Blue "UMD" wordmark + "UNIVERSAL MEDIA DISC" inside the white hub
  ctx.fillStyle = '#2563eb';
  ctx.font = `800 ${size * 0.082}px system-ui, -apple-system, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('UMD', c, c - size * 0.095);

  ctx.fillStyle = '#475569';
  ctx.font = `700 ${size * 0.024}px system-ui, sans-serif`;
  ctx.fillText('UNIVERSAL MEDIA DISC', c, c - size * 0.038);

  // Inner metallic clamping spindle ring
  ctx.fillStyle = '#d1d8e2';
  ctx.beginPath();
  ctx.arc(c, c + size * 0.055, size * 0.075, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#1e242d';
  ctx.beginPath();
  ctx.arc(c, c + size * 0.055, size * 0.036, 0, Math.PI * 2);
  ctx.fill();

  // Bottom small rating/region badge on the lower label
  ctx.fillStyle = 'rgba(10, 14, 22, 0.85)';
  ctx.beginPath();
  ctx.roundRect(c - size * 0.09, c + size * 0.28, size * 0.18, size * 0.065, size * 0.015);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.6)';
  ctx.lineWidth = size * 0.006;
  ctx.stroke();
  ctx.fillStyle = '#fff';
  ctx.font = `700 ${size * 0.04}px system-ui, sans-serif`;
  ctx.fillText(p.year, c, c + size * 0.314);

  ctx.restore();
}
