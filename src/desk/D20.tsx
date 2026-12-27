import { PointerEvent, useEffect, useRef, useState } from 'react';
import { career } from '../data/characterSheet';
import { playKnock, roll, undo } from './engine';
import { apply, dot, FACES, levelling, Mat, resting, topFace, turn, unit, Vec } from './die';
import { digitShapes, inert, Key, Layer, Screw } from './parts';
import { useSampler } from './Sampler';

export const TRAY = { w: 440, h: 500 };
const { w, h } = TRAY;
const CX = 220;
const CY = 200;
const WALL = 168; // middle to inner wall
const R = 66;
const hex = (apothem: number) => Array.from({ length: 6 }, (_, i) => {
  const a = (Math.PI / 3) * i;
  const r = apothem / Math.cos(Math.PI / 6);
  return [CX + r * Math.cos(a), CY + r * Math.sin(a)];
});
const outline = (apothem: number) => `M${hex(apothem).map((p) => p.map((v) => v.toFixed(1)).join(' ')).join('L')}Z`;
/** Six-sided tray with a tab at the bottom for the undo key. */
export const trayShape = `${outline(191)}M150 380H290V480Q290 492 278 492H162Q150 492 150 480Z`;

const LIGHT = unit([-0.45, -0.55, 0.8]);
const mixGrey = (k: number, dark: number, light: number) => {
  const v = Math.round(dark + (light - dark) * Math.min(1, Math.max(0, k)));
  return `rgb(${v} ${v + 1} ${v + 3})`;
};
const project = (p: Vec) => {
  const k = R * (1 + p[2] * 0.09);
  return `${(p[0] * k).toFixed(1)},${(p[1] * k).toFixed(1)}`;
};

function Die({ m, live }: { m: Mat; live: boolean }) {
  const top = topFace(m);
  const faces = FACES.map((f) => ({ f, n: apply(m, f.normal) })).filter(({ n }) => n[2] > 0.04).sort((a, b) => a.n[2] - b.n[2]);
  const at = (f: (typeof FACES)[number], x: number, y: number) =>
    project(apply(m, [0, 1, 2].map((i) => f.middle[i] + f.right[i] * x + f.up[i] * y) as Vec));
  const shapes = faces.map(({ f, n }) => {
    const light = dot(n, LIGHT);
    const shine = Math.max(0, light) ** 10;
    const inset = f.points.map((p) => p.map((v, i) => f.middle[i] + (v - f.middle[i]) * 0.86) as Vec);
    const text = String(f.value);
    const digits = [...text].flatMap((c, i) =>
      digitShapes(c).map((d) => ({ on: d.on, points: d.points.map(([x, y]) => at(f, (x - 5 + (i - (text.length - 1) / 2) * 13) * 0.021, (9 - y) * 0.021 - 0.03)).join(' ') })));
    // 6 and 9 get a dot, since the die can land any way round.
    if (f.value === 6 || f.value === 9) digits.push({ on: true, points: [[7.4, 16], [9.8, 16], [9.8, 18.4], [7.4, 18.4]].map(([x, y]) => at(f, x * 0.021, (9 - y) * 0.021 - 0.03)).join(' ') });
    return { f, light, shine, digits, frame: f.points.map((p) => project(apply(m, p))).join(' '), glass: inset.map((p) => project(apply(m, p))).join(' ') };
  });
  return (
    <>
      <svg className="mat" viewBox="-80 -80 160 160" aria-hidden="true">
        {shapes.map(({ f, light, shine, digits, frame, glass }) => (
          <g key={f.value}>
            <polygon points={frame} fill={mixGrey(light, 60, 226)} stroke={mixGrey(light + 0.25, 80, 255)} strokeWidth="1.200" strokeLinejoin="round" />
            <polygon points={glass} fill={mixGrey(shine * 0.55 + light * 0.1, 18, 120)} stroke="#0008" strokeWidth=".8" strokeLinejoin="round" />
            {digits.map((d, i) => <polygon key={i} points={d.points} fill="#fff" fillOpacity=".055" />)}
          </g>
        ))}
      </svg>
      <svg viewBox="-80 -80 160 160" aria-hidden="true">
        {shapes.flatMap(({ f, digits }) => digits.filter((d) => d.on).map((d, i) => (
          <polygon key={`${f.value}-${i}`} points={d.points} className={live && f === top ? 'die-seg live' : 'die-seg'} />
        )))}
      </svg>
    </>
  );
}

type Body = { x: number; y: number; z: number; vx: number; vy: number; vz: number; m: Mat; spin: Vec };
const random = (size: number) => (Math.random() - 0.5) * 2 * size;

/** `lift` is called when the die is clicked while the tray still lies on the desk. */
export function D20Front({ held, still, lift }: { held: boolean; still: boolean; lift: () => void }) {
  const s = useSampler();
  const body = useRef<Body>({ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, m: resting(20), spin: [0, 0, 0] });
  const frame = useRef(0);
  const [, redraw] = useState(0);
  const [result, setResult] = useState(0);
  const drag = useRef<{ x: number; y: number; bx: number; by: number; scale: number; moved: boolean; trail: { x: number; y: number; t: number }[] } | null>(null);
  useEffect(() => () => cancelAnimationFrame(frame.current), []);

  const land = () => {
    const { value } = topFace(body.current.m);
    setResult(value);
    roll(value);
  };
  const throwDie = (vx: number, vy: number) => {
    cancelAnimationFrame(frame.current);
    const b = body.current;
    setResult(0);
    if (still) {
      b.m = resting(1 + Math.floor(Math.random() * 20));
      playKnock(0.6);
      land();
      return;
    }
    Object.assign(b, { vx, vy, vz: 260 + Math.random() * 160, z: Math.max(b.z, 6), spin: [random(16) - vy / R, random(16) + vx / R, random(9)] as Vec });
    let last = performance.now();
    let left = 0;
    let flat: { axis: Vec; angle: number; done: number } | null = null;
    const loop = (now: number) => {
      left = Math.min(0.05, left + (now - last) / 1000);
      last = now;
      for (const dt = 1 / 240; left > dt; left -= dt) {
        if (flat) {
          // Tips over onto its nearest face, faster as it falls.
          const step = Math.min(flat.angle - flat.done, (0.8 + flat.done * 14) * dt);
          b.m = turn(b.m, flat.axis, step);
          flat.done += step;
          if (flat.angle - flat.done > 1e-4) continue;
          if (flat.angle > 0.12) playKnock(0.08);
          redraw(now);
          land();
          return;
        }
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        b.z += b.vz * dt;
        b.vz -= 2600 * dt;
        if (b.z <= 0) {
          b.z = 0;
          if (b.vz < -90) {
            playKnock(Math.min(1, -b.vz / 700));
            b.vz *= -0.42;
            b.spin = [b.spin[0] * 0.5 + random(5), b.spin[1] * 0.5 + random(5), b.spin[2] * 0.6];
          } else b.vz = 0;
          // On the floor it rolls instead of sliding.
          const grip = b.vz === 0 ? 1 : 0.4;
          b.spin = [b.spin[0] + (-b.vy / R - b.spin[0]) * grip, b.spin[1] + (b.vx / R - b.spin[1]) * grip, b.spin[2] * 0.985];
          const slow = Math.exp(-2.6 * dt);
          b.vx *= slow;
          b.vy *= slow;
        }
        for (let i = 0; i < 6; i++) {
          const a = (Math.PI / 3) * i + Math.PI / 6;
          const nx = Math.cos(a);
          const ny = Math.sin(a);
          const over = b.x * nx + b.y * ny - (WALL - R * 0.86);
          const speed = b.vx * nx + b.vy * ny;
          if (over <= 0) continue;
          b.x -= nx * over;
          b.y -= ny * over;
          if (speed <= 0) continue;
          b.vx -= nx * speed * 1.55;
          b.vy -= ny * speed * 1.55;
          if (speed > 60) playKnock(Math.min(1, speed / 1300));
        }
        if (b.z === 0 && b.vz === 0 && Math.hypot(b.vx, b.vy) < 55) flat = { ...levelling(b.m, topFace(b.m)), done: 0 };
        else b.m = turn(b.m, b.spin, Math.hypot(...b.spin) * dt);
      }
      redraw(now);
      frame.current = requestAnimationFrame(loop);
    };
    frame.current = requestAnimationFrame(loop);
  };
  const toss = () => {
    const a = Math.random() * Math.PI * 2;
    throwDie(Math.cos(a) * 900, Math.sin(a) * 900);
  };

  const onPointerDown = (e: PointerEvent<HTMLElement>) => {
    if (e.button !== 0) return;
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    const b = body.current;
    drag.current = { x: e.clientX, y: e.clientY, bx: b.x, by: b.y, scale: e.currentTarget.getBoundingClientRect().width / 150, moved: false, trail: [] };
  };
  const onPointerMove = (e: PointerEvent) => {
    const d = drag.current;
    if (!d) return;
    const dx = (e.clientX - d.x) / d.scale;
    const dy = (e.clientY - d.y) / d.scale;
    if (!d.moved && Math.hypot(e.clientX - d.x, e.clientY - d.y) < 6) return;
    d.moved = true;
    d.trail = [...d.trail.slice(-5), { x: dx, y: dy, t: e.timeStamp }];
    if (still) return;
    cancelAnimationFrame(frame.current);
    const b = body.current;
    const reach = Math.min(1, (WALL - R * 0.8) / (Math.hypot(d.bx + dx, d.by + dy) || 1));
    b.x = (d.bx + dx) * reach;
    b.y = (d.by + dy) * reach;
    b.z = 46;
    redraw(e.timeStamp);
  };
  const onPointerUp = (e: PointerEvent) => {
    const d = drag.current;
    drag.current = null;
    if (!d) return;
    if (!d.moved) return held ? toss() : lift();
    const [first, last] = [d.trail[0], d.trail[d.trail.length - 1]];
    const time = Math.max(16, e.timeStamp - first.t) / 1000;
    const [vx, vy] = [(last.x - first.x) / time, (last.y - first.y) / time];
    const speed = Math.hypot(vx, vy);
    // A slow let-go still tumbles a little, so every throw is a throw.
    if (speed < 40) return toss();
    const k = Math.min(1900, Math.max(500, speed)) / speed;
    throwDie(vx * k, vy * k);
  };

  const b = body.current;
  const moving = b.z > 0;
  return (
    <>
      <Layer z={4} w={w} h={h}>
        <path d={trayShape} fill="#5d6266" />
        <path d={outline(172)} fill="#a9cfc0" />
        <path d={outline(172)} fill="url(#rubber)" />
        <path d={outline(172)} fill="url(#tray-shade)" />
        <path d={outline(120)} fill="none" stroke="#86b3a2" strokeWidth="1.500" />
        <g className="print green"><text x={CX} y={CY + 136} textAnchor="middle">1 clears it, 20 fills it</text></g>
      </Layer>
      <div className="mat die-shadow" style={{ left: CX, top: CY, transform: `translate3d(${b.x + 10 + b.z * 0.7}px,${b.y + 12 + b.z * 0.7}px,5px) scale(${1 + b.z / 260})`, opacity: 0.5 / (1 + b.z / 60) }} />
      {[9, 14, 19, 24].map((z) => (
        <Layer key={z} z={z} w={w} h={h}>
          <path fillRule="evenodd" d={`${outline(191)}${outline(172)}`} fill={z === 24 ? 'url(#metal)' : '#7d8286'} stroke={z === 24 ? '#e7eaec' : 'none'} />
          <path d="M150 380H290V480Q290 492 278 492H162Q150 492 150 480Z" fill={z === 24 ? 'url(#metal)' : '#7d8286'} />
          {z === 24 && (
            <>
              {hex(183).map(([x, y], i) => <Screw key={i} x={x} y={y} r={5} turn={i * 25} />)}
              <g className="print"><text x="220" y="404" textAnchor="middle">undo the throw</text></g>
            </>
          )}
        </Layer>
      ))}
      <Layer z={25} w={w} h={h} live><rect className={s.bank.undo.length ? 'led on' : 'led'} x="272" y="470" width="8" height="5" rx="1" /></Layer>
      <div className="controls" {...inert(!held)} style={{ transform: 'translateZ(25px)' }}>
        <Key x={174} y={414} w={92} h={50} tall={10} tone="black" label="undo the throw" disabled={!s.bank.undo.length} act={undo}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5L4 10l5 5M4 10h10q6 0 6 5t-6 5H9" /></svg>
        </Key>
      </div>
      <button type="button" className={moving ? 'die moving' : 'die'} tabIndex={held ? 0 : -1} aria-hidden={!held} aria-label={`throw the d20${result ? `, last roll ${result}` : ''}`}
        style={{ left: CX - 75, top: CY - 75, transform: `translate3d(${b.x}px,${b.y}px,${46 + b.z}px)` }}
        onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerUp} onPointerCancel={() => (drag.current = null)}
        onClick={(e) => e.detail === 0 && toss()}>
        <Die m={b.m} live={result > 0} />
      </button>
      <p className="sr-only" role="status">{result ? `rolled ${result}` : ''}</p>
    </>
  );
}

const bond = career.personality.find((p) => p.label === 'Bond')!.text;
const wrap = (text: string, width: number) =>
  text.split(' ').reduce<string[]>((lines, word) => {
    const last = lines[lines.length - 1];
    return last && last.length + word.length < width ? [...lines.slice(0, -1), `${last} ${word}`] : [...lines, word];
  }, []);

export function D20Back() {
  return (
    <>
      <Layer z={4} w={w} h={h}>
        <path d={trayShape} fill="url(#metal)" stroke="#eceff0" />
        <path d={outline(168)} fill="url(#brushed)" stroke="#7d8286" />
        {hex(148).map(([x, y], i) => (
          <g key={i}><circle cx={x} cy={y} r="17" fill="#17181a" /><circle cx={x - 2} cy={y - 2} r="13" fill="#2a2c2f" /></g>
        ))}
        {hex(183).map(([x, y], i) => <Screw key={i} x={x} y={y} r={5} turn={i * 31} />)}
        <g className="print">
          <text x={CX} y="106" textAnchor="middle" style={{ fontWeight: 700, fontSize: 24 }}>tumbler</text>
          <text x={CX} y="126" textAnchor="middle" style={{ fontSize: 12 }}>electronic d20 with tray</text>
          {wrap(`I like ${bond[0].toLowerCase()}${bond.slice(1)}`, 27).map((line, i) => <text key={line} x="110" y={180 + i * 25}>{line}</text>)}
        </g>
        <rect x="176" y="408" width="88" height="56" rx="4" fill="none" stroke="#6d7276" />
        <g className="print"><text x="220" y="441" textAnchor="middle" style={{ fontSize: 12 }}>3 v cell</text></g>
      </Layer>
    </>
  );
}
