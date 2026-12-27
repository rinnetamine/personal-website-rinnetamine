import { Fragment, useEffect, useState } from 'react';
import { arm, play, playKey, stop, tempo } from './audio';
import { get, set, setTempo, setTone, show, toggle, FX, type Mode } from './store';
import { TEMPO_MAX, TEMPO_MIN, TEMPO_PRESETS } from './pattern';
import { Knob } from './Knob';
import { Lcd } from './Lcd';
import { Layer, press, Screw, Slab, Smd, useDesk } from './parts';

export const SAMPLER = { w: 430, h: 676 };
const { w, h } = SAMPLER;
const BOARD = 'M16 0H150l8 10H272l8-10H414a16 16 0 0 1 16 16V240l-7 7v28l7 7V660a16 16 0 0 1-16 16H16a16 16 0 0 1-16-16V282l7-7v-28l-7-7V16A16 16 0 0 1 16 0Z';
const BEZEL = 'M17 48.500H413a4.500 4.500 0 0 1 4.500 4.500V227a4.500 4.500 0 0 1-4.500 4.500H17a4.500 4.500 0 0 1-4.500-4.500V53a4.500 4.500 0 0 1 4.500-4.500ZM20 56V224H410V56Z';
const PRINT = ['loop', 'stut', 'oct+', 'oct-', 'rev', 'trig'];
const COL = (i: number) => 20 + i * 67;
const ROW = (i: number) => 378 + i * 72;
const CODES = ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'KeyQ', 'KeyW', 'KeyE', 'KeyR', 'KeyA', 'KeyS', 'KeyD', 'KeyF', 'KeyZ', 'KeyX', 'KeyC', 'KeyV'];

const changeTempo = (bpm: number) => { tempo(() => setTempo(bpm)); show('bpm', get().bpm); };

function pressKey(i: number) {
  const s = get();
  if (s.mode === 'sound') { set({ slot: i }); show('snd', i + 1); playKey(i, s.lastKey[i]); }
  else if (s.mode === 'pattern') { set(s.playing ? { queued: i } : { pattern: i }); show('pat', i + 1); }
  else if (s.mode === 'bpm') { if (i < TEMPO_PRESETS.length) changeTempo(TEMPO_PRESETS[i]); }
  else if (s.mode === 'fx') { if (i < FX.length) set({ fx: s.fx === i ? null : i }); }
  else if (s.mode === 'rec') void arm(s.armed === i ? null : i);
  else if (s.write) { toggle(s.slot, i); if (!s.playing) playKey(s.slot, s.lastKey[s.slot]); }
  else { set({ lastKey: s.lastKey.map((key, slot) => (slot === s.slot ? i : key)) }); playKey(s.slot, i); }
}

const latch = (mode: Mode) => {
  const s = get();
  if (s.armed !== null) void arm(null);
  set({ mode: s.mode === mode ? null : mode });
};

const FUNCTIONS: { name: string; label: string; act: () => void; on: (s: ReturnType<typeof get>) => boolean; tint?: string }[] = [
  { name: 'sound', label: 'sound: keys pick a sound', act: () => latch('sound'), on: (s) => s.mode === 'sound' },
  { name: 'pattern', label: 'pattern: keys pick a pattern', act: () => latch('pattern'), on: (s) => s.mode === 'pattern' },
  { name: 'bpm', label: 'bpm: keys 1 to 3 and knob a set the tempo', act: () => latch('bpm'), on: (s) => s.mode === 'bpm' },
  { name: 'knobs', label: 'knobs: switch to filter and resonance', act: () => set({ filterPage: !get().filterPage }), on: (s) => s.filterPage },
  { name: 'fx', label: 'effects: keys 1 to 6 switch an effect', act: () => latch('fx'), on: (s) => s.mode === 'fx' },
  { name: 'rec', label: 'record: pick a key, then use another gadget', act: () => latch('rec'), on: (s) => s.mode === 'rec', tint: 'rec' },
  { name: 'write', label: 'write: keys switch steps on and off', act: () => set({ write: !get().write }), on: (s) => s.write },
  { name: 'play', label: 'play', act: () => (get().playing ? stop() : play()), on: (s) => s.playing, tint: 'go' },
];

/** What a number key means right now, for its light and its screen reader name. */
function keyState(s: ReturnType<typeof get>, i: number): { lit: boolean; name: string; toggles: boolean } {
  const n = i + 1;
  if (s.mode === 'sound') return { lit: s.slot === i || s.beat.hits.includes(i), name: `sound ${n}${s.recorded.includes(i) ? ', recorded' : ''}`, toggles: false };
  if (s.mode === 'pattern') return { lit: (s.queued ?? s.pattern) === i, name: `pattern ${n}`, toggles: true };
  if (s.mode === 'bpm') return { lit: s.bpm === TEMPO_PRESETS[i], name: i < 3 ? `${TEMPO_PRESETS[i]} bpm` : `key ${n}, unused here`, toggles: i < 3 };
  if (s.mode === 'fx') return { lit: s.fx === i, name: i < 6 ? `effect ${FX[i]}` : `key ${n}, unused here`, toggles: i < 6 };
  if (s.mode === 'rec') return { lit: s.armed === i, name: `record into sound ${n}`, toggles: true };
  if (s.write) return { lit: (s.patterns[s.pattern][s.slot][i] !== null) !== (s.beat.step === i), name: `step ${n}`, toggles: true };
  return { lit: s.beat.hits.includes(i), name: `key ${n}`, toggles: false };
}

function Keys() {
  const s = useDesk((state) => state);
  const [down, setDown] = useState<number | null>(null);
  const active = s.held === 'sampler' && !s.flipped;
  useEffect(() => {
    if (!active) return;
    const onDown = (e: KeyboardEvent) => {
      const i = CODES.indexOf(e.code);
      if (i < 0 || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
      setDown(i);
      pressKey(i);
    };
    const onUp = () => setDown(null);
    addEventListener('keydown', onDown);
    addEventListener('keyup', onUp);
    return () => { removeEventListener('keydown', onDown); removeEventListener('keyup', onUp); setDown(null); };
  }, [active]);

  return (
    <>
      {CODES.map((code, i) => {
        const { lit, name, toggles } = keyState(s, i);
        const pressed = toggles && (s.write && !s.mode ? s.patterns[s.pattern][s.slot][i] !== null : lit);
        return (
          <button key={code} type="button" className={`key ${down === i ? 'down' : ''}`} style={{ left: COL(i % 4), top: ROW(i >> 2) }}
            aria-label={name} aria-pressed={toggles ? pressed : undefined} {...press(() => pressKey(i))}>
            <i className="cast" /><i className="wall mat" /><i className="wall two mat" /><i className="cap mat">{i + 1}</i>
            <i className={`led ${lit ? 'lit' : ''}`} />
          </button>
        );
      })}
      {FUNCTIONS.map(({ name, label, act, on, tint = '' }, i) => (
        <button key={name} type="button" className={`key fn ${tint} ${on(s) ? 'latched' : ''}`} style={{ left: COL(4 + (i % 2)), top: ROW(i >> 1) }}
          aria-label={label} aria-pressed={on(s)} {...press(act)}>
          <i className="cast" /><i className="wall mat" /><i className="wall two mat" /><i className="cap mat">{name}</i>
          <i className={`led ${on(s) ? 'lit' : ''}`} />
        </button>
      ))}
    </>
  );
}

function Knobs() {
  const { mode, bpm, filterPage, tones, slot } = useDesk((s) => s);
  const tone = tones[slot];
  const percent = (v: number) => Math.round(v * 100);
  return (
    <>
      {mode === 'bpm'
        ? <Knob x={78} y={294} size={106} label="knob a, tempo" value={bpm} min={TEMPO_MIN} max={TEMPO_MAX} step={1} text={`${bpm} bpm`} onChange={changeTempo} />
        : filterPage
          ? <Knob x={78} y={294} size={106} label="knob a, filter" value={tone.cutoff} min={0} max={1} step={0.01} text={`${percent(tone.cutoff)} percent`}
              onChange={(cutoff) => { setTone({ cutoff }); show('frq', percent(cutoff)); }} />
          : <Knob x={78} y={294} size={106} label="knob a, pitch" value={tone.pitch} min={-5} max={5} step={1} text={`${tone.pitch} scale steps`}
              onChange={(pitch) => { setTone({ pitch }); show('key', pitch); }} />}
      {filterPage
        ? <Knob x={190} y={308} size={64} label="knob b, resonance" value={tone.resonance} min={0} max={1} step={0.01} text={`${percent(tone.resonance)} percent`}
            onChange={(resonance) => { setTone({ resonance }); show('res', percent(resonance)); }} />
        : <Knob x={190} y={308} size={64} label="knob b, volume" value={tone.volume} min={0} max={1} step={0.01} text={`${percent(tone.volume)} percent`}
            onChange={(volume) => { setTone({ volume }); show('vol', percent(volume)); }} />}
    </>
  );
}

const Chip = ({ x, y, size, pins }: { x: number; y: number; size: number; pins: number }) => (
  <g transform={`translate(${x} ${y})`} fill="#c3c6c7">
    {Array.from({ length: pins }, (_, i) => {
      const at = 5 + (i * (size - 10)) / (pins - 1) - 1;
      return <path key={i} d={`M${at} -5h2v${size + 10}h-2Z M-5 ${at}h${size + 10}v2h-${size + 10}Z`} />;
    })}
  </g>
);

function Board() {
  return (
    <>
      <Slab from={2} to={7} w={w} h={h}><path d={BOARD} fill="#8a7a4e" /></Slab>
      <Layer z={7} w={w} h={h}>
        <path d={BOARD} fill="url(#board)" stroke="#454b4e" strokeWidth="1" />
        {/* copper under the mask */}
        <g fill="none" stroke="#323a3d" strokeWidth="2.200">
          {Array.from({ length: 9 }, (_, i) => <path key={i} d={`M${262 + i * 6} 300V${338 + i * 3}L${250 - i * 26} ${352 + i * 1.500}H${214 + i * 3}`} />)}
          {Array.from({ length: 7 }, (_, i) => <path key={i} d={`M${318} ${262 + i * 6}H${352 + i * 4}L${372 + i * 5} ${282 + i * 6}V${352 - i}H${330 + i * 8}V364`} />)}
          {Array.from({ length: 6 }, (_, i) => <path key={i} d={`M${268 + i * 7} 250V${238 + i}H${230 - i * 12}V226`} />)}
          {[0, 1, 2, 3].map((r) => <path key={r} d={`M8 ${ROW(r) + 60}H422M8 ${ROW(r) + 64}H422`} />)}
          {Array.from({ length: 6 }, (_, c) => <path key={c} d={`M${COL(c) + 60} 372V664`} />)}
        </g>
        <g fill="#b99b5b">
          {[[236, 262], [242, 270], [236, 278], [350, 330], [358, 336], [232, 352], [136, 330], [142, 338], [300, 350], [312, 354], [402, 342]].map(([x, y]) => <circle key={`${x}${y}`} cx={x} cy={y} r="2.200" />)}
        </g>
        <g fill="#14171a">{[[236, 262], [242, 270], [350, 330], [300, 350]].map(([x, y]) => <circle key={`${x}${y}`} cx={x} cy={y} r=".9" />)}</g>
        {/* hanging slot */}
        <rect x="188" y="18" width="54" height="14" rx="7" fill="#c8a869" /><rect x="191" y="21" width="48" height="8" rx="4" fill="#c5c9cc" />
        {/* switch pads */}
        <g fill="url(#steel)">
          {Array.from({ length: 24 }, (_, i) => [COL(i % 6), ROW(Math.floor(i / 6))]).map(([x, y]) => (
            <path key={`${x}-${y}`} d={`M${x - 3.500} ${y + 8}h6v8h-6Z M${x - 3.500} ${y + 38}h6v8h-6Z M${x + 51.500} ${y + 8}h6v8h-6Z M${x + 51.500} ${y + 38}h6v8h-6Z`} />
          ))}
        </g>
        <Chip x={256} y={256} size={62} pins={12} />
        <g fill="#c3c6c7"><path d="M226 292h5v5h-5zM226 300h5v5h-5z" /></g>
        <Smd x={236} y={300} code="103" vertical /><Smd x={340} y={262} code="472" /><Smd x={340} y={276} kind="c" /><Smd x={246} y={336} code="0" />
        <Smd x={216} y={258} kind="c" vertical /><Smd x={340} y={312} kind="c" /><Smd x={136} y={256} code="104" vertical /><Smd x={228} y={330} kind="c" vertical />
        <Screw x={18} y={18} turn={12} /><Screw x={412} y={18} turn={41} /><Screw x={18} y={658} turn={55} /><Screw x={412} y={658} turn={3} />
        <g className="label" fill="#dfe3e4" fontSize="7.500">
          <text x="36" y="21" fontSize="11">tally 16</text><text x="36" y="32" fill="#8f979b">sampler / sequencer</text>
          <text x="78" y="238" textAnchor="middle">a</text><text x="190" y="266" textAnchor="middle">b</text>
          <text x="78" y="361" textAnchor="middle" fill="#8f979b">pitch / filter</text>
          <text x="190" y="361" textAnchor="middle" fill="#8f979b">vol / res</text>
          <g fill="#6d767a" fontSize="6">
            <text x="322" y="254">u1</text><text x="332" y="256">r4</text><text x="352" y="290">c7</text><text x="242" y="327">r9</text><text x="330" y="304">c2</text><text x="386" y="250">ls1</text>
            <text x="142" y="244">r2</text><text x="204" y="672">rev c</text><text x="300" y="21">tp1</text>
          </g>
        </g>
        <circle cx="318" cy="19" r="3.500" fill="#c8a869" />
        {/* legends above the keys: effect, then tempo preset */}
        <g className="label" fontSize="8.500" fill="#dfe3e4">
          {PRINT.map((name, i) => <text key={name} x={COL(i % 4)} y={ROW(i >> 2) - 5}>{name}{i < 3 && <tspan dx="3" fill="#8b9599">{TEMPO_PRESETS[i]}</tspan>}</text>)}
          <text x={COL(0)} y={ROW(2) - 5} fill="#8b9599">drums</text>
        </g>
      </Layer>
      {/* tall parts */}
      <Slab from={8} to={14} gap={3} x={256} y={256} w={62} h={62}><rect x="256" y="256" width="62" height="62" rx="2" fill="#0c0d0e" /></Slab>
      <Layer z={14} x={256} y={256} w={62} h={62}>
        <rect x="256.500" y="256.500" width="61" height="61" rx="2" fill="#1b1d1f" stroke="#3a3e41" />
        <circle cx="264" cy="264" r="2.500" fill="#0c0d0e" />
        <text className="label" x="287" y="286" fontSize="7" textAnchor="middle" fill="#8d9498">sq-16a</text><text className="label" x="287" y="297" fontSize="6" textAnchor="middle" fill="#666d71">0427 dvt</text>
      </Layer>
      <Slab from={8} to={22} x={330} y={322} w={40} h={16}><rect x="331" y="323" width="38" height="14" rx="7" fill="#7f8488" /></Slab>
      <Layer z={22} x={330} y={322} w={40} h={16}><rect x="331" y="323" width="38" height="14" rx="7" fill="url(#steel)" stroke="#777c80" strokeWidth=".6" /><text className="label" x="350" y="332.500" fontSize="6" textAnchor="middle" fill="#3c4144">16.000</text></Layer>
      <Slab from={8} to={13} gap={2.500} x={366} y={252} w={56} h={56}><circle cx="394" cy="280" r="26" fill="#6b7074" /></Slab>
      <Layer z={13} x={366} y={252} w={56} h={56}>
        <circle cx="394" cy="280" r="26" fill="url(#steel)" /><circle cx="394" cy="280" r="20" fill="none" stroke="#7d8286" strokeWidth=".7" />
        <g fill="#222527">{[[0, 0], [9, 0], [-9, 0], [4.500, 8], [-4.500, 8], [4.500, -8], [-4.500, -8]].map(([x, y]) => <circle key={`${x}${y}`} cx={394 + x} cy={280 + y} r="1.700" />)}</g>
      </Layer>
      <Slab from={8} to={34} x={390} y={320} w={28} h={28}><circle cx="404" cy="334" r="11" fill="#17191b" /></Slab>
      <Layer z={34} x={390} y={320} w={28} h={28}><circle cx="404" cy="334" r="11" fill="#1f2224" /><circle cx="404" cy="334" r="8.500" fill="url(#steel)" /><path d="M404 326v16M396 334h16" stroke="#7b8084" strokeWidth=".8" /></Layer>
    </>
  );
}

export function SamplerFront() {
  return (
    <>
      <Board />
      <Slab from={8} to={16} x={12} y={48} w={406} h={184}><path fillRule="evenodd" d={BEZEL} fill="#8b9093" /></Slab>
      <Layer z={16} x={12} y={48} w={406} h={184}>
        <path fillRule="evenodd" d={BEZEL} fill="url(#brushed)" stroke="#f4f5f5" strokeWidth=".7" />
      </Layer>
      <Lcd x={20} y={56} z={9} />
      <Knobs />
      <Keys />
    </>
  );
}

export function SamplerBack() {
  return (
    <>
      <Layer z={0} w={w} h={h}>
        <g transform={`translate(${w} 0) scale(-1 1)`}><path d={BOARD} fill="url(#board)" stroke="#454b4e" /></g>
        <g fill="none" stroke="#323a3d" strokeWidth="2.200">
          {Array.from({ length: 10 }, (_, i) => <path key={i} d={`M${60 + i * 7} 262V${290 + i * 4}L${90 + i * 24} ${330 + i * 2}V660`} />)}
          {[0, 1, 2, 3].map((r) => <path key={r} d={`M8 ${ROW(r) + 60}H422`} />)}
        </g>
        <g fill="url(#steel)">
          {Array.from({ length: 24 }, (_, i) => [COL(i % 6), ROW(Math.floor(i / 6))]).map(([x, y]) => <g key={`${x}-${y}`}><circle cx={x + 10} cy={y + 6} r="3" /><circle cx={x + 42} cy={y + 6} r="3" /></g>)}
        </g>
        <Screw x={18} y={18} /><Screw x={412} y={18} turn={50} /><Screw x={18} y={658} turn={5} /><Screw x={412} y={658} turn={33} />
        <rect x="188" y="18" width="54" height="14" rx="7" fill="#c8a869" /><rect x="191" y="21" width="48" height="8" rx="4" fill="#c5c9cc" />
        <rect x="24" y="60" width="382" height="186" rx="4" fill="#0e1011" stroke="#4d5356" />
        <g className="label" fontSize="8" fill="#8f979b"><text x="36" y="24" fontSize="11" fill="#dfe3e4">tally 16</text><text x="36" y="276">bt1 2x cell 1.5v</text><text x="330" y="276">rev c / 0427</text></g>
      </Layer>
      {[108, 198].map((y, i) => (
        <Fragment key={y}>
          {[4, 9, 14, 19, 23, 27].map((z, n) => (
            <Layer key={z} z={z} x={40} y={y - 40} w={350} h={80}>
              <defs><linearGradient id={`cell${i}`} gradientUnits="userSpaceOnUse" x1="0" x2="0" y1="70" y2="146" gradientTransform={`translate(0 ${i * 90})`}>
                <stop offset="0" stopColor="#5a5f62" /><stop offset=".3" stopColor="#e6e9ea" /><stop offset=".55" stopColor="#b3b8ba" /><stop offset="1" stopColor="#3c4043" />
              </linearGradient></defs>
              <rect x="52" y={y - [34, 38, 36, 31, 24, 14][n]} width="318" height={[68, 76, 72, 62, 48, 28][n]} rx="3" fill={`url(#cell${i})`} />
              {n === 5 && <text className="label" x="211" y={y + 4} fontSize="12" textAnchor="middle" fill="#2a2f32">{i ? '-  dry cell 1.5v  +' : '+  dry cell 1.5v  -'}</text>}
            </Layer>
          ))}
        </Fragment>
      ))}
      <div className="guide sticker mat" style={{ left: 24, top: 292, width: 382, height: 350 }}>
        <p>keys 1-16 play the selected sound.</p>
        <p>sound, pattern, bpm, fx: press, then a key.</p>
        <p>knobs: pitch and volume, or filter and resonance.</p>
        <p>write: keys become steps.</p>
        <p>rec: pick a key, then use another gadget.</p>
      </div>
    </>
  );
}
