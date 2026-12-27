import { useEffect, useRef, useState } from 'react';
import { drive, MAX_SPEED, newTrip, signAt, type Trip } from './drive';
import Lcd, { type Mode } from './Lcd';
import { at, Face, Key, Prism, Screw } from './solid';
import { sound } from './sound';

export const HANDHELD = { w: 392, h: 726 };
const DIAL = { x: 284, y: 606, r: 92 };
const SWEEP = 135;
const angleOf = (speed: number) => (speed / MAX_SPEED) * 2 * SWEEP - SWEEP;
const polar = (r: number, deg: number) => { const a = ((deg - 90) * Math.PI) / 180; return [r * Math.cos(a), r * Math.sin(a)]; };

export default function Handheld({ held, onRead }: { held: boolean; onRead: () => void }) {
  const [slotted, setSlotted] = useState(false);
  const [mode, setMode] = useState<Mode>('empty');
  const [trip, setTrip] = useState<Trip>(newTrip);
  const [dial, setDial] = useState(0);
  const [said, setSaid] = useState('');
  const asked = useRef(0);
  const knob = useRef<HTMLDivElement>(null);
  const grip = useRef<{ from: number; value: number } | null>(null);

  const turn = (value: number) => {
    const next = Math.max(0, Math.min(MAX_SPEED, value));
    if (Math.floor(next / 5) !== Math.floor(asked.current / 5)) sound.detent();
    asked.current = next;
    setDial(next);
  };

  useEffect(() => {
    if (mode !== 'test') return;
    const id = setTimeout(() => setMode('ready'), 900);
    return () => clearTimeout(id);
  }, [mode]);

  // Putting the console down ends the trip.
  useEffect(() => { if (!held) setMode((m) => (m === 'drive' ? 'ready' : m)); }, [held]);

  useEffect(() => {
    if (mode !== 'drive') return;
    let state = newTrip();
    let last = performance.now();
    let frame = 0;
    const loop = (now: number) => {
      const before = state;
      // Fixed small steps, so a dropped frame cannot look like hard braking.
      for (let left = Math.min(0.25, (now - last) / 1000); left > 0; left -= 1 / 120) state = drive(state, asked.current, Math.min(left, 1 / 120));
      last = now;
      if (Math.floor(state.distance / 14) !== Math.floor(before.distance / 14)) sound.tick();
      const sign = signAt(state.t);
      if (sign && !signAt(before.t)) { sound.sign(); setSaid(`Limit ${sign.limit} ahead`); }
      if (state.faults.some((f) => !before.faults.includes(f))) sound.fault();
      setTrip(state);
      if (state.done) { sound.done(); setSaid(`Trip over. Driver score ${Math.round(state.score)} out of 100.`); setMode('done'); return; }
      frame = requestAnimationFrame(loop);
    };
    frame = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(frame);
  }, [mode]);

  const slotIn = () => { if (!slotted) { setSlotted(true); setMode('test'); sound.slot(); } };
  // The cartridge button goes away once used, so hand its focus to the start button.
  useEffect(() => { if (slotted) document.querySelector<HTMLElement>('.handheld .key > [aria-label="Start the drive"]')?.focus({ preventScroll: true }); }, [slotted]);
  const start = () => {
    if (!slotted) { slotIn(); return; }
    if (mode === 'test') return;
    sound.key(); turn(0); setTrip(newTrip()); setSaid('Go. Limit 50.'); setMode('drive');
    knob.current?.focus({ preventScroll: true });
  };

  const pointerAngle = (e: React.PointerEvent) => {
    const box = knob.current!.getBoundingClientRect();
    return (Math.atan2(e.clientY - box.top - box.height / 2, e.clientX - box.left - box.width / 2) * 180) / Math.PI;
  };

  return (
    <>
      <p className="sr" role="status">{said}</p>
      <Prism x={6} y={126} w={348} h={588} r={12} z0={0} z1={9} fill="#25292b" />
      {/* circuit board, seen through the window in the case */}
      <Face x={6} y={126} w={348} h={588} z={9}>
        <rect width="348" height="588" rx="12" fill="#1c4fa3" />
        <g fill="none" stroke="#4f7fcb" strokeWidth="2">
          {Array.from({ length: 9 }, (_, i) => <path key={i} d={`M${24 + i * 5} 380V${440 + i * 5}L${54 + i * 5} ${470 + i * 5}V586`} />)}
          <path d="M100 392H124L140 408V470M96 560H128L146 542V500M20 520H40L52 532V570" />
        </g>
        <g fill="#d9b25c"><circle cx="30" cy="398" r="5" /><circle cx="144" cy="556" r="5" /><circle cx="30" cy="556" r="5" /></g>
        <g fill="#1c4fa3"><circle cx="30" cy="398" r="2" /><circle cx="144" cy="556" r="2" /><circle cx="30" cy="556" r="2" /></g>
        <g className="silk"><text x="92" y="408">u1</text><text x="26" y="468">y1</text><text x="58" y="484">bt1</text><text x="128" y="440">c4</text></g>
        <path d="M66 412h54v44h-54Z" fill="none" stroke="#dfe8f6" strokeWidth="1" />
        <ellipse cx="90" cy="522" rx="38" ry="36" fill="#0b2450" opacity=".6" transform="translate(3 6)" />
      </Face>
      <Prism x={78} y={544} w={42} h={34} r={2} z0={9} z1={15} fill="#2a2d2f" />
      <Face x={72} y={540} w={54} h={42} z={15}>
        <g fill="#c8ccce">{Array.from({ length: 6 }, (_, i) => <g key={i}><rect x={8 + i * 7} y="0" width="3" height="5" /><rect x={8 + i * 7} y="37" width="3" height="5" /></g>)}</g>
        <rect x="6" y="4" width="42" height="34" rx="2" fill="#2c3032" /><circle cx="12" cy="32" r="2" fill="#596064" /><text x="27" y="24" textAnchor="middle" fontSize="8" fill="#aab1b4">oc-20</text>
      </Face>
      <Prism x={34} y={600} w={14} h={30} r={6} z0={9} z1={17} fill="#d0d4d6" />
      <Face x={34} y={600} w={14} h={30} z={17}><rect width="14" height="30" rx="6" fill="#dfe2e3" /><rect x="2.5" y="2.5" width="9" height="25" rx="4.5" fill="none" stroke="#a9afb2" /></Face>
      <Prism x={62} y={614} w={68} h={68} r={34} z0={9} z1={16} fill="#c3c8ca" facets={6} />
      <Face x={62} y={614} w={68} h={68} z={16}>
        <defs><linearGradient id="h-cell" x1="0" y1="0" x2="1" y2="1"><stop stopColor="#f4f5f5" /><stop offset=".5" stopColor="#b9bfc2" /><stop offset="1" stopColor="#dfe2e3" /></linearGradient></defs>
        <circle cx="34" cy="34" r="34" fill="url(#h-cell)" /><circle cx="34" cy="34" r="29" fill="none" stroke="#949b9e" />
        <path d="M34 20V32M28 26H40" stroke="#666d70" strokeWidth="2" /><text x="34" y="48" textAnchor="middle" fontSize="9" fill="#4d5356">3 v</text>
      </Face>

      <div className={`cart ${slotted ? 'in' : ''}`}>
        <div className="key">
          {!slotted && <button type="button" className="hit leaf" onClick={slotIn} aria-label="Slot in the OCTA Coach cartridge" style={{ width: 104, height: 112, ...at('translate3d(6px,2px,27px)') }} />}
          <Prism x={6} y={2} w={104} h={112} r={5} z0={13} z1={25} fill="#e9ebeb" />
          <Face x={6} y={2} w={104} h={112} z={25}>
            <rect width="104" height="112" rx="5" fill="#eff0f0" /><rect x="1" y="1" width="102" height="110" rx="4" fill="none" stroke="#fff" strokeWidth="2" />
            <path d="M14 5H90M14 9H90" stroke="#c4c9cb" strokeWidth="2" />
            <rect x="8" y="15" width="88" height="60" rx="2" fill="#17191a" />
            <path d="M44 24L22 75H82L60 24Z" fill="#3a3f42" /><path d="M52 27v5M52 38v7M52 52v9" stroke="#f1f2f2" strokeWidth="2" />
            <path d="M40 56h24l4 9v9H36v-9Z" fill="#f1f2f2" /><path d="M42.5 58.5h19l2 5.5h-23Z" fill="#17191a" /><path d="M38 67h6v3h-6ZM60 67h6v3h-6Z" fill="#ff5a1f" />
            <circle cx="82" cy="28" r="8" fill="#fff" stroke="#17191a" /><text x="82" y="31.5" textAnchor="middle" fontSize="9" fontWeight="700">50</text>
            <text x="9" y="89" fontSize="13" fontWeight="650" fill="#17191a">octa coach</text>
            <text x="9" y="102" fontSize="9.5" fill="#4a5054">20 second drive</text>
            <path d="M88 92l6 0l-3 6Z" fill="#ff5a1f" />
          </Face>
        </div>
      </div>

      <Prism x={0} y={120} w={360} h={600} r={16} z0={25.5} z1={32} fill="#e3e6e7" />
      <Prism x={0} y={120} w={360} h={600} r={16} z0={3} z1={12} fill="#e3e6e7" />
      <Lcd trip={trip} mode={mode} />
      <Prism x={22} y={174} w={316} h={244} r={5} z0={20} z1={32} fill="#303537" inside />
      <Prism x={22} y={500} w={146} h={198} r={8} z0={9} z1={32} fill="#d3d7d9" inside />
      <Face x={0} y={120} w={360} h={600} z={32}>
        <defs>
          <linearGradient id="h-case" x1=".2" y1="0" x2=".8" y2="1"><stop stopColor="#f7f8f8" /><stop offset="1" stopColor="#dfe2e4" /></linearGradient>
        </defs>
        <path fillRule="evenodd" fill="url(#h-case)" d="M16 0H344A16 16 0 0 1 360 16V584A16 16 0 0 1 344 600H16A16 16 0 0 1 0 584V16A16 16 0 0 1 16 0ZM27 54A5 5 0 0 0 22 59V293A5 5 0 0 0 27 298H333A5 5 0 0 0 338 293V59A5 5 0 0 0 333 54ZM30 380A8 8 0 0 0 22 388V570A8 8 0 0 0 30 578H160A8 8 0 0 0 168 570V388A8 8 0 0 0 160 380Z" />
        <rect x="1" y="1" width="358" height="598" rx="15" fill="none" stroke="#fff" strokeWidth="2" />
        <path d="M27 54H333" stroke="#8d9497" strokeWidth="1.5" />
        <Screw x={15} y={16} r={6} turn={12} /><Screw x={345} y={16} r={6} turn={40} /><Screw x={15} y={584} r={6} turn={28} /><Screw x={345} y={584} r={6} turn={55} />
        <text x="40" y="35" className="t-name small">twenty</text>
        <path d="M128 0V7H232V0" fill="none" stroke="#a5abae" strokeWidth="1.5" />
        <text x="320" y="32" textAnchor="end" className="t-tiny">s1</text>
        <g stroke="#1b1e20" strokeWidth="2">
          {Array.from({ length: 19 }, (_, i) => {
            const a = angleOf(i * 5); const [x1, y1] = polar(97, a); const [x2, y2] = polar(i % 2 ? 100 : 105, a);
            return <path key={i} strokeWidth={i % 2 ? 1 : 2} d={`M${DIAL.x + x1} ${DIAL.y - 120 + y1}L${DIAL.x + x2} ${DIAL.y - 120 + y2}`} />;
          })}
        </g>
        <ellipse cx={DIAL.x + 4} cy={DIAL.y - 120 + 12} rx="95" ry="94" opacity=".28" />
      </Face>
      <Key x={24} y={436} w={150} h={50} r={8} z0={30} z1={41} fill="#f4551b" label={slotted ? 'Start the drive' : 'Slot in OCTA Coach'} onClick={start}>
        <rect width="150" height="50" rx="8" fill="#ff6227" /><rect x="2" y="2" width="146" height="46" rx="6" fill="none" stroke="#ff8d62" strokeWidth="2" />
        <text x="75" y="32" textAnchor="middle" className="t-key">{mode === 'drive' ? 'restart' : 'start'}</text>
      </Key>
      <Key x={186} y={436} w={150} h={50} r={8} z0={30} z1={41} fill="#2a2e30" label="Skip the game and read about OCTA Coach" onClick={() => { sound.key(); if (mode === 'drive') setMode('ready'); onRead(); }}>
        <rect width="150" height="50" rx="8" fill="#2b2f31" /><rect x="2" y="2" width="146" height="46" rx="6" fill="none" stroke="#4b5154" strokeWidth="2" />
        <text x="75" y="32" textAnchor="middle" className="t-key" style={{ fill: '#fff' }}>skip, read</text>
      </Key>

      {/* the speed dial, overhanging the edge of the case */}
      <Prism x={DIAL.x - DIAL.r} y={DIAL.y - DIAL.r} w={DIAL.r * 2} h={DIAL.r * 2} r={DIAL.r} z0={14} z1={56} fill="#2c3032" facets={10} />
      <Face x={DIAL.x - DIAL.r} y={DIAL.y - DIAL.r} w={184} h={184} z={56} turn={angleOf(dial)}>
        <circle cx="92" cy="92" r="92" fill="#23272a" />
        <g stroke="#565d61" strokeWidth="2.5">{Array.from({ length: 60 }, (_, i) => { const [x1, y1] = polar(84, i * 6); const [x2, y2] = polar(91, i * 6); return <path key={i} d={`M${92 + x1} ${92 + y1}L${92 + x2} ${92 + y2}`} />; })}</g>
        <circle cx="92" cy="92" r="81" fill="#33383b" />
      </Face>
      <div className="disc face leaf" style={{ width: 158, height: 158, ...at(`translate3d(${DIAL.x - 79}px,${DIAL.y - 79}px,57px)`) }} />
      <Face x={DIAL.x - 79} y={DIAL.y - 79} w={158} h={158} z={58} turn={angleOf(dial)}>
        <rect x="74" y="4" width="10" height="27" rx="5" fill="#ff5a1f" />
        <circle cx="79" cy="79" r="77.5" fill="none" stroke="#fff" opacity=".7" />
      </Face>
      <Face x={DIAL.x - 60} y={DIAL.y - 20} w={120} h={60} z={58.5}><text x="60" y="26" textAnchor="middle" className="t-dial">speed</text><text x="60" y="43" textAnchor="middle" className="t-small">turn gently</text></Face>
      <div ref={knob} className="hit knob leaf" role="slider" tabIndex={0} aria-label="Speed" aria-valuemin={0} aria-valuemax={MAX_SPEED} aria-valuenow={Math.round(dial)} aria-valuetext={`${Math.round(dial)} km/h`}
        style={{ width: 184, height: 184, borderRadius: '50%', ...at(`translate3d(${DIAL.x - 92}px,${DIAL.y - 92}px,59px)`) }}
        onKeyDown={(e) => {
          const by = { ArrowUp: 4, ArrowRight: 4, ArrowDown: -4, ArrowLeft: -4, PageUp: 15, PageDown: -15, Home: -MAX_SPEED, End: MAX_SPEED }[e.key];
          if (by) { e.preventDefault(); turn(asked.current + by); }
        }}
        onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); grip.current = { from: pointerAngle(e), value: asked.current }; }}
        onPointerMove={(e) => {
          if (!grip.current) return;
          const now = pointerAngle(e);
          const delta = ((now - grip.current.from + 540) % 360) - 180;
          grip.current.from = now;
          grip.current.value = Math.max(0, Math.min(MAX_SPEED, grip.current.value + (delta / (2 * SWEEP)) * MAX_SPEED));
          turn(grip.current.value);
        }}
        onPointerUp={() => { grip.current = null; }} onPointerCancel={() => { grip.current = null; }} />
    </>
  );
}
