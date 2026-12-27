import { useContext, useEffect, useRef, useState, type PointerEvent } from 'react';
import { jobs, schools, type JobId, type ProjectId, type SchoolId } from './cv';
import Die, { type DieHandle } from './Die';
import { machines, WELL } from './machines';
import { box, circle, EngineRef, Lamp, Layer, shadowOf, Slab } from './parts';
import { sound } from './sound';

export type TileId = JobId | SchoolId;
const W = 222, H = 200, TALL = 18;
export const BOARD = { w: 678, h: 612 };

/** Swedbank in the middle touches every other tile; the rest sit around it, columns half a step apart. */
const PLACE: Record<TileId, [number, number]> = {
  swedbank: [226, 204], tsi: [452, 102], lmt: [226, 0], avbaltic: [0, 102], gongu: [0, 306], offseq: [226, 408], rvt: [452, 306],
};
/** The round a rolled pawn walks. Each step is to a touching tile. */
const ROUND: TileId[] = ['swedbank', 'tsi', 'lmt', 'avbaltic', 'gongu', 'offseq', 'rvt'];
const PEG: [number, number] = [193, 141];

const tab = (n: number) => `a9,9 0 1 1 ${n}`;
const socket = (n: number) => `a11,11 0 1 0 ${n}`;
const OUTLINE = `M6,0H100.2${socket(21.6)},0H${W - 6}a6,6 0 0 1 6,6V42.3${tab(0)},13.4V144.3${tab(0)},13.4V${H - 6}a6,6 0 0 1 -6,6H117.7${tab(-13.4)},0H6a6,6 0 0 1 -6,-6V161.8${socket(0)},-21.6V59.8${socket(0)},-21.6V6a6,6 0 0 1 6,-6Z`;
const HOLED = OUTLINE + box(17, 87, WELL.w, WELL.h, 7) + circle(PEG[0], PEG[1], 7);

const TILES = [...jobs, ...schools].map((t) => ({ id: t.id as TileId, name: 'short' in t ? t.short : t.org, org: t.org, role: t.role, dates: t.dates, school: 'short' in t }));

function Tile({ tile, here, onPick }: { tile: (typeof TILES)[number]; here: boolean; onPick: () => void }) {
  const [x, y] = PLACE[tile.id];
  const Machine = machines[tile.id];
  const w = W + 16, h = H + 16;
  return (
    <div className={`tile ${tile.school ? 'school' : ''}`} style={{ transform: `translate3d(${x}px,${y}px,0)` }}>
      <Slab d={OUTLINE} w={w} h={h} z0={0.5} z1={4} side="#6d757c" cap="#1a1e22" edge="none" />
      <div className="well"><Machine /></div>
      <Slab d={HOLED} w={w} h={h} z0={5} z1={TALL} step={4} side={tile.school ? '#12307f' : '#a3abb1'} cap={tile.school ? '#1f47c8' : '#f6f7f8'} edge={tile.school ? '#6f8dff' : '#fff'} />
      <div className="tile-text m" aria-hidden="true">
        <b>{tile.name}</b><span>{tile.role}</span><span>{tile.dates}</span>
      </div>
      <button className="hit tile-hit" onClick={onPick} aria-current={here || undefined}
        aria-label={`${tile.org}, ${tile.role}, ${tile.dates}`} />
    </div>
  );
}

function Pawn() {
  const discs = [[0, 17], [3, 17], [6, 15], [9, 10], [13, 8], [17, 7], [21, 7], [25, 8], [28, 11.5], [31, 13], [34, 13], [37, 11], [39.5, 7]];
  return <>{discs.map(([z, r], i) => (
    <Layer key={z} z={z} w={40} h={40}>
      <circle cx="20" cy="20" r={r} fill={i === 12 ? '#ff8a58' : i > 9 ? '#ff6a30' : ['#b93a0b', '#d8460f', '#ff5a1f'][i % 3 ? 1 : 0]} />
      {i === 12 && <circle cx="17" cy="16.5" r="2.4" fill="#ffd2bd" />}
    </Layer>
  ))}</>;
}

export default function Board({ x, y, at, onLand, inert }: { x: number; y: number; at: TileId; onLand: (id: TileId) => void; inert: boolean }) {
  const lamp = useContext(Lamp);
  const engine = useContext(EngineRef);
  const pawn = useRef<HTMLDivElement>(null);
  const pawnShadow = useRef<SVGSVGElement>(null);
  const die = useRef<DieHandle>(null);
  const [said, setSaid] = useState('');
  const [busy, setBusy] = useState(false);
  const drag = useRef<{ px: number; py: number; x: number; y: number } | null>(null);
  const pos = useRef<[number, number]>(spot(at));

  function spot(id: TileId): [number, number] { return [PLACE[id][0] + PEG[0], PLACE[id][1] + PEG[1]]; }
  function put(px: number, py: number, lift = 0) {
    pos.current = [px, py];
    pawn.current!.style.transform = `translate3d(${px - 20}px,${py - 20}px,${TALL + lift}px)`;
    const s = 26 + lift;
    pawnShadow.current!.style.transform = `translate3d(${px + ((x + px - lamp.x) * lift) / 460}px,${py + ((y + py - lamp.y) * lift) / 460}px,${TALL + 0.4}px)`;
    pawnShadow.current!.style.opacity = String(26 / s);
  }
  useEffect(() => { if (!busy && !drag.current) put(...spot(at)); });

  /** Hop from tile to tile; the pawn arcs over the board and knocks down on each one. */
  const walk = (stops: TileId[], each: number) => new Promise<void>((done) => {
    if (engine.calm.matches || !stops.length) { if (stops.length) put(...spot(stops[stops.length - 1])); done(); return; }
    let from = pos.current; let i = 0; let began = performance.now();
    const frame = (now: number) => {
      const t = Math.min(1, (now - began) / each);
      const to = spot(stops[i]);
      put(from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t, Math.sin(t * Math.PI) * 46);
      if (t === 1) {
        sound.step();
        from = to; began = now;
        if (++i === stops.length) { done(); return; }
      }
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  });

  const go = async (stops: TileId[], each = 320) => {
    if (busy) return;
    setBusy(true);
    await walk(stops, each);
    setBusy(false);
    onLand(stops[stops.length - 1]);
  };

  const roll = async () => {
    if (busy) return;
    setBusy(true);
    const n = 1 + Math.floor(Math.random() * 20);
    await die.current!.roll(n, engine.calm.matches);
    const start = ROUND.indexOf(at);
    const stops = Array.from({ length: n }, (_, i) => ROUND[(start + i + 1) % ROUND.length]);
    const last = stops[n - 1];
    setSaid(`Rolled ${n}. ${TILES.find((t) => t.id === last)!.org}.`);
    await walk(stops, n > 8 ? 150 : 230);
    setBusy(false);
    onLand(last);
  };

  const down = (e: PointerEvent) => {
    if (busy) return;
    e.stopPropagation();
    pawn.current!.setPointerCapture(e.pointerId);
    drag.current = { px: e.clientX, py: e.clientY, x: pos.current[0], y: pos.current[1] };
  };
  const move = (e: PointerEvent) => {
    const d = drag.current;
    if (d) put(d.x + (e.clientX - d.px) / engine.s, d.y + (e.clientY - d.py) / engine.s, 30);
  };
  const up = () => {
    if (!drag.current) return;
    drag.current = null;
    const [px, py] = pos.current;
    const to = ROUND.reduce((a, b) => (Math.hypot(px - spot(a)[0] + 82, py - spot(a)[1] + 41) <= Math.hypot(px - spot(b)[0] + 82, py - spot(b)[1] + 41) ? a : b));
    put(...spot(to));
    sound.step();
    onLand(to);
  };

  return (
    <div className="board" style={{ transform: `translate3d(${x}px,${y}px,0)` }} {...(inert ? { inert: '' } : {})} role="group" aria-label="Experience and education">
      <svg className="shadow" width={BOARD.w} height={BOARD.h} aria-hidden="true">
        {TILES.map((t) => {
          const [tx, ty] = PLACE[t.id];
          return <g key={t.id} transform={`translate(${tx} ${ty})`}>{shadowOf(OUTLINE, TALL, x + tx + W / 2, y + ty + H / 2, lamp)}</g>;
        })}
      </svg>
      {TILES.map((t) => <Tile key={t.id} tile={t} here={t.id === at} onPick={() => void go([t.id])} />)}
      <svg ref={pawnShadow} className="shadow" width="2" height="2" aria-hidden="true">
        {shadowOf(circle(0, 0, 14), 40, x + spot(at)[0], y + spot(at)[1], lamp)}
      </svg>
      <div ref={pawn} className="pawn" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}><Pawn /></div>
      <div className="die-spot" style={{ transform: 'translate3d(104px,590px,0)' }}>
        <Die ref={die} start={20} />
        <button className="hit die-hit" onClick={() => void roll()} aria-label="Roll the d20 to move the pawn" />
      </div>
      <p className="sr" aria-live="polite">{said}</p>
    </div>
  );
}

/** Turned and milled metal: the hackathon trophies and the CTF plate. */
export function Trophies({ x, y, onPick, inert }: { x: number; y: number; onPick: (id: ProjectId) => void; inert: boolean }) {
  const lamp = useContext(Lamp);
  const tri = 'M44,7C49,4 55,4 60,7Q66,11 69,17L95,64Q99,72 94,79Q89,86 80,86H24Q15,86 10,79Q5,72 9,64L35,17Q38,11 44,7Z';
  const plate = box(1, 1, 198, 52, 5);
  const things = [
    { id: 'my-vsaa' as const, dx: 8, dy: 0, w: 104, h: 104, d: circle(52, 48, 44), tall: 30, name: 'My VSAA, 1st place' },
    { id: 'octa-coach' as const, dx: 114, dy: 4, w: 104, h: 104, d: tri, tall: 22, name: 'OCTA Coach, 3rd place' },
    { id: 'martina-ctf' as const, dx: 13, dy: 112, w: 200, h: 54, d: plate, tall: 5, name: 'Mārtiņa CTF 2026, 7th of 115 teams' },
  ];
  return (
    <div className="board" style={{ transform: `translate3d(${x}px,${y}px,0)` }} {...(inert ? { inert: '' } : {})} role="group" aria-label="Competition results">
      {things.map((t) => (
        <div key={t.id} className="tile" style={{ transform: `translate3d(${t.dx}px,${t.dy}px,0)` }}>
          <svg className="shadow" width={t.w} height={t.h} aria-hidden="true">{shadowOf(t.d, t.tall, x + t.dx + t.w / 2, y + t.dy + t.h / 2, lamp)}</svg>
          {t.id === 'my-vsaa' && <>
            <Slab d={t.d} w={t.w} h={t.h} z1={9} side="#7d5716" cap="url(#gold)" edge="#fff3c4" />
            <Slab d={circle(52, 48, 35)} w={t.w} h={t.h} z0={9} z1={30} side="#8b631c" cap="url(#gold)" edge="#fff3c4" />
            <Layer z={30.5} w={t.w} h={t.h}>{[31, 28.5, 26].map((r) => <circle key={r} cx="52" cy="48" r={r} fill="none" stroke="#7d571655" strokeWidth=".8" />)}
              <text x="52" y="56" textAnchor="middle" fontSize="25" fontWeight="700" fill="#4a3107">1st</text></Layer>
          </>}
          {t.id === 'octa-coach' && <>
            <Slab d={t.d} w={t.w} h={t.h} z1={22} side="#6b3a1b" cap="url(#bronze)" edge="#ffe2cd" />
            <Layer z={22.5} w={t.w} h={t.h}><path d={tri} transform="translate(8.4 9.3) scale(.838)" fill="none" stroke="#6b3a1b88" /><text x="52" y="70" textAnchor="middle" fontSize="23" fontWeight="700" fill="#3d1d08">3rd</text></Layer>
          </>}
          {t.id === 'martina-ctf' && <>
            <Slab d={t.d} w={t.w} h={t.h} z1={5} side="#68717a" cap="url(#steel)" edge="#fff" />
            <Layer z={5.5} w={t.w} h={t.h}><text x="14" y="34" fontSize="21" fontWeight="700" fill="#1a1e22">7 / 115</text><text x="92" y="33" fontSize="16.5" fill="#1a1e22" className="narrow">Mārtiņa CTF</text></Layer>
          </>}
          <button className="hit" style={{ width: t.w, height: t.h, transform: `translateZ(${t.tall + 1}px)` }} onClick={() => { sound.key(); onPick(t.id); }} aria-label={t.name} />
        </div>
      ))}
    </div>
  );
}
