import { useEffect, useRef, useState } from 'react';
import PrintedCv from './PrintedCv';
import { box, circle, Layer, Obj, Screw, Slab } from './parts';
import { sound } from './sound';

export const PRINTER = { w: 270, h: 306, slot: 21, paper: 230, tall: 44 };
const S = { w: PRINTER.w, h: PRINTER.h };
const BODY = box(0, 0, S.w, S.h, 16);
const WINDOW = box(18, 38, 158, 86, 8);
const SLOT = box(14, 13, 242, 12, 5);
const TALL = PRINTER.tall;

export function Printer({ x, y, held, inert, onPrint, onTear }: { x: number; y: number; held: boolean; inert: boolean; onPrint: () => void; onTear: () => void }) {
  return (
    <Obj id="printer" x={x} y={y} {...S} tall={TALL} outline={BODY} className={held ? 'held' : ''}>
      <div className="fill" {...(inert ? { inert: '' } : {})}>
        <Slab d={BODY} {...S} z1={12} side="#59626a" cap="#15181b" edge="none" />
        <Layer z={13} {...S}>
          <rect x="22" y="42" width="150" height="78" fill="#0d3f47" />
          <g fill="none" stroke="#2f8b95" strokeWidth="1.6"><path d="M24,112H60L74,98H140M24,106H56L70,92H120M150,120V104L166,88V44M158,120V108L170,96" /></g>
          {[[34, 48], [44, 48], [54, 48], [150, 112], [140, 112]].map(([a, b]) => <circle key={a} cx={a} cy={b} r="2.6" fill="url(#gold)" />)}
          <rect x="84" y="102" width="34" height="14" rx="1.5" fill="#0c0e10" /><text x="101" y="112.5" textAnchor="middle" fontSize="8" fill="#aeb6bc">u2</text>
        </Layer>
        <Layer z={26} {...S}>
          <rect x="30" y="50" width="122" height="50" rx="3" fill="url(#roll)" />
          <g className="roll-lines" stroke="#59626a55"><path d="M30,60H152M30,75H152M30,90H152" /></g>
          <rect x="24" y="56" width="7" height="38" rx="2" fill="#23282c" /><rect x="151" y="56" width="7" height="38" rx="2" fill="#23282c" />
        </Layer>
        <Layer z={30} {...S}><path d={circle(163, 75, 9)} fill="url(#steel)" /><circle cx="163" cy="75" r="3" fill="#23282c" /></Layer>
        <Slab d={BODY + WINDOW + SLOT} {...S} z0={12} z1={TALL} step={5} side="#a9b0b6" cap="#f1f3f4" edge="#fff" />
        <Layer z={TALL + 1} {...S}>
          <path d={WINDOW} fill="url(#glass)" stroke="#8d969d" strokeWidth=".8" />
          <Screw x={12} y={294} r={4.5} /><Screw x={258} y={294} r={4.5} turn={48} />
          <text x="20" y="148" fontSize="13" fontWeight="600" fill="#1a1e22">strip 80</text>
          <g fill="#1a1e22">{[...Array(5)].map((_, i) => <rect key={i} x={20 + i * 9} y="246" width="4" height="34" rx="2" />)}</g>
          <circle cx="162" cy="222" r="70" fill="#d5dade" /><circle cx="162" cy="222" r="70" fill="none" stroke="#9aa3a9" />
        </Layer>
        <Layer z={TALL + 2} {...S} glow><circle cx="26" cy="172" r="3.6" fill="#ff5a1f" /><circle cx="42" cy="172" r="3.6" fill={held ? '#ff5a1f' : '#59626a'} /></Layer>
        {/* the paper stub waiting in the slot */}
        {!held && <Layer z={TALL + 3} {...S}><path d={`M20,${PRINTER.slot}V-10${[...Array(23)].map((_, i) => `l5,${i % 2 ? 5 : -5}l5,${i % 2 ? -5 : 5}`).join('')}V${PRINTER.slot}Z`} fill="#fcfcfb" stroke="#c6ccd0" strokeWidth=".6" /></Layer>}
        <Layer z={TALL + 6} {...S}><path d={`M10,20V11H260V20${[...Array(50)].map(() => 'l-2.5,5l-2.5,-5').join('')}Z`} fill="url(#steel)" stroke="#6d757c" strokeWidth=".6" /></Layer>

        <div className="key round" style={{ left: 102, top: 162, width: 120, height: 120 }}>
          <button onClick={onPrint} {...(held ? { inert: '' } : {})} aria-label="Print the full CV" className={held ? 'down' : ''} style={{ ['--z' as string]: `${TALL}px` }}>
            {[3, 6, 9, 11].map((z) => <i key={z} className="m" style={{ transform: `translateZ(${z}px)` }} />)}
            <span className="m">print cv</span>
          </button>
        </div>
        <div className="key" style={{ left: 188, top: 38, width: 66, height: 46 }}>
          <button onClick={onTear} {...(held ? {} : { inert: '' })} aria-label="Tear off and print on paper" style={{ ['--z' as string]: `${TALL}px` }}>
            {[3, 6, 9].map((z) => <i key={z} className="m" style={{ transform: `translateZ(${z}px)` }} />)}
            <span className="m">tear off</span>
          </button>
        </div>
      </div>
    </Obj>
  );
}

/** The paper itself. Scrolling feeds more of it out of the slot. */
export function Strip({ width, bottom, calm, torn }: { width: number; bottom: number; calm: boolean; torn: boolean }) {
  const el = useRef<HTMLDivElement>(null);
  const [out, setOut] = useState(calm);
  const fed = useRef(0);
  useEffect(() => {
    el.current!.focus({ preventScroll: true });
    if (calm) return;
    const start = setTimeout(() => setOut(true), 380);
    const ticks = Array.from({ length: 22 }, (_, i) => setTimeout(sound.feed, 400 + i * 62));
    return () => { clearTimeout(start); ticks.forEach(clearTimeout); };
  }, [calm]);
  const feed = () => {
    const y = el.current!.scrollTop;
    if (Math.abs(y - fed.current) > 28) { fed.current = y; sound.feed(); }
  };
  return (
    <div className="strip" style={{ width, bottom }}>
      <div ref={el} className={`feed ${out ? 'out' : ''} ${torn ? 'torn' : ''}`} tabIndex={0} role="region" aria-label="Full CV" onScroll={feed}>
        <div className="paper"><PrintedCv /></div>
      </div>
    </div>
  );
}
