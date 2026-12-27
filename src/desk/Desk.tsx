import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { flushSync } from 'react-dom';
import { career } from '../data/characterSheet';
import Cv from './Cv';
import Handheld, { HANDHELD } from './Handheld';
import Leaflet from './Leaflet';
import Printer, { PRINTER } from './Printer';
import { at as leaf, Face, Label, Light, Prism, Screw, Tape } from './solid';
import { setMuted, sound, wake } from './sound';

interface Place { x: number; y: number; s: number }
interface Box { x: number; y: number; w: number; h: number }
interface Layout { w: number; h: number; lamp: { x: number; y: number }; plate: Place; printer: Place; handheld: Place; board: Box; cards: Box; sampler: Box }

const WIDE: Layout = {
  w: 1440, h: 900, lamp: { x: 740, y: 168 },
  plate: { x: 60, y: 60, s: 1 }, printer: { x: 60, y: 246, s: 0.56 }, handheld: { x: 1050, y: 108, s: 0.84 },
  board: { x: 490, y: 330, w: 480, h: 300 }, cards: { x: 490, y: 700, w: 480, h: 130 }, sampler: { x: 60, y: 700, w: 230, h: 130 },
};
const NARROW: Layout = {
  w: 1010, h: 1270, lamp: { x: 640, y: 130 },
  plate: { x: 26, y: 28, s: 0.86 }, printer: { x: 50, y: 178, s: 0.55 }, handheld: { x: 60, y: 600, s: 0.86 },
  board: { x: 490, y: 330, w: 460, h: 330 }, cards: { x: 490, y: 740, w: 460, h: 150 }, sampler: { x: 490, y: 970, w: 230, h: 150 },
};
const PERSPECTIVE = 1600;
const LIFT = 230;

type Held = 'cv' | 'handheld' | null;
const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const clamp = (n: number, max: number) => Math.max(-max, Math.min(max, n));

function useViewport() {
  const read = () => ({ vw: document.documentElement.clientWidth, vh: innerHeight });
  const [size, set] = useState(read);
  useEffect(() => { const on = () => set(read()); addEventListener('resize', on); return () => removeEventListener('resize', on); }, []);
  return size;
}

/** Shapes in the object's own units: footprint plus how high it stands. */
type Solid = Box & { r: number; z: number };

function Thing({ at, size, solids, layout, to, name, onGrab, className = '', children }: {
  at: Place; size: { w: number; h: number }; solids: Solid[]; layout: Layout; to: Place | null; name: string; onGrab: () => void; className?: string; children: ReactNode;
}) {
  const place = to ?? at;
  const dx = at.x + (size.w * at.s) / 2 - layout.lamp.x;
  const dy = at.y + (size.h * at.s) / 2 - layout.lamp.y;
  const far = Math.hypot(dx, dy);
  const reach = Math.min(1, 0.35 + far / 1000);
  const cast = { x: (dx / far) * reach, y: (dy / far) * reach };
  const pad = 160;
  const pose = (x: number, y: number, z: number) => ({ '--ox': `${x}px`, '--oy': `${y}px`, '--oz': `${z}px`, '--os': place.s }) as CSSProperties;
  return (
    <Light.Provider value={{ x: -dx / far, y: -dy / far }}>
      <div className={`shadow ${to ? 'up' : ''}`} style={pose(place.x + (to ? cast.x * 130 : 0), place.y + (to ? cast.y * 130 : 0), 0.8)}>
        <svg className="leaf" width={size.w + pad * 2} height={size.h + pad * 2} style={leaf(`translate(${-pad}px,${-pad}px)`)} aria-hidden="true">
          <g transform={`translate(${pad} ${pad})`}>
            {solids.map((b, n) => Array.from({ length: 9 }, (_, i) => {
              const d = (i / 8) * b.z;
              return <rect key={`${n}${i}`} x={b.x + cast.x * d} y={b.y + cast.y * d} width={b.w} height={b.h} rx={b.r} />;
            }))}
          </g>
        </svg>
      </div>
      <div className={`thing ${className} ${to ? 'held' : ''}`} style={pose(place.x, place.y, to ? LIFT : 1)}>
        {!to && <button type="button" className="hit grab leaf" data-name={name} aria-label={name} onClick={onGrab} style={{ width: size.w, height: size.h, ...leaf('translateZ(112px)') }} />}
        {children}
      </div>
    </Light.Provider>
  );
}

function NamePlate({ at }: { at: Place }) {
  const line = (y: number, className: string, text: string) => (
    <><text x="30" y={y + 1.4} className={className} style={{ fill: '#fff', opacity: 0.9 }}>{text}</text><text x="30" y={y} className={className}>{text}</text></>
  );
  return (
    <div className="solid" style={{ '--ox': `${at.x}px`, '--oy': `${at.y}px`, '--os': at.s } as CSSProperties}>
      <div className="plate-shadow leaf" style={leaf('translate(-4px,4px)')} />
      <Prism w={450} h={138} r={6} z0={0} z1={7} fill="#b4babd" />
      <Face w={450} h={138} z={7}>
        <defs>
          <linearGradient id="n-metal" x1="0" y1="0" x2="1" y2=".5"><stop stopColor="#c3c8cb" /><stop offset=".35" stopColor="#e9ebec" /><stop offset=".6" stopColor="#cdd1d4" /><stop offset="1" stopColor="#dcdfe1" /></linearGradient>
          <filter id="n-brush" x="0" y="0" width="1" height="1"><feTurbulence type="fractalNoise" baseFrequency=".004 .9" numOctaves="2" seed="4" /><feColorMatrix values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  .5 0 0 0 -.12" /></filter>
        </defs>
        <rect width="450" height="138" rx="6" fill="url(#n-metal)" /><rect width="450" height="138" rx="6" filter="url(#n-brush)" opacity=".5" />
        <rect x=".75" y=".75" width="448.5" height="136.5" rx="5.5" fill="none" stroke="#fff" strokeWidth="1.5" />
        <Screw x={434} y={16} r={5.5} turn={14} /><Screw x={434} y={122} r={5.5} turn={42} /><Screw x={14} y={16} r={5.5} turn={33} /><Screw x={14} y={122} r={5.5} turn={8} />
        {line(63, 'n-name', career.name)}{line(94, 'n-line', career.title)}{line(117, 'n-line', career.location)}
      </Face>
      <h1 className="sr">{career.name}, {career.title}, {career.location}</h1>
    </div>
  );
}

function Lamp({ x, y, on, onToggle }: { x: number; y: number; on: boolean; onToggle: () => void }) {
  return (
    <div className="solid" style={{ '--ox': `${x}px`, '--oy': `${y}px` } as CSSProperties}>
      <Prism x={150} y={-150} w={116} h={116} r={58} z0={0} z1={18} fill="#d2d6d8" facets={7} />
      <Face x={150} y={-150} w={116} h={116} z={18}>
        <defs><linearGradient id="l-base" x1="0" y1="0" x2="1" y2="1"><stop stopColor="#f4f5f5" /><stop offset="1" stopColor="#c5cacc" /></linearGradient></defs>
        <circle cx="58" cy="58" r="58" fill="url(#l-base)" /><circle cx="58" cy="58" r="56.5" fill="none" stroke="#fff" strokeWidth="2" /><circle cx="58" cy="58" r="19" fill="#2b2f31" />
      </Face>
      <Prism x={196} y={-104} w={24} h={24} r={12} z0={18} z1={118} fill="#b3b9bc" />
      <Face x={-20} y={-120} w={250} h={140} z={118}>
        <path d="M228 28L20 120" stroke="#6e7679" strokeWidth="15" strokeLinecap="round" /><path d="M228 25L20 117" stroke="#d9dddf" strokeWidth="8" strokeLinecap="round" />
        <circle cx="228" cy="28" r="17" fill="#2b2f31" /><Screw x={228} y={28} r={8} />
      </Face>
      <Prism x={-88} y={-88} w={176} h={176} r={88} z0={108} z1={136} fill="#c9ced0" facets={9} />
      <Face x={-88} y={-88} w={176} h={176} z={136}>
        <circle cx="88" cy="88" r="88" fill="#d5d9db" /><circle cx="88" cy="88" r="86.5" fill="none" stroke="#fff" strokeWidth="2" />
        <g fill="none" stroke="#3a3f42" strokeWidth="4" strokeLinecap="round">{Array.from({ length: 24 }, (_, i) => <path key={i} transform={`rotate(${i * 15} 88 88)`} d="M88 12V28" />)}</g>
      </Face>
      <div className="key">
        <button type="button" role="switch" aria-checked={on} aria-label="Desk lamp" className="hit leaf" onClick={onToggle} style={{ width: 176, height: 176, borderRadius: '50%', ...leaf('translate3d(-88px,-88px,160px)') }} />
        <div className="cap">
          <Prism x={-50} y={-50} w={100} h={100} r={50} z0={130} z1={on ? 150 : 157} fill="#f4551b" facets={8} />
          <Face x={-50} y={-50} w={100} h={100} z={on ? 150 : 157}><circle cx="50" cy="50" r="50" fill="#ff6227" /><circle cx="50" cy="50" r="47" fill="none" stroke="#ff8d62" strokeWidth="2.5" /><text x="50" y="56" textAnchor="middle" className="t-key">lamp</text></Face>
        </div>
      </div>
      <Face x={-9} y={18} w={18} h={18} z={158} glow><circle cx="9" cy="9" r="4.5" fill={on ? '#7d2a0c' : '#ffd0bb'} /></Face>
    </div>
  );
}

export default function Desk() {
  const { vw, vh } = useViewport();
  const narrow = vw < 760 || vh < 560;
  const layout = narrow ? NARROW : WIDE;
  const S = narrow ? Math.min(0.95, vw / 453) : Math.min(vw / layout.w, vh / layout.h);
  const [held, setHeld] = useState<Held>(null);
  const [reading, setReading] = useState(false);
  const [lamp, setLamp] = useState(true);
  const [mute, setMute] = useState(false);
  const [torn, setTorn] = useState(false);
  const stage = useRef<HTMLDivElement>(null);
  const cvSheet = useRef<HTMLDivElement>(null);
  const leaflet = useRef<HTMLDivElement>(null);
  const pan = useRef({ x: 0, y: 0 });
  const range = { x: Math.max(0, (S * layout.w - vw) / 2), y: Math.max(0, (S * layout.h - vh) / 2) };

  const movePan = (x: number, y: number) => {
    pan.current = { x: clamp(x, range.x), y: clamp(y, range.y) };
    stage.current!.style.setProperty('--px', `${pan.current.x}px`);
    stage.current!.style.setProperty('--py', `${pan.current.y}px`);
  };
  // A small screen starts at the top left, on the name plate and the printer.
  useLayoutEffect(() => { movePan(range.x, range.y); }, [narrow, vw, vh]);

  /** Where an object must sit on the desk plane to appear centred at (ox, oy) on screen, at scale k. */
  const aim = (size: { w: number; h: number }, k: number, ox: number, oy: number, faceZ: number): Place => {
    let s = k / S;
    let f = 1;
    for (let i = 0; i < 6; i++) { f = PERSPECTIVE / (PERSPECTIVE - S * (LIFT + faceZ * s)); s = k / (S * f); }
    return {
      s,
      x: layout.w / 2 + (ox / f - pan.current.x) / S - (size.w * s) / 2,
      y: layout.h / 2 + (oy / f - pan.current.y) / S - (size.h * s) / 2,
    };
  };
  const paper = Math.min(560, vw - 24);
  const slotY = narrow ? 112 : 176;
  const paperScale = paper / 520;
  const printerTo = held === 'cv' ? aim(PRINTER, paperScale, 0, slotY - vh / 2 - (PRINTER.slot - PRINTER.h / 2) * paperScale, 74) : null;
  const handScale = Math.min((vw - 16) / HANDHELD.w, (vh - (narrow ? 24 : 70)) / HANDHELD.h, 1.2);
  const beside = reading && vw >= 1100;
  const handTo = held === 'handheld' ? aim(HANDHELD, handScale, beside ? -vw * 0.24 : 0, 0, 32) : null;

  const pick = (what: Held) => { sound[what === 'cv' ? 'key' : 'lift'](); if (what === 'cv') sound.feed(still() ? 3 : 22); setHeld(what); };
  const putBack = useCallback(() => {
    setHeld((h) => { if (h) sound.drop(); return null; });
    setReading(false);
  }, []);

  const lastHeld = useRef<Held>(null);
  useEffect(() => {
    if (held === 'cv') { cvSheet.current!.scrollTop = 0; cvSheet.current!.focus({ preventScroll: true }); }
    else if (held) stage.current!.querySelector<HTMLElement>('.thing.held .hit')?.focus({ preventScroll: true });
    else if (lastHeld.current) stage.current!.querySelector<HTMLElement>(lastHeld.current === 'cv' ? '.printer .grab' : '.handheld .grab')?.focus({ preventScroll: true });
    lastHeld.current = held;
  }, [held]);
  useEffect(() => { if (reading) leaflet.current!.focus({ preventScroll: true }); }, [reading]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (reading) { setReading(false); stage.current!.querySelector<HTMLElement>('.thing.held .hit')?.focus({ preventScroll: true }); } else putBack();
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, [reading, putBack]);

  // The pointer leans the view by a few degrees. It only runs while there is somewhere to go.
  const flat = held === 'cv';
  useEffect(() => {
    const el = stage.current!;
    let goal = { x: 0, y: 0 };
    const now = { x: parseFloat(el.style.getPropertyValue('--ry')) || 0, y: parseFloat(el.style.getPropertyValue('--rx')) || 0 };
    let frame = 0;
    const step = () => {
      now.x += (goal.x - now.x) * 0.14; now.y += (goal.y - now.y) * 0.14;
      el.style.setProperty('--ry', `${now.x.toFixed(3)}deg`);
      el.style.setProperty('--rx', `${now.y.toFixed(3)}deg`);
      frame = Math.abs(goal.x - now.x) + Math.abs(goal.y - now.y) > 0.01 ? requestAnimationFrame(step) : 0;
    };
    const go = () => { if (!frame) frame = requestAnimationFrame(step); };
    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse' || still()) return;
      goal = { x: (e.clientX / innerWidth - 0.5) * 7, y: (0.5 - e.clientY / innerHeight) * 6 };
      go();
    };
    if (!flat) addEventListener('pointermove', onMove);
    go();
    return () => { removeEventListener('pointermove', onMove); cancelAnimationFrame(frame); };
  }, [flat]);

  const drag = useRef<{ x: number; y: number; px: number; py: number; moved: boolean } | null>(null);
  const tear = () => {
    sound.tear();
    flushSync(() => setTorn(true));
    setTimeout(() => { window.print(); setTorn(false); }, still() ? 0 : 320);
  };
  const off = (when: boolean) => (when ? { inert: '' } : {});

  return (
    <main className={`${lamp ? '' : 'dark'} ${narrow ? 'narrow' : ''}`} onPointerDownCapture={wake} onKeyDownCapture={wake}>
      <div ref={stage} className={`stage ${held ? 'busy' : ''}`}
        onPointerDown={(e) => { if (!held) drag.current = { x: e.clientX, y: e.clientY, px: pan.current.x, py: pan.current.y, moved: false }; }}
        onPointerMove={(e) => {
          const d = drag.current;
          if (!d || !e.buttons) return;
          if (!d.moved && Math.hypot(e.clientX - d.x, e.clientY - d.y) > 7 && range.x + range.y > 0) { d.moved = true; e.currentTarget.setPointerCapture(e.pointerId); }
          if (d.moved) movePan(d.px + e.clientX - d.x, d.py + e.clientY - d.y);
        }}
        onClickCapture={(e) => { if (drag.current?.moved) { e.stopPropagation(); e.preventDefault(); } drag.current = null; }}
        onClick={(e) => { if (held && !(e.target as Element).closest('.thing.held')) putBack(); }}
        onFocus={(e) => {
          // Keyboard focus on something off screen drags the desk to it.
          if (held || !e.target.matches(':focus-visible')) return;
          const b = e.target.getBoundingClientRect();
          const cx = b.left + b.width / 2; const cy = b.top + b.height / 2;
          if (b.left < 0 || b.top < 0 || b.right > vw || b.bottom > vh) movePan(pan.current.x + vw / 2 - cx, pan.current.y + vh / 2 - cy);
        }}>
        <div className="world" style={{ '--s': S, '--w': `${layout.w}px`, '--h': `${layout.h}px`, '--lx': `${layout.lamp.x + 700}px`, '--ly': `${layout.lamp.y + 700}px` } as CSSProperties}>
          <div className="top leaf" style={leaf('translate(-700px,-700px)')} />
          <NamePlate at={layout.plate} />

          <Tape {...layout.board}><text x={layout.board.w / 2} y={layout.board.h / 2} textAnchor="middle" className="t-tape big">experience</text><text x={layout.board.w / 2} y={layout.board.h / 2 + 24} textAnchor="middle" className="t-tape2 big">board game goes here</text></Tape>
          <Tape {...layout.cards}><text x={layout.cards.w / 2} y={layout.cards.h / 2} textAnchor="middle" className="t-tape big">skills</text><text x={layout.cards.w / 2} y={layout.cards.h / 2 + 24} textAnchor="middle" className="t-tape2 big">card game goes here</text></Tape>
          <Tape {...layout.sampler}><text x={layout.sampler.w / 2} y={layout.sampler.h / 2} textAnchor="middle" className="t-tape big">hobby</text><text x={layout.sampler.w / 2} y={layout.sampler.h / 2 + 24} textAnchor="middle" className="t-tape2 big">sampler goes here</text></Tape>

          {/* cartridges that do not exist yet, taped out beside the first one */}
          <div className="solid" style={{ '--ox': `${layout.handheld.x}px`, '--oy': `${layout.handheld.y}px`, '--os': layout.handheld.s } as CSSProperties}>
            {['my vsaa', 'timerr'].map((name, i) => <Tape key={name} x={130 + i * 122} y={6} w={100} h={104} t={9}><text x="50" y="50" textAnchor="middle" className="t-tape">{name}</text><text x="50" y="67" textAnchor="middle" className="t-tape2">later</text></Tape>)}
          </div>
          <Label x={layout.printer.x} y={layout.printer.y + 604 * layout.printer.s + 8}>full cv</Label>
          <Label x={layout.handheld.x} y={layout.handheld.y + 734 * layout.handheld.s}>projects</Label>
          <div className="spill leaf" style={leaf(`translate3d(${layout.handheld.x - 170}px,${layout.handheld.y - 60}px,1.2px)`)} />

          <div className="group lamp" {...off(!!held)}>
            <Lamp {...layout.lamp} on={lamp} onToggle={() => { sound.lamp(); setLamp(!lamp); }} />
          </div>
          <div className="group" {...off(held === 'handheld' || held === 'cv')}>
            <Thing className="printer" name="Print my full CV" at={layout.printer} size={PRINTER} layout={layout} to={printerTo} onGrab={() => pick('cv')}
              solids={[{ x: 0, y: 0, w: 640, h: 540, r: 30, z: 80 }, { x: 60, y: 500, w: 520, h: 90, r: 2, z: 40 }]}>
              <div className="group" {...off(true)}><Printer printing={held === 'cv'} onPrint={() => pick('cv')} /></div>
            </Thing>
          </div>
          <div className="group" {...off(held === 'cv' || (reading && !beside))}>
            <Thing className="handheld" name="Pick up the handheld: my projects" at={layout.handheld} size={HANDHELD} layout={layout} to={handTo} onGrab={() => pick('handheld')}
              solids={[{ x: 0, y: 120, w: 360, h: 600, r: 16, z: 32 }, { x: 192, y: 514, w: 184, h: 184, r: 92, z: 56 }]}>
              <div className="group" {...off(held !== 'handheld')}><Handheld held={held === 'handheld'} onRead={() => setReading(true)} /></div>
            </Thing>
          </div>
          <div className="scrim" />
        </div>
      </div>

      <div ref={cvSheet} className={`sheet receipt ${held === 'cv' ? 'open' : ''} ${torn ? 'torn' : ''}`} tabIndex={-1} role="region" aria-label="Full CV" style={{ top: slotY, width: paper }}><Cv /></div>
      {held === 'cv' && (
        <div className="tools" style={{ '--paper': `${paper}px` } as CSSProperties}>
          <button type="button" className="tool hot" onClick={tear}>tear off and print</button>
          <button type="button" className="tool" onClick={putBack}>put back</button>
        </div>
      )}
      {reading && (
        <div className={`sheet leaflet open ${beside ? 'beside' : ''}`} ref={leaflet} tabIndex={-1} role="region" aria-label="About OCTA Coach">
          <Leaflet />
          <div className="leaf-tools"><button type="button" className="tool" onClick={() => { setReading(false); stage.current!.querySelector<HTMLElement>('.thing.held .hit')?.focus({ preventScroll: true }); }}>back to the game</button></div>
        </div>
      )}

      <button type="button" className="mute" role="switch" aria-checked={!mute} aria-label="Sound" onClick={() => { setMuted(!mute); setMute(!mute); }}>
        <svg width="76" height="48" viewBox="0 0 76 48" aria-hidden="true">
          <rect className="m-case" width="76" height="48" rx="7" />
          <text x="10" y="17" className="t-tiny">sound</text>
          <circle className="m-led" cx="63" cy="13" r="3.5" style={{ fill: mute ? '#5b2412' : '#ff5a1f' }} />
          <rect x="10" y="24" width="56" height="15" rx="4" fill="#1a1d1f" />
          <g className="m-slide" style={{ transform: `translateX(${mute ? 0 : 27}px)` }}><rect x="11" y="25" width="27" height="13" rx="3" fill="#e6e8e9" /><path d="M21 28v7M24.5 28v7M28 28v7" stroke="#8a9194" strokeWidth="1.5" /></g>
        </svg>
      </button>
    </main>
  );
}
