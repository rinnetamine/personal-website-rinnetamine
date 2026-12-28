import { useEffect, useRef, type PointerEvent } from 'react';
import { knock } from './audio';
import { get, rollPattern, set, show, undoRoll } from './store';
import { Digit, Layer, press, Screw, Slab, useDesk, vars } from './parts';
import { apply, dot, FACES, mul, showing, turn, type Mat, type Vec } from './solid';
import { cam, onFrame, reduced, shadowAt, toWorld, WORLD } from './view';

export const D20 = { w: 400, h: 400 };
const C = 200;
const RADIUS = 118;
const LAMP: Vec = [-0.46, -0.52, 0.72];

interface Obstacle { x: number; y: number; w: number; h: number }
interface Frame { x: number; y: number; z: number; pose: Mat; hit: number }

/** Works out the whole throw before it starts, then rolls it backwards from the result, so the die really lands on its number. */
function plan(from: { x: number; y: number }, v: { x: number; y: number }, result: number, radius: number, walls: { l: number; r: number; t: number; b: number }, obstacles: Obstacle[]): Frame[] {
  let { x, y } = from;
  let { x: vx, y: vy } = v;
  let z = 0;
  let vz = Math.min(520, 200 + Math.hypot(vx, vy) * 0.28);
  const dt = 1 / 60;
  const path = [{ x, y, z, hit: 0 }];
  const inside = (o: Obstacle, px: number, py: number) => Math.abs(px - o.x) < o.w / 2 + radius && Math.abs(py - o.y) < o.h / 2 + radius;
  const solid = obstacles.filter((o) => !inside(o, x, y));
  while (path.length < 240) {
    let hit = 0;
    const speed = Math.hypot(vx, vy);
    if (z <= 0 && vz === 0 && speed < 14) break;
    const drag = z > 0 ? 0.998 : Math.max(0, 1 - (520 * dt) / Math.max(1, speed));
    vx *= drag; vy *= drag;
    let nx = x + vx * dt, ny = y + vy * dt;
    if (nx < walls.l || nx > walls.r) { vx *= -0.6; nx = x; hit = Math.max(hit, speed / 1400); }
    if (ny < walls.t || ny > walls.b) { vy *= -0.6; ny = y; hit = Math.max(hit, speed / 1400); }
    for (const o of solid) if (inside(o, nx, ny)) {
      if (Math.abs(x - o.x) - o.w / 2 > Math.abs(y - o.y) - o.h / 2) { vx *= -0.6; nx = x; } else { vy *= -0.6; ny = y; }
      hit = Math.max(hit, speed / 1100);
    }
    x = nx; y = ny;
    vz -= 1900 * dt;
    z += vz * dt;
    if (z <= 0) {
      z = 0;
      if (vz < -110) { hit = Math.max(hit, -vz / 620); vz *= -0.44; vx *= 0.82; vy *= 0.82; } else vz = 0;
    }
    path.push({ x, y, z, hit: Math.min(1, hit) });
  }
  let pose = showing(result);
  const frames: Frame[] = [];
  for (let i = path.length - 1; i >= 0; i--) {
    frames.unshift({ ...path[i], pose });
    if (!i) break;
    const dx = path[i].x - path[i - 1].x, dy = path[i].y - path[i - 1].y;
    const length = Math.hypot(dx, dy);
    if (length > 0.01) pose = mul(turn([-dy / length, dx / length, 0], -length / radius), pose);
  }
  return frames;
}

const TRI = '0,-1 .866,.5 -.866,.5';
const corner = [[0, -1], [0.866, 0.5], [-0.866, 0.5]];

function FaceArt({ number }: { number: number }) {
  const digits = String(number);
  return (
    <>
      <polygon points={TRI} fill="#d2d6d8" stroke="#f7f8f8" strokeWidth=".018" strokeLinejoin="round" />
      <polygon points={TRI} transform="scale(.93)" fill="none" stroke="#8d9396" strokeWidth=".012" />
      {/* smoked window, bevelled into the metal */}
      <polygon points="-.12,-.62 .12,-.62 .6,.21 .48,.42 -.48,.42 -.6,.21" fill="#7d8386" transform="translate(.012 .014)" />
      <polygon points="-.12,-.62 .12,-.62 .6,.21 .48,.42 -.48,.42 -.6,.21" fill="#101314" transform="scale(.965)" />
      <polygon points="-.12,-.6 .0,-.6 -.3,.4 -.46,.4 -.57,.21" fill="#fff" opacity=".05" />
      {corner.map(([x, y], i) => (
        <g key={i} transform={`translate(${x * 0.8} ${y * 0.8})`}>
          <circle r=".05" fill="#6d7376" /><circle r=".04" fill="#e8eaea" /><path d="M-.03 0H.03" stroke="#55595c" strokeWidth=".013" transform={`rotate(${i * 50 + number * 17})`} />
        </g>
      ))}
      <g className="number" transform="translate(0 .02) scale(.0112)">
        {digits.length === 2
          ? <><Digit char={digits[0]} x={-32} y={-26} /><Digit char={digits[1]} x={4} y={-26} /></>
          : <Digit char={digits} x={-14} y={-26} />}
      </g>
    </>
  );
}

export function D20Front({ at, scale, obstacles }: { at: { x: number; y: number }; scale: number; obstacles: Obstacle[] }) {
  const roll = useDesk((s) => s.roll);
  const canUndo = useDesk((s) => s.undo !== null);
  const held = useDesk((s) => s.held === 'd20');
  const die = useRef<HTMLButtonElement>(null);
  const shadow = useRef<HTMLElement>(null);
  const faces = useRef<(SVGGElement | null)[]>([]);
  const shades = useRef<(SVGPolygonElement | null)[]>([]);
  // Position is in desk units, measured from the middle of the cradle.
  const body = useRef({ x: 0, y: 0, z: 0, pose: showing(20), lit: 20, dirty: true });
  const run = useRef<{ frames: Frame[]; start: number; at: number; result: number } | null>(null);
  const home = useRef<{ x: number; y: number; start: number } | null>(null);
  const grab = useRef<{ px: number; py: number; ox: number; oy: number; moved: boolean; trail: { x: number; y: number; t: number }[] } | null>(null);

  const settle = (result: number) => { rollPattern(result); show(String(result)); };

  const launch = (v: { x: number; y: number }) => {
    const result = 1 + Math.floor(Math.random() * 20);
    const b = body.current;
    home.current = null;
    if (reduced.matches) {
      Object.assign(b, { x: 0, y: 0, z: 0, pose: showing(result), lit: result, dirty: true });
      knock(0.8);
      settle(result);
      return;
    }
    const inHand = get().held === 'd20';
    const radius = RADIUS * scale;
    const lo = toWorld(0, 0), hi = toWorld(cam.w, cam.h);
    const walls = inHand
      ? { l: -9, r: 9, t: -9, b: 9 }
      : {
          l: Math.max(lo.x, 0) + radius * 1.2 - at.x, r: Math.min(hi.x, WORLD.w) - radius * 1.2 - at.x,
          t: Math.max(lo.y, 0) + radius * 1.3 - at.y, b: Math.min(hi.y, WORLD.h) - radius * 1.3 - at.y,
        };
    const from = { x: Math.min(walls.r, Math.max(walls.l, b.x)), y: Math.min(walls.b, Math.max(walls.t, b.y)) };
    const blocks = inHand ? [] : obstacles.map((o) => ({ ...o, x: o.x - at.x, y: o.y - at.y }));
    run.current = { frames: plan(from, v, result, radius, walls, blocks), start: performance.now(), at: 0, result };
  };

  const throwInPlace = () => {
    const angle = Math.random() * Math.PI * 2;
    launch({ x: Math.cos(angle) * 760, y: Math.sin(angle) * 760 });
  };

  useEffect(() => {
    if (held && (body.current.x || body.current.y) && !run.current) home.current = { x: body.current.x, y: body.current.y, start: performance.now() };
  }, [held]);

  useEffect(() => {
    let rx = NaN, ry = NaN;
    return onFrame((now) => {
      const b = body.current;
      const r = run.current;
      if (r) {
        const target = Math.min(r.frames.length - 1, Math.floor(((now - r.start) / 1000) * 60));
        for (; r.at < target; r.at++) if (r.frames[r.at + 1].hit > 0.05) knock(r.frames[r.at + 1].hit);
        const frame = r.frames[Math.max(0, target)];
        Object.assign(b, { x: frame.x, y: frame.y, z: frame.z, pose: frame.pose, dirty: true });
        b.lit = target === r.frames.length - 1 ? r.result : 0;
        if (b.lit) { run.current = null; settle(r.result); }
      }
      if (home.current) {
        const t = Math.min(1, (now - home.current.start) / (reduced.matches ? 1 : 420));
        const left = (1 - t) ** 3;
        Object.assign(b, { x: home.current.x * left, y: home.current.y * left, z: Math.sin(Math.PI * t) * 60, dirty: true });
        if (t === 1) home.current = null;
      }
      // Only the die knows its true shape, so it leans with the camera by itself.
      const lean = get().held === 'd20' ? 0 : 0.22;
      if (!b.dirty && Math.abs(rx - cam.rx) < 0.01 && Math.abs(ry - cam.ry) < 0.01) return;
      b.dirty = false;
      ({ rx, ry } = cam);
      draw(mul(turn([1, 0, 0], lean + (rx * Math.PI) / 180), turn([0, 1, 0], (ry * Math.PI) / 180)));
    });

    function draw(view: Mat) {
      const b = body.current;
      const pose = mul(view, b.pose);
      const lift = b.z / scale;
      die.current!.style.transform = `translate3d(${b.x / scale}px, ${b.y / scale}px, ${46 + lift}px)`;
      const cast = shadowAt(at.x + b.x, at.y + b.y);
      const tall = Math.hypot(b.x, b.y) > 60 * scale ? 40 : 18; // the cradle floor is closer than the desk
      shadow.current!.style.transform = `translate3d(${b.x / scale + cast.x * (tall + lift)}px, ${b.y / scale + cast.y * (tall + lift)}px, ${tall === 18 ? 27 : 1}px) scale(${1 + lift / 700})`;
      shadow.current!.style.opacity = String(Math.max(0.2, 0.62 - lift / 500));
      FACES.forEach((face, i) => {
        const g = faces.current[i]!;
        const n = apply(pose, face.centre);
        g.style.display = n[2] > 0.02 ? '' : 'none';
        if (n[2] <= 0.02) return;
        const u = apply(pose, face.right), v = apply(pose, face.up);
        // Face radius is the length of `up`; art is drawn with that radius as 1.
        g.setAttribute('transform', `matrix(${u[0] * RADIUS} ${u[1] * RADIUS} ${-v[0] * RADIUS} ${-v[1] * RADIUS} ${n[0] * RADIUS} ${n[1] * RADIUS})`);
        const light = Math.max(0, dot(n, LAMP)) / 0.795;
        shades.current[i]!.style.opacity = String(Math.min(0.78, Math.max(0, 0.8 - light * 0.8)));
        g.classList.toggle('lit', face.number === b.lit);
      });
    }
  }, [at.x, at.y, scale]);

  const onPointerDown = (e: PointerEvent) => {
    if (e.button !== 0 || run.current) return;
    e.stopPropagation();
    if (get().held !== null) { if (get().held === 'd20') return; set({ held: null, view: 'front' }); }
    e.currentTarget.setPointerCapture(e.pointerId);
    const p = toWorld(e.clientX, e.clientY);
    home.current = null;
    grab.current = { px: e.clientX, py: e.clientY, ox: p.x - body.current.x, oy: p.y - body.current.y, moved: false, trail: [] };
  };
  const onPointerMove = (e: PointerEvent) => {
    const g = grab.current;
    if (!g) return;
    if (!g.moved && Math.hypot(e.clientX - g.px, e.clientY - g.py) < 7) return;
    g.moved = true;
    if (reduced.matches) return;
    const b = body.current;
    const p = toWorld(e.clientX, e.clientY);
    const x = p.x - g.ox, y = p.y - g.oy;
    const dx = x - b.x, dy = y - b.y, length = Math.hypot(dx, dy);
    if (length > 0.01) b.pose = mul(turn([-dy / length, dx / length, 0], length / (RADIUS * scale * 2.2)), b.pose);
    Object.assign(b, { x, y, z: 46, lit: 0, dirty: true });
    g.trail = [...g.trail.filter((q) => e.timeStamp - q.t < 90), { x, y, t: e.timeStamp }];
  };
  const onPointerUp = (e: PointerEvent) => {
    const g = grab.current;
    grab.current = null;
    if (!g) return;
    if (!g.moved) { set({ held: 'd20', view: 'front', zoom: 1, look: null }); return; }
    const first = g.trail[0], last = g.trail[g.trail.length - 1];
    const dt = first && e.timeStamp - first.t < 160 ? Math.max(0.016, (e.timeStamp - first.t) / 1000) : 1;
    let vx = first ? (last.x - first.x) / dt : 0, vy = first ? (last.y - first.y) / dt : 0;
    const speed = Math.hypot(vx, vy);
    // Even a gentle drop tips the die over.
    const want = Math.min(2100, Math.max(420, speed * 1.1));
    if (speed < 1) { vx = 0.8; vy = 0.6; }
    const k = want / Math.max(1, Math.hypot(vx, vy));
    launch({ x: vx * k, y: vy * k });
  };

  return (
    <>
      <Slab from={2} to={24} gap={4} w={400} h={400}><path d={PUCK} fill="var(--metal-side)" /></Slab>
      <Layer z={24} w={400} h={400}>
        <path d={PUCK} fill="url(#puck)" stroke="#fff" strokeWidth="1.500" />
        <path d={PUCK} fill="none" stroke="#a9adaf" strokeWidth=".8" transform="translate(6 6) scale(.97)" />
        <circle cx={C} cy={C} r="134" fill="var(--metal-side)" /><circle cx={C} cy={C} r="131" fill="url(#well)" />
        <circle cx={C} cy={C} r="104" fill="none" stroke="#42474a" /><circle cx={C} cy={C} r="60" fill="none" stroke="#42474a" />
        <g className="label" fill="#33383b" fontSize="11">
          <text x="80" y="82" fontSize="13" transform="rotate(-45 80 82)" textAnchor="middle">odds 20</text>
          {[1, 5, 10, 15, 20].map((n) => {
            const a = ringAngle(n);
            return <text key={n} x={C + Math.cos(a) * 162} y={C + Math.sin(a) * 162 + 4} textAnchor="middle">{n}</text>;
          })}
        </g>
        <Screw x={34} y={200} turn={15} /><Screw x={366} y={200} turn={44} />
      </Layer>
      <Layer z={25} w={400} h={400} glow>
        {Array.from({ length: 20 }, (_, i) => {
          const a = ringAngle(i + 1);
          return <rect key={i} className={`tick ${roll !== null && i < roll ? 'lit' : ''}`} x="-2.500" y="-5" width="5" height="10" rx="1.500" transform={`translate(${C + Math.cos(a) * 143} ${C + Math.sin(a) * 143}) rotate(${(a * 180) / Math.PI + 90})`} />;
        })}
      </Layer>
      <i ref={shadow} className="die-shadow" style={vars({ left: C - RADIUS, top: C - RADIUS, width: RADIUS * 2, height: RADIUS * 2 })} />
      <button ref={die} type="button" className="die" style={{ left: C - RADIUS - 4, top: C - RADIUS - 4, width: RADIUS * 2 + 8, height: RADIUS * 2 + 8 }}
        aria-label={roll === null ? 'throw the d20' : `throw the d20, last roll ${roll}`}
        onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerUp} onPointerCancel={() => { grab.current = null; }}
        onClick={(e) => { e.stopPropagation(); if (!run.current && (e.detail === 0 || held)) throwInPlace(); }}>
        <svg viewBox={`${-RADIUS - 4} ${-RADIUS - 4} ${RADIUS * 2 + 8} ${RADIUS * 2 + 8}`} aria-hidden="true">
          {FACES.map((face, i) => (
            <g key={face.number} ref={(el) => { faces.current[i] = el; }}>
              <g className="metal"><g transform="scale(1)"><FaceArt number={face.number} /></g>
                <polygon ref={(el) => { shades.current[i] = el; }} points={TRI} fill="#0d1215" /></g>
              <g className="glow" transform="translate(0 .02) scale(.0112)">
                {String(face.number).length === 2
                  ? <><Digit char={String(face.number)[0]} x={-32} y={-26} /><Digit char={String(face.number)[1]} x={4} y={-26} /></>
                  : <Digit char={String(face.number)} x={-14} y={-26} />}
              </g>
            </g>
          ))}
        </svg>
      </button>
      <button type="button" className="key undo" disabled={!canUndo} aria-label="undo the roll" {...press(undoRoll)}
        style={{ left: C - 50, top: 348 }}>
        <i className="cast" /><i className="wall mat" /><i className="wall two mat" /><i className="cap mat">undo</i>
      </button>
    </>
  );
}

// Twenty lights run clockwise and leave a gap above the undo key.
const ringAngle = (n: number) => ((130 + ((n - 1) / 19) * 280) * Math.PI) / 180;
const PUCK = 'M200 4A196 196 0 0 1 300 368.500V384a12 12 0 0 1-12 12H112a12 12 0 0 1-12-12V368.500A196 196 0 0 1 200 4Z';

export function D20Back() {
  return (
    <>
      <Layer z={0} w={400} h={400}>
        <path d={PUCK} fill="url(#puck)" stroke="#fff" />
        <circle cx={C} cy={C} r="150" fill="none" stroke="#b5b9bb" /><circle cx={C} cy={C} r="147" fill="none" stroke="#fff" />
        <Screw x={200} y={30} /><Screw x={66} y={300} turn={48} /><Screw x={334} y={300} turn={9} />
        <g className="label" fill="#5d6366" fontSize="8.500"><text x="200" y="76" fontSize="11" textAnchor="middle" fill="#2c3033">odds 20</text><text x="178" y="374" textAnchor="middle">cr2032 3v / rev b</text></g>
      </Layer>
      {[[52, 128], [348, 128], [128, 340], [272, 340]].map(([x, y]) => (
        <Slab key={x} from={1} to={8} gap={2} x={x - 14} y={y - 14} w={28} h={28}><circle cx={x} cy={y} r="13" fill="#2b2f31" stroke="#3c4144" /></Slab>
      ))}
      <div className="guide mat" style={{ left: 92, top: 108, width: 216 }}>
        <p>drag the die and let go.</p>
        <p>1 leaves the pocket operator’s pattern almost empty, 20 fills it up.</p>
        <p>undo brings the old pattern back.</p>
      </div>
    </>
  );
}
