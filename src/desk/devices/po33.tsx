import { useEffect, useRef, useState } from 'react';
import { plug, plugHeadphones, plugLineIn } from '../audio';
import { Bin, Ce, Eac, T } from '../art';
import { Layer, useDesk, vars } from '../parts';
import { COLS, dials, FUNCTIONS, KEYS, meaning, pressKey, ROWS, toggleCells, toggleStand, toggleTab, usePads, writeKey, type Dial } from '../po33';
import { LcdArt } from '../lcd';
import { cutsBetween, type Device } from '../solidbody';
import { get } from '../store';

const W = 240, H = 492, PCB = 44, D = 50; // the board rides on the batteries
const ORANGE = '#f0833a', GOLD = '#9a6f35', WHITE = '#f3f3f0';
const BOARD = 'M58 0H190C206 0 212 14 212 32C212 48 204 60 196 64C192 67 194 76 200 76H228Q240 76 240 88V480Q240 492 228 492H15Q3 492 3 480V215L10 206V184L3 176V88Q3 76 15 76H48C54 76 52 67 48 64C40 60 34 48 34 32C34 14 42 0 58 0ZM62 21H109A12 12 0 0 1 133 21H179A13 13 0 0 1 179 47H62A13 13 0 0 1 62 21ZM60 67H82A4 4 0 0 1 82 75H48ZM98 67H150A4 4 0 0 1 150 75H98A4 4 0 0 1 98 67ZM166 67H188L196 75H166A4 4 0 0 1 166 67Z';

function Lcd() {
  const power = useDesk((s) => s.power);
  // The clock on the display is the visitor's own time.
  const [, tick] = useState(0);
  useEffect(() => { const id = setInterval(() => tick((n) => n + 1), 20000); return () => clearInterval(id); }, []);
  const box = { x: 27, y: 137, w: 204, h: 83 };
  return (
    <>
      <Layer {...box} z={D + 9} glow className={`po-paper ${power ? '' : 'dead'}`}><rect x="27" y="137" width="204" height="83" /></Layer>
      <Layer {...box} z={D + 10} glow className={`po-lcd shade ${power ? '' : 'dead'}`}><g transform="translate(29 139.500)"><LcdArt /></g></Layer>
      <Layer {...box} z={D + 12} glow className={`po-lcd ${power ? '' : 'dead'}`}><g transform="translate(28 138.500)"><LcdArt /></g></Layer>
      <Layer x={18} y={120} w={222} h={114} z={D + 15}><path d="M19 126H239V231H19Z" fill="none" stroke="#c8d2da" strokeOpacity=".4" /><path d="M19 126h76l-46 105H19Z" fill="#fff" opacity=".045" /></Layer>
    </>
  );
}

// ---- drawing ----

const Switch = ({ x, y, disc }: { x: number; y: number; disc: 'white' | 'orange' | 'hatch' }) => (
  <g transform={`translate(${x} ${y})`}>
    {disc === 'hatch' ? <circle r="18" fill="url(#po-hatch)" /> : <circle r="18" fill={disc === 'orange' ? ORANGE : WHITE} />}
    <path d="M-10-16h6v5h-6ZM4-16h6v5H4ZM-10 11h6v5h-6ZM4 11h6v5H4Z" fill="url(#steel)" /><rect x="-10" y="-17.500" width="20" height="3" rx="1" fill="#e9e5da" opacity=".8" />
  </g>
);

function Front() {
  const label = (i: number, r: number, text: string) => <T key={text} x={COLS[i]} y={ROWS[r] + 28} s={11.500} f="varela" a="middle" fill={WHITE}>{text}</T>;
  return (
    <>
      <defs><pattern id="po-hatch" width="4.500" height="4.500" patternUnits="userSpaceOnUse" patternTransform="rotate(-45)"><rect width="2.200" height="4.500" fill={WHITE} /></pattern></defs>
      <path d={BOARD} fillRule="evenodd" fill="#24262b" stroke="#3b3d42" strokeWidth=".8" />
      <T x={123} y={61} s={13} f="varela" a="middle" fill={GOLD}>pocket operator</T>
      <path d="M22 97v14M32 97l-9.500 8 9.500 6M35.500 110.300v.8M46 97a7 7 0 1 0 .010 0M59.500 97l-3 9.500M55.300 110.300v.8" fill="none" stroke={ORANGE} strokeWidth="1.700" />
      {/* hammer and nut */}
      <g fill={GOLD}><path d="M108 87l9 5-5 10 14 7-4 8-14-7-3.500 6-9-5 4-7-3-1.500 4-8 3 1.500Z" /><path fillRule="evenodd" d="M137 88h13l7 12-7 12h-13l-7-12Zm6.500 6.500a5.500 5.500 0 1 0 .010 0Z" /></g>
      <g stroke={ORANGE} fill="none" strokeWidth="2.200"><path d="M207 98c0 12 18 12 18 0M216 108v7M211 115h10" /></g><path d="M208.500 95v-3a7.500 7.500 0 0 1 15 0v3Z" fill={ORANGE} /><path d="M210 88h12M209 91.500h14M213 85v10M216 84.500v10.500M219 85v10" stroke="#24262b" strokeWidth=".8" />
      <rect x="211" y="96" width="11" height="14" fill="#b9a35c" /><rect x="211" y="98" width="11" height="10" fill="#8f7c40" /><circle cx="216.500" cy="103" r="1" fill="#111" />
      <path d="M44 129h162" stroke="#3a3428" strokeWidth="6" strokeDasharray="2.500 5" opacity=".5" />
      {/* lock tab */}
      <path d="M3 134H17M3 163H17M17 137a1.500 1.500 0 1 1 .010 0M17 145a1.500 1.500 0 1 1 .010 0M17 153a1.500 1.500 0 1 1 .010 0" fill="#000" stroke="#000" strokeWidth="1.400" />
      <path d="M8 181q6 4 4 10t-3 14l2 14" fill="none" stroke="#c4c7c9" strokeWidth="2.200" /><path d="M8 213v6a2 2 0 0 0 4 0" stroke={GOLD} strokeWidth="2" fill="none" />
      {/* switches */}
      {[0, 1, 2].map((i) => <Switch key={i} x={COLS[i]} y={ROWS[0]} disc={i ? 'white' : 'orange'} />)}
      {[1, 2, 3, 4].map((r) => COLS.map((x, i) => <Switch key={`${r}${i}`} x={x} y={ROWS[r]} disc={i < 4 ? 'white' : r === 1 ? 'orange' : r === 3 ? 'white' : 'hatch'} />))}
      <g stroke={GOLD} fill="none" strokeWidth="1"><circle cx="59.500" cy="242" r="4" /><path d="M59.500 239.500v2.500h2M55.500 236.500l1.500 1.500M63.500 236.500l-1.500 1.500" /></g>
      <T x={37} y={ROWS[0] + 27} s={10.500} f="varela" a="middle" fill={ORANGE}>sound</T><T x={81} y={ROWS[0] + 27} s={10.500} f="varela" a="middle" fill={WHITE}>pattern</T><T x={121} y={ROWS[0] + 27} s={10.500} f="varela" a="middle" fill={WHITE}>bpm</T>
      {[1, 2, 3, 4].flatMap((r) => [0, 1, 2, 3].map((i) => label(i, r, String((r - 1) * 4 + i + 1))))}
      <rect x="187" y={ROWS[1] + 18.500} width="45" height="12" rx="6" fill={ORANGE} /><T x={209.500} y={ROWS[1] + 28} s={10.500} f="varela" a="middle" fill="#1b1c1f">record</T>
      <T x={210} y={ROWS[2] + 28} s={10.500} f="varela" a="middle" fill={WHITE}>FX</T><T x={210} y={ROWS[3] + 28} s={10.500} f="varela" a="middle" fill={WHITE}>play</T><T x={210} y={ROWS[4] + 28} s={10.500} f="varela" a="middle" fill={WHITE}>write</T>
      <T x={15} y={353} s={8} f="varela" r={-90} fill={ORANGE}>MELODIC</T><T x={15} y={442} s={8} f="varela" r={-90} fill={ORANGE}>DRUM</T>
      <path d="M9 362v-5h6M9 310v5M9 451v-5h6M9 402v5" transform="translate(1 0)" stroke={ORANGE} strokeWidth="1.300" fill="none" />
      <circle cx="146" cy="257" r="3.500" fill="#c9a24a" />
    </>
  );
}

const Tact = ({ x, y, z = D, lit, down }: { x: number; y: number; z?: number; lit: boolean; down?: boolean }) => (
  <span className={`tact ${down ? 'down' : ''}`} style={{ left: x, top: y, transform: `translateZ(${z}px)` }}>
    <i className="tact-wall mat" /><i className="tact-top mat" /><i className="stem mat" /><i className="stem two mat" /><i className="stem top mat" /><i className={`po-led ${lit ? 'lit' : ''}`} />
  </span>
);

function Keys() {
  const s = useDesk((state) => state);
  const [down, setDown] = usePads(s.held === 'po33' && s.view === 'front');

  return (
    <>
      {KEYS.map(({ label, x, y }, i) => {
        const { lit, name, pressed } = meaning(s, i);
        return (
          <button key={label} type="button" className="po-key" style={{ left: x - 21.500, top: y - 20 }} aria-label={name} aria-pressed={pressed}
            onPointerDown={(e) => { if (e.button === 0) { setDown(i); pressKey(i); } }} onPointerUp={() => setDown(null)} onPointerLeave={() => setDown(null)}
            onClick={(e) => { if (e.detail === 0) pressKey(i); }}>
            <Tact x={21.500} y={20} lit={s.power && lit} down={down === i} />
          </button>
        );
      })}
      {FUNCTIONS.map(({ name, x, y, act, on: active, help }) => (
        <button key={name} type="button" className={`po-key ${active(s) ? 'held-down' : ''}`} style={{ left: x - 21.500, top: y - 20 }} aria-label={help} aria-pressed={active(s)}
          onPointerDown={(e) => {
            if (e.button !== 0) return;
            if (name === 'write') { writeKey.press(); e.currentTarget.setPointerCapture(e.pointerId); } else act();
          }}
          onPointerUp={() => { if (name === 'write') writeKey.release(); }}
          onPointerCancel={() => { if (name === 'write') writeKey.cancel(); }}
          onClick={(e) => { if (e.detail === 0) act(); }}>
          <Tact x={21.500} y={20} lit={s.power && active(s)} down={active(s)} />
        </button>
      ))}
    </>
  );
}

function Knob({ x, dial }: { x: number; dial: Dial }) {
  const { label, value, min, max, step, text, turn } = dial;
  const drag = useRef<{ x: number; y: number; value: number } | null>(null);
  const clamp = (v: number) => Math.min(max, Math.max(min, Math.round(v / step) * step));
  return (
    <div className="po-knob" role="slider" tabIndex={0} aria-label={label} aria-valuemin={min} aria-valuemax={max} aria-valuenow={value} aria-valuetext={text}
      style={{ left: x - 21.500, top: ROWS[0] - 22, ...vars({ '--turn': `${-140 + ((value - min) / (max - min)) * 280}deg` }) }}
      onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); drag.current = { x: e.clientX, y: e.clientY, value }; }}
      onPointerMove={(e) => { const from = drag.current; if (from && get().power) turn(clamp(from.value + ((from.y - e.clientY + e.clientX - from.x) / 170) * (max - min))); }}
      onPointerUp={() => { drag.current = null; }} onPointerCancel={() => { drag.current = null; }}
      onWheel={(e) => { if (get().power) turn(clamp(value - Math.sign(e.deltaY) * step)); }}
      onKeyDown={(e) => {
        const by = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1, PageUp: 10, PageDown: -10 }[e.key];
        if (!get().power || !(by || e.key === 'Home' || e.key === 'End')) return;
        turn(e.key === 'Home' ? min : e.key === 'End' ? max : clamp(value + by! * step));
        e.preventDefault();
      }}>
      {[6, 14, 22].map((z) => <i key={z} className="pot mat" style={{ transform: `translateZ(${D + z}px)` }} />)}
      <i className="pot lid mat" style={{ transform: `translateZ(${D + 28}px)` }} />
      {[36, 44, 52, 60].map((z) => <i key={z} className="shaft mat" style={{ transform: `translateZ(${D + z}px)` }} />)}
      {[66, 70].map((z) => <i key={z} className="nub mat" style={{ transform: `translateZ(${D + z}px)` }} />)}
      <i className="spine mat" style={{ transform: `translateZ(${D + 28}px) rotateY(-90deg)` }} /><i className="spine mat" style={{ transform: `translateZ(${D + 28}px) rotateZ(90deg) rotateY(-90deg)` }} />
      <i className="nub face mat" style={{ transform: `translateZ(${D + 74}px)` }}><b /></i>
    </div>
  );
}

function Knobs() {
  const s = useDesk((state) => state);
  const [a, b] = dials(s);
  return <><Knob x={171} dial={a} /><Knob x={214} dial={b} /></>;
}

function LockTab() {
  const broken = useDesk((s) => s.tabBroken);
  return (
    <button type="button" className={`po-tab ${broken ? 'broken' : ''}`} aria-pressed={broken} aria-label={broken ? 'lock tab broken off: solder it back to unlock' : 'break the lock tab: freezes patterns and sounds'}
      onClick={toggleTab}><i className="mat">lock</i></button>
  );
}

// ---- back ----

const Print = ({ x, y, w, title, children }: { x: number; y: number; w: number; title: string; children: string[] }) => (
  <g><rect x={x} y={y} width={w} height="13" rx="6.500" fill={GOLD} /><T x={x + w / 2} y={y + 10} s={9} f="varela" a="middle" fill="#1b1c1f">{title}</T>{children.map((line, i) => <T key={line} x={x + 1} y={y + 26 + i * 10.500} s={8.500} f="varela" fill="#a87a3e">{line}</T>)}</g>
);

function Back() {
  return (
    <>
      <g transform={`translate(${W} 0) scale(-1 1)`}><path d={BOARD} fillRule="evenodd" fill="#24262b" stroke="#3b3d42" strokeWidth=".8" /></g>
      <g fill={GOLD}>{Array.from({ length: 7 }, (_, i) => <g key={i}><circle cx={89 + i * 9} cy="96" r="2" /><circle cx={89 + i * 9} cy="107" r="2" /></g>)}</g>
      <T x={86} y={88} s={6.500} f="varela" fill={GOLD}>SV1</T><T x={128} y={88} s={6.500} f="varela" fill={GOLD}>SV2</T>
      <path d="M50 229H188" stroke="#d6d9da" strokeWidth="3.600" strokeDasharray=".1 6.700" strokeLinecap="round" />
      <path d="M54 124H190" stroke="#6b6d70" strokeWidth="3" strokeDasharray=".1 7.200" strokeLinecap="round" />
      <circle cx="24" cy="211" r="4" fill={GOLD} /><circle cx="207" cy="229" r="3" fill={GOLD} />
      <g fill="url(#steel)">{[[17, 242], [52, 245], [87, 248]].map(([x, y]) => <path key={x} d={`M${x - 6} ${y - 6}l6 4 7-3-3 8 2 6-8-3-5 2 2-7Z`} />)}{[25, 33, 41, 60, 68, 76].map((x) => <circle key={x} cx={x} cy="271" r="3" />)}</g>
      <circle cx="105" cy="252" r="5" fill={GOLD} /><circle cx="105" cy="272" r="2" fill={GOLD} /><circle cx="105" cy="290" r="5" fill={GOLD} />
      <Print x={24} y={284} w={68} title="BPM & SWING">{['hold BPM and turn', 'knob A - swing', 'knob B - fine bpm']}</Print>
      <Print x={122} y={284} w={64} title="SAMPLE">{['1 hold record and', 'use microphone /', 'line in', '2 hold 1-16']}</Print>
      <Print x={24} y={344} w={68} title="CLEAR">{['1 hold record', '2 press pattern']}</Print>
      <Print x={122} y={352} w={64} title="DUPLICATE">{['hold write', '+ pattern 1-16']}</Print>
      {/* own quick guide, in the free area beside the makers' print */}
      <g fill={WHITE}>{['click a function key to hold it,', 'click again to let go.', 'pattern + keys: chain patterns.', 'fx + keys: 16 effects.', 'write, play, turn a knob: lock it to the steps.'].map((line, i) => <T key={line} x={24} y={400 + i * 9.500} s={7.800} f="varela" fill={WHITE}>{line}</T>)}</g>
      <g opacity=".85"><Ce x={24} y={454} k={0.8} c={GOLD} /><Eac x={54} y={454} k={0.8} c={GOLD} /><Bin x={82} y={454} k={0.85} c={GOLD} /><circle cx="106" cy="460" r="6" fill="none" stroke={GOLD} /><path d="M106 454v12M106 460l-4.500 4M106 460l4.500 4" stroke={GOLD} /></g>
      <T x={24} y={479} s={5.800} f="varela" fill="#7d5b30">PO-33 teenage engineering, designed in Stockholm, assembled in China</T>
    </>
  );
}

const Jack = ({ x, on: plugged, label, act }: { x: number; on: boolean; label: string; act: () => void }) => (
  <button type="button" className={`po-jack ${x < 100 ? '' : 'far'} ${plugged ? 'in' : ''}`} style={{ left: x, top: 78 }} aria-pressed={plugged} aria-label={label} onClick={() => { act(); plug(); }}>
    {[4, 10, 16, 22].map((z) => <i key={z} className="mat" style={{ transform: `translateZ(${z}px)` }} />)}
    <i className="jack-top mat" style={{ transform: 'translateZ(26px)' }} />{plugged && <i className="cable mat" style={{ transform: 'translateZ(14px)' }} />}
  </button>
);

function BackParts() {
  const { power, stand, headphones, lineIn } = useDesk((s) => s);
  return (
    <>
      <Jack x={6} on={headphones} label="headphone output" act={() => plugHeadphones(!get().headphones)} />
      <Jack x={176} on={lineIn} label="line input: record the sampler itself" act={() => plugLineIn(!get().lineIn)} />
      <button type="button" className="po-cells" aria-pressed={power} aria-label={power ? 'take the batteries out' : 'put the batteries in'} style={{ left: 44, top: 117, transform: `translateZ(${power ? 0 : 60}px)` }}
        onClick={toggleCells}>
        {[8, 14, 20, 26, 32, 38, 42].map((z, i) => {
          const r = 21 * Math.sin(Math.acos(Math.min(1, Math.abs((z - 21) / 21.500))));
          return (
            <svg key={z} className="layer mat" width="150" height="92" viewBox="0 0 150 92" style={{ transform: `translateZ(${z}px)` }}>
              {[22, 67].map((cy) => (
                <g key={cy}>
                  <rect x="0" y={cy - Math.min(r, 6)} width="6" height={Math.min(r, 6) * 2} fill="#b9bcbe" /><rect x="6" y={cy - r} width="48" height={2 * r} fill="url(#po-green)" /><rect x="54" y={cy - r} width="92" height={2 * r} fill="url(#po-silver)" /><rect x="146" y={cy - r * 0.6} width="4" height={r * 1.200} fill="#8d9092" />
                  {i === 6 && <><path d={`M38 ${cy}h10M43 ${cy - 5}v10`} stroke="#fff" strokeWidth="2.600" /><T x={101} y={cy + 4} s={11} a="middle" fill="#26292b">AAA 1.5V</T></>}
                </g>
              ))}
              <defs>
                <linearGradient id="po-green" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#5a9c00" /><stop offset=".35" stopColor="#a6f01c" /><stop offset="1" stopColor="#4a8200" /></linearGradient>
                <linearGradient id="po-silver" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#85898c" /><stop offset=".35" stopColor="#f3f5f6" /><stop offset="1" stopColor="#5d6164" /></linearGradient>
              </defs>
            </svg>
          );
        })}
      </button>
      <button type="button" className={`po-stand ${stand ? 'out' : ''}`} aria-pressed={stand} aria-label="wire stand" style={{ left: 6, top: 104 }} onClick={toggleStand}>
        <svg className="mat" width="212" height="84" viewBox="0 0 212 84" aria-hidden="true"><path d="M4 74a6 6 0 1 0 .010 0M8 66L46 4H200q6 0 6 6V26" fill="none" stroke="#6d6a62" strokeWidth="5" /><path d="M4 74a6 6 0 1 0 .010 0M8 66L46 4H200q6 0 6 6V26" fill="none" stroke="#d8d5cb" strokeWidth="2.500" /></svg>
      </button>
    </>
  );
}

const wall = (color: string) => <path d={BOARD} fillRule="evenodd" fill={color} />;
const cell = (z: number) => {
  const r = 21 * Math.sin(Math.acos(Math.min(1, Math.abs((z - 21) / 21.500))));
  return <>{[139, 184].map((y) => <rect key={y} x="46" y={y - r} width="146" height={2 * r} fill="#74787a" />)}</>;
};

export const po33: Device = {
  id: 'po33', name: 'pocket operator', w: W, h: H, d: D, outline: BOARD,
  cuts: [...[4, 12, 21, 30, 38].map((z) => ({ z, art: <DeskCells z={z} /> })), ...cutsBetween(PCB, D - 1, 3, () => wall('#8b7a55'))],
  front: <Front />,
  raised: (
    <>
      <PartsLayer />
      <Lcd /><LockTab /><Keys /><Knobs />
    </>
  ),
  back: <g />,
  raisedBack: <div className="side" style={{ transform: `translateZ(${-PCB}px)` }}><Layer z={0.6} w={W} h={H}><Back /></Layer><BackParts /></div>,
  views: { front: 'front', back: 'back', top: 'top', bottom: 'bottom', left: 'left', right: 'right' },
};

/** Batteries seen from the side. In hand the real, removable ones replace them. */
function DeskCells({ z }: { z: number }) {
  const held = useDesk((s) => s.held === 'po33');
  return held ? null : cell(z);
}

function PartsLayer() {
  return (
    <>
      {[2, 5].map((z) => <Layer key={z} z={D + z} x={16} y={118} w={226} h={118}><path d="M19 124H239V233H19Z" fill="#3a4047" /></Layer>)}
      <Layer z={D + 8} x={16} y={114} w={226} h={122}>
        <path d="M19 124H239V233H19Z" fill="#33383e" stroke="#7b858d" strokeWidth=".8" /><path d="M25 135H233V222H25Z" fill="#15171a" />
        <path d="M51 128H207M58 228H214" stroke="#cfd3d5" strokeWidth="9" strokeDasharray="2.600 5.200" /><path d="M51 122H207" stroke="#c9a24a" strokeWidth="5" strokeDasharray="2.600 5.200" />
      </Layer>
      <Layer z={D + 5} x={204} y={90} w={24} h={24}><rect x="211" y="97" width="11" height="12" fill="#a08a49" /><circle cx="216.500" cy="103" r="1" fill="#111" /></Layer>
    </>
  );
}
