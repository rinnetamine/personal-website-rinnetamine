import { FIRST_DRUM, Note, PRESETS, stepHas } from './pattern';
import { Digits } from './parts';
import { State } from './engine';

const two = (n: number) => String(n).padStart(2, '0');
const Seg = ({ on, d }: { on: boolean; d: string }) => <path className={on ? 'seg on' : 'seg'} d={d} />;
const Word = ({ on, x, y, children }: { on: boolean; x: number; y: number; children: string }) => (
  <text className={on ? 'seg on' : 'seg'} x={x} y={y}>{children}</text>
);

// Hats and shakers are too light to swing a hammer.
const heavy = (n: Note) => n.slot >= FIRST_DRUM && !(n.slot < 10 && [6, 7, 8, 12].includes(n.key));

/** A smith at an anvil. Every shape is fixed; the step only decides which ones are on. */
function Smith({ step, notes, next }: { step: number; notes: Note[]; next: Note[] }) {
  const playing = step >= 0;
  const hit = playing && notes.some(heavy);
  const lift = playing && !hit && next.some(heavy);
  const heat = playing ? step % 4 : -1;
  return (
    <g>
      {/* forge */}
      <Seg on d="M0 66h9v5H0zM11 66h15v5H11zM0 73h16v5H0zM18 73h8v5h-8zM0 80h7v5H0zM9 80h17v5H9zM0 87h14v5H0zM16 87h10v5H16z" />
      <Seg on={heat >= 0} d="M4 64q-3-6 2-11q0 5 3 6q2-3 1-6q6 5 4 11z" />
      <Seg on={heat === 0 || heat === 1} d="M15 64q3-5-1-12q7 4 9 12z" />
      <Seg on={heat === 0} d="M6 50q-1-8 6-13q-1 6 3 8q3 3 0 6q-3-4-5-4q0 3-4 3z" />
      {[0, 1, 2].map((i) => (
        <Seg key={i} on={playing && Math.floor(step / 4) % 3 === i} d={`M${7 + i * 3} ${30 - i * 10}q-5-3 0-7q4-2 8 0q-5 1-4 4q0 2-4 3z`} />
      ))}
      {/* smith */}
      <Seg on d="M43 20q1-9 9-9q9 0 9 9l-1 3H44z" />
      <Seg on d="M44 25h16l1 5l-3 1v4q-2 5-7 5q-6-1-7-7z" />
      <Seg on d="M40 41l8-2l4 3l5-3l6 3l1 21H39z" />
      <Seg on d="M44 65h17l2 12H42z" />
      <Seg on d="M42 79h8l-1 9h2v4H38v-4h3zM54 79h8l1 9h4v4H54z" />
      <Seg on d="M65 45l4 5l13 4l-1 4l-15-3l-2-4z" />
      {/* hammer arm: up, resting, down */}
      <Seg on={lift} d="M38 42l-7-14l5-13l4 1l-4 12l6 12zM33 13l19-8l1 3l-19 8zM52 0l5-1l5 11l-6 2z" />
      <Seg on={!lift && !hit} d="M66 42l7-9l9-2l1 4l-7 2l-8 10zM82 34l12-17l3 2l-12 17zM90 12l3-4l12 8l-3 4z" />
      <Seg on={hit} d="M66 43l9 3l9-2l1 4l-11 3l-9-3zM85 43h13v3.500H85zM99 38h8v14h-8z" />
      {/* anvil */}
      <Seg on d="M76 60h36q9 0 16 3q-6 6-18 6l-4 7h4v6H84v-6h5l-3-7q-8-2-10-9z" />
      <Seg on d="M86 84h22v8H86z" />
      <Seg on={!playing || step % 2 === 0} d="M88 55h9v3h-9zM109 55h8v3h-8z" />
      {/* sparks */}
      <Seg on={hit} d="M112 50l7-7l1 2l-6 7zM115 54l9-3v2l-9 3zM109 36l4-9l2 1l-4 9z" />
      <Seg on={hit && notes.length > 2} d="M121 41l6-6l1 2l-6 6zM126 49l7-2v2l-7 2zM116 25l3-8l2 1l-3 8zM123 29l4-6l2 1l-4 6z" />
    </g>
  );
}

export function Lcd({ s, step }: { s: State; step: number }) {
  const pattern = s.bank.patterns[s.bank.current];
  const own = { slot: s.slot, key: s.key };
  const r = s.readout;
  const number = r ? String(r.value).padStart(3, ' ') : String(s.bpm).padStart(3, ' ');
  return (
    <g>
      <g className="lcd-words">
        <Word on={s.mode === 'sound'} x={8} y={15}>sound</Word>
        <Word on={s.mode === 'pattern'} x={41} y={15}>pattern</Word>
        <Word on={s.mode === 'tempo'} x={81} y={15}>tempo</Word>
        <Word on={s.mode === 'record'} x={114} y={15}>record</Word>
        <Word on={s.mode === 'effect'} x={150} y={15}>effects</Word>
        <Word on={s.write} x={188} y={15}>write</Word>
        <Word on={s.muted} x={217} y={15}>muted</Word>
      </g>
      <g transform="translate(10 24)"><Smith step={step} notes={pattern[step] ?? []} next={pattern[(step + 1) % 16] ?? []} /></g>
      <Digits x={164} y={26} size={42} text={number} />
      <g className="lcd-words">
        <Word on={!r} x={164} y={79}>bpm</Word>
        <Word on={r?.name === 'pitch'} x={183} y={79}>pitch</Word>
        <Word on={r?.name === 'volume'} x={206} y={79}>vol</Word>
        <Word on={r?.name === 'cutoff'} x={222} y={79}>cut</Word>
        <Word on={r?.name === 'peak'} x={238} y={79}>res</Word>
        {PRESETS.map((p, i) => <Word key={p} on={s.mode === 'tempo' && s.bpm === p} x={164 + i * 22} y={91}>{String(p)}</Word>)}
        <Word on x={164} y={109}>slot</Word>
        <Word on x={211} y={109}>pat</Word>
        <Word on={s.mode === 'record' && s.armed === null} x={164} y={122}>pick a slot</Word>
        <Word on={s.armed !== null && !s.recording} x={208} y={122}>use the desk</Word>
      </g>
      <Digits x={183} y={96} size={15} text={two((s.armed ?? s.slot) + 1)} />
      <Digits x={229} y={96} size={15} text={two(s.bank.current + 1)} />
      {pattern.map((notes, i) => (
        <g key={i} transform={`translate(${9 + i * 15.6} 126)`}>
          <rect className={notes.length ? 'seg on' : 'seg'} width="12" height="3" y="9" />
          <rect className={stepHas(notes, own) ? 'seg on' : 'seg'} x="2" width="8" height="7" />
          <rect className={i === step ? 'seg on' : 'seg'} width="12" height="2.500" y="13.500" />
        </g>
      ))}
    </g>
  );
}
