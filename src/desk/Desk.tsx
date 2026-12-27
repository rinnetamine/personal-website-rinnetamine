import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type PointerEvent } from 'react';
import Board, { Trophies } from './Board';
import { CARD, EntryCard, SHEET, SkillCards, type EntryId } from './Cards';
import { person } from './cv';
import { Engine, type Pose } from './engine';
import { box, circle, Defs, EngineRef, Lamp, Layer, Obj, Screw, shadowOf, Slab } from './parts';
import PrintedCv from './PrintedCv';
import { Printer, PRINTER, Strip } from './Printer';
import { setMuted, sound } from './sound';
import type { TileId } from './Board';
import './desk.css';

/** Where things stand. Wide is planned for 1440x900, tall for a phone that drags the desk around. */
const WIDE = {
  w: 1440, h: 900, plate: [18, 20], sheet: [18, 158], printer: [30, 566], cvLabel: [316, 836],
  board: [378, 158], xpLabel: [666, 790], trophies: [836, 704], lamp: [692, 30], head: [948, 206],
  cards: [1077, 52], across: 1, skillLabel: [1077, 14], handheld: [386, 24, 208, 214],
} as const;
const TALL = {
  w: 1100, h: 1310, plate: [20, 12], sheet: [20, 148], printer: [20, 540], cvLabel: [300, 730],
  board: [378, 170], xpLabel: [666, 806], trophies: [836, 718], lamp: [650, 30], head: [910, 206],
  cards: [378, 936], across: 2, skillLabel: [378, 898], handheld: [28, 936, 300, 300],
} as const;

const PLATE = { w: 344, h: 126 };
const PLATE_OUTLINE = box(0, 0, PLATE.w, PLATE.h, 7);

function NamePlate({ at }: { at: readonly [number, number] }) {
  return (
    <Obj id="plate" x={at[0]} y={at[1]} {...PLATE} tall={7} outline={PLATE_OUTLINE}>
      <Slab d={PLATE_OUTLINE} {...PLATE} z1={7} side="#6d757c" cap="url(#steel)" />
      <header className="plate m">
        <h1>{person.name}</h1>
        <p>{person.headline}</p>
        <p>{person.location}</p>
      </header>
      <Layer z={7.6} {...PLATE}>{[[13, 13], [331, 13], [13, 113], [331, 113]].map(([x, y], i) => <Screw key={i} x={x} y={y} r={5} turn={i * 23} />)}</Layer>
    </Obj>
  );
}

function DeskLamp({ base, head, on, onSwitch }: { base: readonly [number, number]; head: readonly [number, number]; on: boolean; onSwitch: () => void }) {
  const size = { w: 150, h: 96 };
  const outline = box(0, 0, 150, 96, 20);
  const post = [base[0] + 126, base[1] + 66];
  const dx = head[0] - post[0], dy = head[1] - post[1];
  const len = Math.hypot(dx, dy);
  const cone = [[262, 70], [265, 70], [268, 67], [271, 64], [274, 61], [277, 58], [280, 55], [283, 52], [286, 49], [289, 46]];
  return (
    <>
      <div className="tile" style={{ transform: `translate3d(${base[0]}px,${base[1]}px,0)` }}>
        <svg className="shadow" width="150" height="96" aria-hidden="true">{shadowOf(outline, 16, base[0] + 75, base[1] + 48, { x: head[0], y: head[1] })}</svg>
        <Slab d={outline} {...size} z1={16} side="#0c0e10" cap="#23282c" edge="#59626a" />
        <Layer z={16.5} {...size}><circle cx="54" cy="48" r="38" fill="#15181b" stroke="#3a4147" /><Screw x={126} y={24} r={4} /></Layer>
        <Layer z={17} {...size} glow><circle cx="104" cy="24" r="3.4" fill="#ff5a1f" /></Layer>
        <div className="key round" style={{ left: 22, top: 16, width: 64, height: 64 }}>
          <button role="switch" aria-checked={on} aria-label="Desk lamp" className={on ? 'down' : ''} onClick={onSwitch} style={{ ['--z' as string]: '16px' }}>
            {[1, 4, 7, 10].map((z) => <i key={z} className="m" style={{ transform: `translateZ(${z}px)` }} />)}
            <span className="m">lamp</span>
          </button>
        </div>
      </div>
      <div className="lamp-top" style={{ transform: `translate3d(${post[0]}px,${post[1]}px,0)` }} aria-hidden="true">
        {Array.from({ length: 44 }, (_, i) => <i key={i} className="post m" style={{ transform: `translate3d(-7px,-7px,${17 + i * 6}px)` }} />)}
        {[272, 275, 278, 281].map((z) => <i key={z} className={`arm m ${z === 281 ? 'cap' : ''}`} style={{ width: len + 14, transform: `translateZ(${z}px) rotate(${Math.atan2(dy, dx)}rad) translate(-7px,-7px)` }} />)}
        <div className="tile" style={{ transform: `translate(${dx - 75}px,${dy - 75}px)` }}>
          {on && <Layer z={258} w={150} h={150} glow><circle cx="75" cy="75" r="68" fill="#fffdf4" /></Layer>}
          {cone.map(([z, r], i) => <Layer key={z} z={z} w={150} h={150}><path d={circle(75, 75, r)} fill={['#8d969d', '#dfe4e7', '#e9ecee', '#eef0f2'][Math.min(i, 3)]} /></Layer>)}
          <Layer z={291} w={150} h={150}><circle cx="75" cy="75" r="45" fill="#f7f8f9" stroke="#fff" />
            {[...Array(9)].map((_, i) => { const x = 51 + i * 6, l = Math.sqrt(30 * 30 - (x - 75) ** 2) * 0.8; return <path key={i} d={`M${x},${75 - l}V${75 + l}`} stroke="#59626a" strokeWidth="2.4" strokeLinecap="round" />; })}</Layer>
        </div>
      </div>
    </>
  );
}

function Tape({ at: [x, y, w, h], children }: { at: readonly [number, number, number, number]; children: string }) {
  return (
    <svg className="tape m" width={w} height={h} style={{ transform: `translate3d(${x}px,${y}px,.2px)` }}>
      <g fill="#f8f9f9" stroke="#0002" strokeWidth=".5">
        {[[0, 0, 0], [w, 0, 90], [w, h, 180], [0, h, 270]].map(([a, b, r]) => <g key={r} transform={`translate(${a} ${b}) rotate(${r})`}><path d="M0,0L52,.6L51,3L53,6L51.4,9L52.4,11.6L0,11Z" /><path d="M0,0L11.4,0L11,50L8,49L5,51L2.6,49.4L.4,50.6Z" /></g>)}
      </g>
      <text x={w / 2} y={h / 2} textAnchor="middle" fontSize="19" fontWeight="600" fill="#23282c">{children}</text>
      <text x={w / 2} y={h / 2 + 23} textAnchor="middle" fontSize="16.5" fill="#23282c">handheld goes here</text>
    </svg>
  );
}

const Label = ({ at, children }: { at: readonly [number, number]; children: string }) => (
  <span className="label m" style={{ transform: `translate3d(${at[0]}px,${at[1]}px,.4px)` }}>{children}</span>
);

function useViewport() {
  const [v, set] = useState({ w: innerWidth, h: innerHeight });
  useEffect(() => {
    const f = () => set({ w: innerWidth, h: innerHeight });
    addEventListener('resize', f);
    return () => removeEventListener('resize', f);
  }, []);
  return v;
}

export default function Desk() {
  const view = useViewport();
  const phone = view.w < 760;
  const plan = phone ? TALL : WIDE;
  // Below this the print on the tiles gets too small to read, so the desk is dragged instead of shrunk.
  const scale = phone ? 1 : Math.max(0.97, Math.min(1.7, view.w / plan.w, view.h / plan.h));

  const [entry, setEntry] = useState<EntryId>('swedbank');
  const [tile, setTile] = useState<TileId>('swedbank');
  const [held, setHeld] = useState<string | null>(null);
  const [flipped, setFlipped] = useState(false);
  const [on, setOn] = useState(true);
  const [mute, setMute] = useState(false);
  const [torn, setTorn] = useState(false);

  const [engine] = useState(() => new Engine());
  const lamp = useMemo(() => ({ x: plan.head[0], y: plan.head[1] }), [plan]);

  useEffect(() => () => engine.stop(), [engine]);

  useLayoutEffect(() => { engine.layout(plan.w, plan.h, scale, lamp); }, [plan, scale, lamp, view]);

  // The strip and the printer under it are sized together so the paper meets the slot.
  const stripW = Math.min(560, view.w - 28);
  const dockK = stripW / PRINTER.paper;
  const dockH = Math.round((phone ? 114 : 100) * dockK);

  useLayoutEffect(() => {
    let pose: Pose | null = null;
    if (held === 'printer') pose = { x: 0, y: view.h / 2 - dockH, k: dockK, ax: PRINTER.w / 2, ay: PRINTER.slot, az: PRINTER.tall, flat: true };
    else if (held) {
      const size = held === 'sheet' ? SHEET : CARD;
      const k = Math.min((view.w - 28) / size.w, (view.h - 160) / size.h, held === 'sheet' ? 1.6 : 2.7);
      pose = { x: 0, y: -22, k, ax: size.w / 2, ay: size.h / 2 };
    }
    engine.hold(held, pose, flipped);
  }, [held, flipped, view, dockH, dockK, phone]);

  const from = useRef<HTMLElement | null>(null);
  const pick = (id: string, turn = false) => {
    from.current = document.activeElement as HTMLElement;
    setHeld(id);
    setFlipped(turn);
  };
  const putBack = useCallback(() => {
    if (!held) return;
    sound.card();
    setHeld(null);
    setFlipped(false);
    // Wait for the desk to be live again before handing focus back.
    requestAnimationFrame(() => from.current?.focus({ preventScroll: true }));
  }, [held]);

  useEffect(() => {
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') putBack(); };
    addEventListener('keydown', key);
    return () => removeEventListener('keydown', key);
  }, [putBack]);

  const land = (id: TileId) => {
    setTile(id);
    setEntry(id);
    sound.card();
    if (phone) pick('sheet');
  };

  // Dragging the desk. A drag that started on an object must not also press it.
  const drag = useRef<{ x: number; y: number; moved: boolean } | null>(null);
  const down = (e: PointerEvent) => { if (!held && e.button === 0) drag.current = { x: e.clientX, y: e.clientY, moved: false }; };
  const move = (e: PointerEvent) => {
    const d = drag.current;
    if (d && (d.moved || Math.hypot(e.clientX - d.x, e.clientY - d.y) > 7)) {
      engine.pan((d.x - e.clientX) / scale, (d.y - e.clientY) / scale);
      // Capture, so letting go outside the window still ends the drag.
      if (!d.moved) e.currentTarget.setPointerCapture(e.pointerId);
      drag.current = { x: e.clientX, y: e.clientY, moved: true };
    }
    if (e.pointerType === 'mouse') engine.look((e.clientX / view.w) * 2 - 1, (e.clientY / view.h) * 2 - 1);
  };
  const up = () => { if (drag.current?.moved) setTimeout(() => { drag.current = null; }); else drag.current = null; };

  // Without this the browser treats the end of a swipe as a fling and swallows the next tap.
  const scene = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = scene.current!;
    const stop = (e: TouchEvent) => e.preventDefault();
    el.addEventListener('touchmove', stop, { passive: false });
    return () => el.removeEventListener('touchmove', stop);
  }, []);

  const reveal = (e: React.FocusEvent) => {
    if (held || !e.target.matches(':focus-visible')) return;
    const r = e.target.getBoundingClientRect();
    const off = (a: number, b: number, max: number) => (a < 70 ? a - 70 : b > max - 20 ? b - max + 20 : 0);
    engine.pan(off(r.left, r.right, view.w) / scale, off(r.top, r.bottom, view.h) / scale);
  };

  const tear = () => {
    sound.tear();
    setTorn(true);
    setTimeout(() => { print(); setTorn(false); }, engine.calm.matches ? 0 : 320);
  };

  return (
    <EngineRef.Provider value={engine}>
      <Lamp.Provider value={lamp}>
        <Defs />
        <main ref={scene} className={`scene ${on ? '' : 'off'} ${held ? 'holding' : ''}`}
          onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}
          onWheel={(e) => { if (!held) engine.pan(e.deltaX / scale, e.deltaY / scale); }}
          onClickCapture={(e) => { if (drag.current?.moved) { e.stopPropagation(); e.preventDefault(); } }}
          onClick={(e) => { if (held && !(e.target as Element).closest('.held')) putBack(); }}
          onFocus={reveal}>
          <div className="table" ref={(el) => { engine.table = el; }}>
            <div className="top m" style={{ background: `radial-gradient(1250px circle at ${lamp.x + 1500}px ${lamp.y + 1500}px, #f4f6f7 0, #e3e7e9 22%, #c9ced2 52%, #a4abb1 100%)` }} />
            <NamePlate at={plan.plate} />
            <EntryCard id={entry} x={plan.sheet[0]} y={plan.sheet[1]} held={held === 'sheet'} inert={!!held && held !== 'sheet'}
              onPick={() => { if (held) return; sound.card(); pick('sheet'); }} />
            <Board x={plan.board[0]} y={plan.board[1]} at={tile} onLand={land} inert={!!held} />
            <Trophies x={plan.trophies[0]} y={plan.trophies[1]} inert={!!held} onPick={(id) => { setEntry(id); if (phone) pick('sheet'); }} />
            <SkillCards x={plan.cards[0]} y={plan.cards[1]} across={plan.across} held={held} flipped={flipped}
              onPick={(id) => { sound.card(); if (held === id) setFlipped(!flipped); else pick(id, true); }} />
            <Printer x={plan.printer[0]} y={plan.printer[1]} held={held === 'printer'} inert={!!held && held !== 'printer'}
              onPrint={() => { sound.key(); pick('printer'); }} onTear={tear} />
            <Tape at={plan.handheld}>projects</Tape>
            <Label at={plan.xpLabel}>experience</Label>
            <Label at={plan.skillLabel}>skills</Label>
            <Label at={plan.cvLabel}>full cv</Label>
            <DeskLamp base={plan.lamp} head={plan.head} on={on} onSwitch={() => { sound.lamp(); setOn(!on); }} />
          </div>
        </main>

        {held === 'printer' && <Strip width={stripW} bottom={dockH} calm={engine.calm.matches} torn={torn} />}

        <div className={`switches ${held === 'printer' ? 'aside' : ''} ${on ? '' : 'dim'}`}>
          {held && <button className="put-back" onClick={putBack}>put back</button>}
          <button aria-pressed={!mute} aria-label="Sound" onClick={() => { setMuted(!mute); setMute(!mute); if (mute) sound.key(); }}>
            <i className={mute ? '' : 'lit'} />sound
          </button>
        </div>

        <div className="print-cv"><PrintedCv /></div>
      </Lamp.Provider>
    </EngineRef.Provider>
  );
}
