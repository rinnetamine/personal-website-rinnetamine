import { useEffect, useState, useSyncExternalStore } from 'react';
import { currentStep, getState, Mode, pressKey, pressMode, setBpm, setTone, State, subscribe, toggleFilter, togglePlay, toggleWrite } from './engine';
import { EFFECTS, stepHas } from './pattern';
import { inert, Key, Knob, Layer, Screw } from './parts';
import { Lcd } from './Lcd';

export const SAMPLER = { w: 440, h: 720 };
const { w, h } = SAMPLER;
/** A board with a round ear at the top right for the speaker. */
export const samplerShape = 'M14 40H262Q276 40 281 30A84 84 0 0 1 440 92V706Q440 720 426 720H14Q0 720 0 706V54Q0 40 14 40Z';
const col = (i: number) => 20 + i * 83;
const row = (i: number) => 322 + i * 78;
const CODES = ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'KeyQ', 'KeyW', 'KeyE', 'KeyR', 'KeyA', 'KeyS', 'KeyD', 'KeyF', 'KeyZ', 'KeyX', 'KeyC', 'KeyV'];
const effectNames = ['short loop', 'stutter', 'octave up', 'octave down', 'reverse', 'retrigger'];
const MODES: Mode[] = ['sound', 'pattern', 'tempo'];

export const useSampler = () => useSyncExternalStore(subscribe, getState);

/** The step being heard, read from the audio clock once per frame. */
function useStep(playing: boolean) {
  const [step, setStep] = useState(-1);
  useEffect(() => {
    if (!playing) return setStep(-1);
    let frame = 0;
    const loop = () => {
      setStep(currentStep());
      frame = requestAnimationFrame(loop);
    };
    loop();
    return () => cancelAnimationFrame(frame);
  }, [playing]);
  return step;
}

function keyLabel(s: State, k: number) {
  const n = k + 1;
  if (s.mode === 'sound') return `sound slot ${n}${s.filled[k] ? '' : ', empty'}`;
  if (s.mode === 'pattern') return `pattern ${n}`;
  if (s.mode === 'tempo') return k < 3 ? `tempo ${[80, 120, 140][k]}` : `key ${n}, unused`;
  if (s.mode === 'effect') return effectNames[k] ?? `key ${n}, unused`;
  if (s.mode === 'record') return `record into slot ${n}${s.filled[k] ? '' : ', empty'}`;
  return s.write ? `step ${n}` : `play key ${n}`;
}
function keyLit(s: State, k: number) {
  if (s.mode === 'sound') return k === s.slot;
  if (s.mode === 'pattern') return k === s.bank.current;
  if (s.mode === 'tempo') return [80, 120, 140][k] === s.bpm;
  if (s.mode === 'effect') return EFFECTS[k] !== undefined && EFFECTS[k] === s.effect;
  if (s.mode === 'record') return k === s.armed;
  return s.write && stepHas(s.bank.patterns[s.bank.current][k], { slot: s.slot, key: s.key });
}

const Resistor = ({ x, y, code, up }: { x: number; y: number; code: string; up?: boolean }) => (
  <g transform={`translate(${x} ${y})${up ? ' rotate(90)' : ''}`}>
    <rect x="-9" y="-4" width="18" height="8" fill="#c9ccd0" />
    <rect x="-5.500" y="-3.600" width="11" height="7.200" fill="#17181a" />
    <text className="chip" textAnchor="middle" y="2">{code}</text>
  </g>
);

export function SamplerFront({ held }: { held: boolean }) {
  const s = useSampler();
  const step = useStep(s.playing);
  const tone = s.tones[s.slot];
  const [flash, setFlash] = useState(-1);

  useEffect(() => {
    if (!held) return;
    const down = (e: KeyboardEvent) => {
      const k = CODES.indexOf(e.code);
      if (k < 0 || e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
      pressKey(k);
      setFlash(k);
    };
    const up = () => setFlash(-1);
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
    };
  }, [held]);

  const leds: { x: number; y: number; on: boolean }[] = [
    ...MODES.map((m, i) => ({ x: col(i) + 60, y: 234, on: s.mode === m })),
    ...CODES.map((_, k) => ({ x: col(k % 4) + 60, y: row(Math.floor(k / 4)) - 9, on: keyLit(s, k) !== (!s.mode && k === step) })),
    { x: col(4) + 60, y: row(0) - 9, on: s.mode === 'record' },
    { x: col(4) + 60, y: row(1) - 9, on: s.mode === 'effect' },
    { x: col(4) + 60, y: row(2) - 9, on: s.write },
    { x: col(4) + 60, y: row(3) - 9, on: s.filter },
  ];
  return (
    <>
      <Layer z={6} w={w} h={h}>
        <path d={samplerShape} fill="url(#pcb)" />
        <path d={samplerShape} fill="none" stroke="#7f9bf0" strokeOpacity=".5" strokeWidth="1.500" />
        {/* copper under the mask */}
        <g fill="none" stroke="#3a5fd6" strokeWidth="2.500" strokeLinejoin="round">
          {[0, 1, 2, 3, 4].map((i) => <path key={i} d={`M${col(i) + 34} 640V${626 - i * 3}L${col(i) + 74} ${606 - i * 3}V${290 - i * 2}L${190 + i * 7} ${262 - i * 6}V210`} />)}
          {[0, 1, 2, 3].map((r) => <path key={r} d={`M12 ${row(r) + 66}H${388 - r * 4}L${430 - r * 4} ${row(r) + 40}V${230 + r * 5}L${404 - r * 5} 214V176`} />)}
          <path d="M10 60V690M430 230V690M300 200v14l10 10h60" />
        </g>
        <g fill="#d9b45b">
          {[0, 1, 2, 3].flatMap((r) => [0, 1, 2, 3, 4].map((c) => <circle key={`${r}${c}`} cx={col(c) + 74.500} cy={row(r) + 66} r="2.800" />))}
        </g>
        <g fill="#1b3aa0">
          {[0, 1, 2, 3].flatMap((r) => [0, 1, 2, 3, 4].map((c) => <circle key={`${r}${c}`} cx={col(c) + 74.500} cy={row(r) + 66} r="1.200" />))}
        </g>
        {/* parts */}
        <Resistor x={304} y={192} code="472" /><Resistor x={330} y={192} code="103" /><Resistor x={304} y={208} code="221" />
        <Resistor x={418} y={196} code="100" up /><Resistor x={403} y={196} code="684" up />
        <g className="silk">
          <text x="20" y="52">anvil</text>
          <text x="264" y="52" textAnchor="end">16 slots, 16 patterns</text>
          <text x="294" y="183">r4</text><text x="320" y="183">r5</text><text x="319" y="211">r6</text>
          <text x="356" y="183" textAnchor="middle">ls1</text>
          {MODES.map((m, i) => <text key={m} x={col(i)} y="237">{m}</text>)}
          <text x={col(3) + 34} y="237" textAnchor="middle">{s.mode === 'tempo' ? 'coarse' : s.filter ? 'cutoff' : 'pitch'}</text>
          <text x={col(4) + 34} y="237" textAnchor="middle">{s.mode === 'tempo' ? 'fine' : s.filter ? 'resonance' : 'volume'}</text>
          {['loop', 'stutter', 'up', 'down', 'reverse', 'retrig'].map((t, k) => <text key={t} x={col(k % 4)} y={row(Math.floor(k / 4)) - 6}>{t}</text>)}
          <text x={col(4)} y={row(0) - 6}>record</text><text x={col(4)} y={row(1) - 6}>effects</text>
          <text x={col(4)} y={row(2) - 6}>write</text><text x={col(4)} y={row(3) - 6}>filter</text>
          <path d={`M20 634H420`} stroke="#fff" strokeOpacity=".35" />
        </g>
        <Screw x={16} y={706} r={5} turn={35} /><Screw x={424} y={706} r={5} turn={70} /><Screw x={280} y={52} r={5} turn={10} />
      </Layer>

      {/* raised parts: capacitors and the speaker disc */}
      <Layer z={9} w={w} h={h}>
        <circle cx="363" cy="95" r="70" fill="#0005" transform="translate(5 6)" />
        <circle cx="360" cy="92" r="68" fill="url(#brass)" stroke="#7c602b" />
        <circle cx="360" cy="92" r="47" fill="url(#ceramic)" stroke="#a9a28f" />
        <path d="M301 118L330 104" stroke="#c22b22" strokeWidth="3.500" strokeLinecap="round" />
        <path d="M318 140L311 127" stroke="#17181a" strokeWidth="3.500" strokeLinecap="round" />
        <circle cx="330" cy="104" r="5" fill="url(#solder)" /><circle cx="311" cy="127" r="5" fill="url(#solder)" /><circle cx="301" cy="118" r="4" fill="url(#solder)" /><circle cx="318" cy="140" r="4" fill="url(#solder)" />
        <rect x="337" y="195" width="34" height="13" rx="6.500" fill="url(#metal)" stroke="#767b80" /><text className="chip dark" x="354" y="204" textAnchor="middle">12.0</text>
      </Layer>

      {/* screen */}
      <Layer z={9} w={w} h={h}>
        <rect x="14" y="62" width="264" height="158" rx="3" fill="#0004" transform="translate(4 5)" />
        <rect x="12" y="60" width="264" height="158" rx="3" fill="url(#metal)" stroke="#6f7478" />
        {[40, 110, 180, 250].map((x) => <path key={x} d={`M${x} 60v-4h10v4M${x} 218v4h10v-4`} fill="#b3b8bc" stroke="#6f7478" />)}
      </Layer>
      <Layer z={11} w={w} h={h} live>
        <g className="lcd" transform="translate(12 65)">
          <rect className="lcd-glass" x="6" width="252" height="148" />
          <g transform="translate(6 0) scale(.955 1)"><Lcd s={s} step={step} /></g>
        </g>
      </Layer>
      <Layer z={15} w={w} h={h}>
        <g className="gloss"><path d="M18 65H120L62 213H18ZM140 65h14L96 213H82Z" fill="#fff" fillOpacity=".09" /></g>
        <rect x="18.500" y="65.500" width="251" height="147" fill="none" stroke="#fff" strokeOpacity=".35" />
      </Layer>

      {/* lights */}
      <Layer z={8} w={w} h={h}>{leds.map((l, i) => <rect key={i} x={l.x - 1} y={l.y - 3} width="10" height="7" rx="1" fill="#e9e6df" stroke="#0f2470" />)}</Layer>
      <Layer z={9} w={w} h={h} live>{leds.map((l, i) => <rect key={i} className={l.on ? 'led on' : 'led'} x={l.x + 0.500} y={l.y - 1.500} width="7" height="4" rx="1" />)}</Layer>

      <div className="controls" {...inert(!held)}>
        {MODES.map((m, i) => (
          <Key key={m} x={col(i)} y={244} w={68} h={50} tall={11} tone="black" label={m} pressed={s.mode === m} act={() => pressMode(m)}>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              {i === 0 && <path d="M3 12h3l2-6l4 13l3-10l2 3h4" />}
              {i === 1 && <path d="M4 5h4v4H4zM10 5h4v4h-4zM16 5h4v4h-4zM4 14h4v4H4zM16 14h4v4h-4z" />}
              {i === 2 && <path d="M8 4h8l4 16H4zM12 16l5-10" />}
            </svg>
          </Key>
        ))}
        {s.mode === 'tempo' ? (
          <>
            <Knob x={col(3) + 5} y={241} size={58} label="tempo, tens" text={`${s.bpm} bpm`} value={s.bpm} min={60} max={240} step={10} onChange={setBpm} />
            <Knob x={col(4) + 5} y={241} size={58} label="tempo, fine" text={`${s.bpm} bpm`} value={s.bpm} min={60} max={240} onChange={setBpm} />
          </>
        ) : s.filter ? (
          <>
            <Knob x={col(3) + 5} y={241} size={58} label="filter cutoff" text={`${tone.cutoff}%`} value={tone.cutoff} min={0} max={100} onChange={(v) => setTone('cutoff', v)} />
            <Knob x={col(4) + 5} y={241} size={58} label="resonance" text={`${tone.peak}%`} value={tone.peak} min={0} max={100} onChange={(v) => setTone('peak', v)} />
          </>
        ) : (
          <>
            <Knob x={col(3) + 5} y={241} size={58} label="pitch" text={`${tone.pitch} semitones`} value={tone.pitch} min={-12} max={12} onChange={(v) => setTone('pitch', v)} />
            <Knob x={col(4) + 5} y={241} size={58} label="volume" text={`${tone.volume}%`} value={tone.volume} min={0} max={100} onChange={(v) => setTone('volume', v)} />
          </>
        )}
        {CODES.map((code, k) => (
          <div key={code} className={flash === k ? 'flash' : undefined}>
            <Key x={col(k % 4)} y={row(Math.floor(k / 4))} w={68} h={54} label={keyLabel(s, k)} shortcut={code.replace(/Digit|Key/, '')} act={() => pressKey(k)}
              pressed={s.mode || s.write ? keyLit(s, k) : undefined}>
              {k + 1}
            </Key>
          </div>
        ))}
        <Key x={col(4)} y={row(0)} w={68} h={54} tone="black" label="record" pressed={s.mode === 'record'} act={() => pressMode('record')}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="6" className="fill-live" /></svg>
        </Key>
        <Key x={col(4)} y={row(1)} w={68} h={54} tone="black" label="effects" pressed={s.mode === 'effect'} act={() => pressMode('effect')}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 8q4.500-6 9 0t9 0M3 16q4.500-6 9 0t9 0" /></svg>
        </Key>
        <Key x={col(4)} y={row(2)} w={68} h={54} tone="black" label="write" pressed={s.write} act={toggleWrite}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 19l1-5L16 4l4 4L10 18zM13 7l4 4" /></svg>
        </Key>
        <Key x={col(4)} y={row(3)} w={68} h={54} tone="black" label="knobs control the filter" pressed={s.filter} act={toggleFilter}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 8h8q3 0 4 5l2 6" /></svg>
        </Key>
        <Key x={20} y={644} w={400} h={54} tall={20} tone="orange" label={s.playing ? 'stop' : 'play'} act={togglePlay}>
          <svg viewBox="0 0 48 24" aria-hidden="true"><path className="fill-ink" d="M8 4l15 8l-15 8zM30 5h13v14H30z" /></svg>
        </Key>
      </div>
      <p className="sr-only" role="status">
        {s.recording ? 'recording' : s.armed !== null ? `slot ${s.armed + 1} is armed. Use something else on the desk.` : ''}
      </p>
    </>
  );
}

export function SamplerBack() {
  return (
    <Layer z={6} w={w} h={h}>
      <path d={samplerShape} transform={`translate(${w} 0) scale(-1 1)`} fill="url(#pcb)" stroke="#7f9bf0" strokeOpacity=".5" />
      <g fill="none" stroke="#3a5fd6" strokeWidth="2.500">
        {[0, 1, 2, 3].map((r) => <path key={r} d={`M40 ${row(r) + 4 + r * 4}H${404 - r * 6}L${418 - r * 6} ${row(r) - 10}V250`} />)}
        <path d="M80 160V230L60 250V640M110 160V236L94 252V300" />
      </g>
      {/* solder joints, where the keys come through */}
      {[0, 1, 2, 3].flatMap((r) => [0, 1, 2, 3, 4].flatMap((c) => [[10, 8], [58, 8], [10, 44], [58, 44]].map(([dx, dy]) => (
        <g key={`${r}${c}${dx}${dy}`} transform={`translate(${w - col(c) - dx} ${row(r) + dy})`}>
          <circle r="5" fill="#d9b45b" /><circle r="3.600" fill="url(#solder)" />
        </g>
      ))))}
      {/* battery holder */}
      <rect x="24" y="636" width="392" height="62" rx="4" fill="#0004" transform="translate(4 5)" />
      <rect x="24" y="634" width="392" height="62" rx="4" fill="#1d1e20" stroke="#3a3c3f" />
      <rect x="44" y="642" width="352" height="46" rx="23" fill="url(#cell)" />
      <rect x="44" y="642" width="12" height="46" fill="url(#cell)" /><rect x="392" y="655" width="9" height="20" rx="2" fill="url(#cell)" />
      <rect x="110" y="642" width="286" height="46" fill="#17181a" fillOpacity=".82" />
      <text className="print pale" x="130" y="670">1.5 v</text><path d="M368 665h14M375 658v14" stroke="#eef0f1" strokeWidth="2" />
      <path d="M28 646l14 6v26l-14 6M412 646l-10 6v26l10 6" fill="none" stroke="#b9bec2" strokeWidth="3" />
      {/* chip */}
      <g transform="translate(326 86)">
        {[0, 1, 2, 3, 4, 5, 6].map((i) => <path key={i} d={`M-7 ${10 + i * 14}h110`} stroke="#c9ccd0" strokeWidth="5" />)}
        <rect width="96" height="104" rx="2" fill="#1a1b1d" stroke="#38393c" /><circle cx="12" cy="12" r="4" fill="#0c0d0e" />
        <text className="chip" x="48" y="50" textAnchor="middle" style={{ fontSize: 11 }}>smith-16</text>
      </g>
      <g className="silk big">
        <text x="180" y="86">anvil</text>
        <text x="180" y="104" style={{ fontSize: 12 }}>sixteen-slot sampler</text>
      </g>
      <circle cx="80" cy="92" r="58" fill="none" stroke="#fff" strokeOpacity=".7" strokeDasharray="3 4" />
      <circle cx="80" cy="92" r="6" fill="#d9b45b" /><circle cx="104" cy="112" r="6" fill="#d9b45b" />
      {/* printed label */}
      <rect x="62" y="396" width="316" height="118" fill="#0004" transform="translate(2 3)" />
      <rect x="62" y="394" width="316" height="118" fill="#eef0f1" />
      <g className="print">
        <text x="82" y="432">I have one of these at home.</text>
        <text x="82" y="458">This one can only record</text>
        <text x="82" y="484">what is on the desk.</text>
      </g>
      <Screw x={16} y={706} r={5} turn={50} /><Screw x={424} y={706} r={5} turn={15} />
    </Layer>
  );
}
