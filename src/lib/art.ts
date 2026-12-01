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
/** Per-project key art for the disc, drawn in the ring between the hub and the rim. */
function drawDiscMotif(ctx: Ctx, p: Project, c: number, r: number, hubR: number) {
  const glow = (blur: number) => {
    ctx.shadowColor = p.color;
    ctx.shadowBlur = blur;
  };
  const polar = (a: number, rr: number): [number, number] => [c + Math.cos(a) * rr, c + Math.sin(a) * rr];

  switch (p.id) {
    case 'octa-coach': {
      // Night road running into the hub, with light trails
      const road = ctx.createLinearGradient(0, c, 0, c + r);
      road.addColorStop(0, 'rgba(2, 6, 12, 0)');
      road.addColorStop(1, 'rgba(2, 6, 12, 0.75)');
      ctx.fillStyle = road;
      ctx.beginPath();
      ctx.moveTo(c - r * 0.12, c);
      ctx.lineTo(c + r * 0.12, c);
      ctx.lineTo(c + r * 0.95, c + r);
      ctx.lineTo(c - r * 0.95, c + r);
      ctx.closePath();
      ctx.fill();
      glow(r * 0.06);
      ctx.lineCap = 'round';
      for (const [side, col] of [[-1, '#ffffff'], [1, '#ff5a4f']] as const) {
        ctx.strokeStyle = col;
        ctx.lineWidth = r * 0.018;
        ctx.beginPath();
        ctx.moveTo(c + side * r * 0.08, c + r * 0.1);
        ctx.quadraticCurveTo(c + side * r * 0.3, c + r * 0.6, c + side * r * 0.62, c + r);
        ctx.stroke();
      }
      ctx.strokeStyle = 'rgba(255,255,255,0.7)';
      ctx.lineWidth = r * 0.012;
      ctx.setLineDash([r * 0.05, r * 0.06]);
      ctx.beginPath();
      ctx.moveTo(c, c + r * 0.1);
      ctx.lineTo(c, c + r);
      ctx.stroke();
      ctx.setLineDash([]);

      // Driver-score gauge over the top: ticks, then a lit arc up to 92%
      const a0 = Math.PI * 0.8;
      const a1 = Math.PI * 2.2;
      const gr = r * 0.74;
      for (let i = 0; i <= 40; i++) {
        const a = a0 + ((a1 - a0) * i) / 40;
        const long = i % 5 === 0;
        ctx.strokeStyle = long ? '#ffffff' : 'rgba(255,255,255,0.55)';
        ctx.lineWidth = r * (long ? 0.016 : 0.008);
        ctx.beginPath();
        ctx.moveTo(...polar(a, gr + r * 0.06));
        ctx.lineTo(...polar(a, gr + r * (long ? 0.16 : 0.12)));
        ctx.stroke();
      }
      const arc = ctx.createLinearGradient(c - gr, 0, c + gr, 0);
      arc.addColorStop(0, '#34d399');
      arc.addColorStop(0.6, p.color);
      arc.addColorStop(1, '#f97316');
      glow(r * 0.08);
      ctx.strokeStyle = arc;
      ctx.lineWidth = r * 0.05;
      ctx.beginPath();
      ctx.arc(c, c, gr, a0, a0 + (a1 - a0) * 0.92);
      ctx.stroke();
      // Needle tip resting at the score
      const an = a0 + (a1 - a0) * 0.92;
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(...polar(an, gr), r * 0.04, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'my-vsaa': {
      // Starry night sky
      let seed = 7;
      const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
      ctx.fillStyle = '#ffffff';
      for (let i = 0; i < 90; i++) {
        const a = rnd() * Math.PI * 2;
        const rr = hubR + rnd() * (r - hubR);
        ctx.globalAlpha = 0.25 + rnd() * 0.6;
        ctx.beginPath();
        ctx.arc(...polar(a, rr), r * (0.004 + rnd() * 0.01), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      // Latvian folk belt borders (zigzag) inside the rim and around the hub
      const zigzag = (rr: number, amp: number, n: number) => {
        ctx.beginPath();
        for (let i = 0; i <= n * 2; i++) {
          const [x, y] = polar((Math.PI * i) / n, rr + (i % 2 ? amp : -amp));
          if (i) ctx.lineTo(x, y);
          else ctx.moveTo(x, y);
        }
        ctx.stroke();
      };
      ctx.strokeStyle = '#e9d5ff';
      ctx.lineWidth = r * 0.012;
      glow(r * 0.04);
      zigzag(r * 0.9, r * 0.035, 48);
      zigzag(hubR + r * 0.08, r * 0.025, 28);

      // Ring of Auseklis (morning star) ornaments
      const auseklis = (x: number, y: number, s: number, rot: number) => {
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(rot);
        ctx.lineWidth = s * 0.16;
        ctx.lineJoin = 'miter';
        for (let k = 0; k < 4; k++) {
          ctx.rotate(Math.PI / 2);
          ctx.beginPath();
          ctx.moveTo(-s * 0.25, -s * 0.25);
          ctx.lineTo(0, -s);
          ctx.lineTo(s * 0.25, -s * 0.25);
          ctx.stroke();
        }
        ctx.rotate(Math.PI / 4);
        ctx.strokeRect(-s * 0.32, -s * 0.32, s * 0.64, s * 0.64);
        ctx.restore();
      };
      ctx.strokeStyle = '#ffffff';
      glow(r * 0.07);
      for (let i = 0; i < 8; i++) {
        const a = -Math.PI / 2 + (Math.PI * 2 * i) / 8;
        auseklis(...polar(a, r * 0.68), r * (i === 0 ? 0.14 : 0.1), a);
      }
      break;
    }
    case 'timerr': {
      // Clock dial: minute ticks and hour bars round the rim
      for (let i = 0; i < 60; i++) {
        const a = (Math.PI * 2 * i) / 60;
        const hour = i % 5 === 0;
        ctx.strokeStyle = hour ? '#ffffff' : 'rgba(255,255,255,0.45)';
        ctx.lineWidth = r * (hour ? 0.028 : 0.009);
        ctx.beginPath();
        ctx.moveTo(...polar(a, r * (hour ? 0.76 : 0.82)));
        ctx.lineTo(...polar(a, r * 0.9));
        ctx.stroke();
      }

      // Two arrows chasing each other round the hub: give an hour, get an hour back
      glow(r * 0.07);
      ctx.strokeStyle = '#bbf7d0';
      ctx.fillStyle = '#bbf7d0';
      ctx.lineWidth = r * 0.04;
      ctx.lineCap = 'round';
      const ar = r * 0.6;
      for (const start of [-Math.PI * 0.95, Math.PI * 0.05]) {
        const end = start + Math.PI * 0.72;
        ctx.beginPath();
        ctx.arc(c, c, ar, start, end);
        ctx.stroke();
        const [tx, ty] = polar(end, ar);
        ctx.save();
        ctx.translate(tx, ty);
        ctx.rotate(end + Math.PI / 2);
        ctx.beginPath();
        ctx.moveTo(r * 0.07, 0);
        ctx.lineTo(-r * 0.05, -r * 0.065);
        ctx.lineTo(-r * 0.05, r * 0.065);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      // Time-credit coins riding the loop
      for (const a of [-Math.PI * 0.18, Math.PI * 0.82]) {
        const [x, y] = polar(a, ar);
        ctx.fillStyle = '#facc15';
        ctx.shadowColor = '#facc15';
        ctx.beginPath();
        ctx.arc(x, y, r * 0.075, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;
        ctx.strokeStyle = '#a16207';
        ctx.lineWidth = r * 0.012;
        ctx.beginPath();
        ctx.arc(x, y, r * 0.05, 0, Math.PI * 2);
        ctx.stroke();
        // tiny hourglass on the coin
        ctx.fillStyle = '#a16207';
        ctx.beginPath();
        ctx.moveTo(x - r * 0.025, y - r * 0.03);
        ctx.lineTo(x + r * 0.025, y - r * 0.03);
        ctx.lineTo(x - r * 0.025, y + r * 0.03);
        ctx.lineTo(x + r * 0.025, y + r * 0.03);
        ctx.closePath();
        ctx.fill();
      }
      break;
    }
  }
}

/**
 * Printed UMD disc as seen through the cartridge's round window: clear outer rim,
 * a printed project-colour gradient and the white centre hub with the UMD mark. The title lives
 * in the binder caption, so the disc carries no text of its own.
 * Fills a `size` square; the window circle touches all four edges.
 */
export function drawDiscLabel(ctx: Ctx, p: Project, size: number) {
  const c = size / 2;
  const r = c * 0.955; // printed area; the rest is the clear polycarbonate rim
  const hubR = r * 0.43;
  ctx.clearRect(0, 0, size, size);
  ctx.save();

  // Clear polycarbonate rim
  ctx.beginPath();
  ctx.arc(c, c, c, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(205, 214, 226, 0.92)';
  ctx.fill();

  // 1. Printed area: deep project-colour gradient, clipped to the printed circle
  ctx.beginPath();
  ctx.arc(c, c, r, 0, Math.PI * 2);
  ctx.clip();
  const base = ctx.createRadialGradient(c * 0.62, c * 0.42, 0, c, c, r * 1.15);
  base.addColorStop(0, p.color);
  base.addColorStop(0.5, p.accent);
  base.addColorStop(1, '#05070c');
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, size, size);

  // Fine concentric pressing grooves
  ctx.lineWidth = size * 0.002;
  for (let rr = hubR; rr < r; rr += size * 0.007) {
    ctx.strokeStyle = `rgba(255,255,255,${rr % 2 < 1 ? 0.05 : 0.025})`;
    ctx.beginPath();
    ctx.arc(c, c, rr, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Project key art in the ring between hub and rim
  ctx.save();
  drawDiscMotif(ctx, p, c, r, hubR);
  ctx.restore();

  // Two light sweeps across the disc, like a real optical disc catching the light
  const sweep = ctx.createConicGradient(-Math.PI / 4, c, c);
  sweep.addColorStop(0, 'rgba(255,255,255,0)');
  sweep.addColorStop(0.06, 'rgba(255,255,255,0.22)');
  sweep.addColorStop(0.12, 'rgba(255,255,255,0)');
  sweep.addColorStop(0.5, 'rgba(255,255,255,0)');
  sweep.addColorStop(0.56, 'rgba(255,255,255,0.12)');
  sweep.addColorStop(0.62, 'rgba(255,255,255,0)');
  sweep.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = sweep;
  ctx.fillRect(0, 0, size, size);

  // Thin project-colour ring near the edge of the print
  ctx.lineWidth = size * 0.006;
  ctx.strokeStyle = p.color;
  ctx.globalAlpha = 0.7;
  ctx.beginPath();
  ctx.arc(c, c, r - size * 0.025, 0, Math.PI * 2);
  ctx.stroke();
  ctx.globalAlpha = 1;

  // 2. White centre hub with a soft shade and the UMD mark
  const hub = ctx.createRadialGradient(c - hubR * 0.3, c - hubR * 0.4, 0, c, c, hubR);
  hub.addColorStop(0, '#ffffff');
  hub.addColorStop(1, '#e3e8ef');
  ctx.beginPath();
  ctx.arc(c, c, hubR, 0, Math.PI * 2);
  ctx.fillStyle = hub;
  ctx.fill();
  ctx.lineWidth = size * 0.008;
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.35)';
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#6b8fc7';
  ctx.font = `400 ${size * 0.1}px system-ui, -apple-system, sans-serif`;
  ctx.fillText('UMD', c, c - size * 0.012);
  ctx.fillStyle = '#5b6678';
  ctx.font = `600 ${size * 0.022}px system-ui, sans-serif`;
  ctx.fillText('UNIVERSAL MEDIA DISC', c, c + size * 0.058);

  ctx.restore();

  // Thin edge between print and clear rim
  ctx.beginPath();
  ctx.arc(c, c, r, 0, Math.PI * 2);
  ctx.lineWidth = size * 0.004;
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.35)';
  ctx.stroke();
}
