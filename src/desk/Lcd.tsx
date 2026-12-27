import { FX } from './store';
import { Digit, Layer, useDesk } from './parts';

const seg = (on: boolean) => `seg ${on ? 'on' : ''}`;
const between = (hits: number[], from: number, to: number) => hits.some((slot) => slot >= from && slot <= to);

/** Night shift at a pile driver. The kick drops the hammer, the snare swings the sledge, hats puff the exhaust. */
function Scene() {
  const { step, hits } = useDesk((s) => s.beat);
  const kick = hits.includes(8);
  const snare = between(hits, 9, 10);
  const hat = between(hits, 11, 15);
  const note = between(hits, 0, 7);
  const lift = step < 0 ? 0 : kick ? 3 : 2 - (step % 3);
  const load = step < 0 ? 0 : Math.floor(step / 4) + 1;
  return (
    <g>
      {/* fixed print: ground, tower, pile */}
      <path className="ink" d="M0 86H238V87.500H0Z M4 90h10v1H4Z M30 90h22v1H30Z M74 90h8v1h-8Z M112 90h26v1h-26Z M170 90h12v1h-12Z M206 90h24v1h-24Z" />
      <path className="ink-line" d="M22 86L30 6M58 86L50 6M28 24H52M26.500 42H53.500M24.700 62H55.300M28 24L53.500 42M52 24L26.500 42L55.300 62M53.500 42L24.700 62M27 3H53V7H27Z M36 3a4 4 0 0 1 8 0" />
      {[0, 1, 2, 3].map((i) => (
        <g key={i} className={seg(lift === i)}>
          <path d={`M33 ${14 + i * 14}h14v10l-3 3h-8l-3-3Z`} />
          <path d={`M39.500 7h1v${7 + i * 14}h-1Z`} />
        </g>
      ))}
      <path className="ink" d="M36 70H44V86H36Z" />
      <path className={seg(kick)} d="M31 72L22 68 23.500 66 32 70.500ZM31 77H18V75H31ZM49 72L58 68 56.500 66 48 70.500ZM49 77H62V75H49Z" />

      {/* worker */}
      <path className="ink" d="M92 41a7 7 0 0 1 14 0h2.500v2H89.500v-2Z M93.500 44.500h11v3a5.500 5.500 0 0 1-11 0Z M91 55h16l1.500 15H90Z M90.500 71.500h7.500L96.500 86H89Z M100.500 71.500h8L110.500 86H103Z" />
      <path className={seg(!snare)} d="M91 55L84 45 87 30 90 31 88 44 93 52ZM106 54L93 34 95 32 109 51ZM82 20L101 25.500 98.500 34 79.500 28.500Z" />
      <path className={seg(snare)} d="M106 55L119 64 131 65V68L118 67.500 105 60ZM107 61L122 71 131 70V73L121 74 106 65ZM131 60H139V79H131Z" />
      <path className="ink" d="M129 80.500h13v5.500h-13Z" />
      <path className={seg(snare)} d="M144 74L152 70 153 72 145 76ZM144 80H154V78H145ZM126 74L121 78 122.500 79.500 127.500 76Z" />

      {/* lorry: one crate a beat */}
      <path className="ink" d="M168 73H222V76H168Z M222 50h9l6 11v15H222Z" />
      <path className="paper" d="M225 53h5l4 8h-9Z" />
      {[0, 1, 2, 3].map((i) => <path key={i} className={seg(load > i)} d={`M${169 + i * 13} 60h11.500v12h-11.500Z`} />)}
      {[180, 210, 229].map((x, i) => (
        <g key={x}>
          <circle className="ink-line" cx={x} cy="80" r={i === 2 ? 5 : 5.500} strokeWidth="2" />
          <path className={seg(step >= 0 && step % 2 === 0)} d={`M${x - 4} 79.300h8v1.400h-8Z`} />
          <path className={seg(step >= 0 && step % 2 === 1)} d={`M${x - .7} 76h1.400v8h-1.400Z`} />
        </g>
      ))}
      {[[163, 68, 2.200], [156, 62, 3.200], [148, 53, 4.400]].map(([cx, cy, r], i) => <circle key={i} className={seg(hat && step % 3 >= i)} cx={cx} cy={cy} r={r} />)}

      {/* floodlight and moon */}
      <path className="ink" d="M196 16h2v44h-2Z M187 10l16 0 3 7h-22Z" />
      <path className={seg(note)} d="M184 20l-5 9 2 1 5-9ZM191 20l-2 11h2.200l2-11ZM200 20l2 11h2.200l-2-11ZM207 20l5 9 2-1-5-9Z" />
      <path className="ink" d="M130 8a10 10 0 1 0 9 14.500A8.500 8.500 0 0 1 130 8Z" />
      {[[74, 12], [112, 20], [156, 26], [168, 8], [226, 24]].map(([x, y], i) => <path key={i} className={seg(note && (step + i) % 2 === 0)} d={`M${x} ${y - 3}l1 2 2 1-2 1-1 2-1-2-2-1 2-1Z`} />)}
    </g>
  );
}

const Word = ({ x, y, on, children }: { x: number; y: number; on: boolean; children: string }) => (
  <text x={x} y={y} className={`label ${seg(on)}`}>{children}</text>
);

function Artwork() {
  const s = useDesk((state) => state);
  const auto = s.recording || s.armed !== null ? { unit: 'arm', value: (s.armed ?? 0) + 1 }
    : s.mode === 'sound' ? { unit: 'snd', value: s.slot + 1 }
    : s.mode === 'pattern' ? { unit: 'pat', value: (s.queued ?? s.pattern) + 1 }
    : { unit: 'bpm', value: s.bpm };
  const { unit, value } = s.readout ?? auto;
  const digits = (value < 0 ? `-${Math.abs(value)}` : String(value)).padStart(3);
  const row = s.patterns[s.pattern][s.slot];
  return (
    <g>
      <g transform="translate(6 6)"><Scene /></g>
      {[...digits].map((char, i) => <Digit key={i} char={char} x={266 + i * 38} y={8} />)}
      {['bpm', 'pat', 'snd', 'arm', 'key', 'vol', 'frq', 'res', 'd20'].map((name, i) => (
        <Word key={name} x={262 + (i % 5) * 24} y={i < 5 ? 78 : 91} on={unit === name}>{name}</Word>
      ))}
      <path className="ink" d="M6 101H376v.800H6Z" />
      <Word x={6} y={114} on={s.playing}>play</Word>
      <Word x={36} y={114} on={s.write}>write</Word>
      <Word x={71} y={114} on={s.recording}>rec</Word>
      {FX.map((name, i) => <Word key={name} x={104 + [0, 27, 67, 104, 141, 181][i]} y={114} on={s.fx === i}>{name}</Word>)}
      <Word x={330} y={114} on={!s.filterPage}>tone</Word>
      <Word x={358} y={114} on={s.filterPage}>filt</Word>
      {row.map((cell, i) => (
        <g key={i} transform={`translate(${6 + i * 23.300} 122)`}>
          <path className={seg(cell !== null)} d="M2.500 2.500h15.500v15.500H2.500Z" />
          <path className="ink-line" d="M0 0h20.500v20.500H0Z" />
          <path className={seg(s.beat.step === i)} d="M0 24h20.500v4H0Z" />
          {i % 4 === 0 && <path className="ink" d="M0 30.500h20.500v1H0Z" />}
        </g>
      ))}
    </g>
  );
}

export const Lcd = ({ x, y, z }: { x: number; y: number; z: number }) => (
  <>
    <Layer x={x} y={y} w={390} h={168} z={z} glow className="lcd-paper"><rect x={x} y={y} width="390" height="168" /></Layer>
    <Layer x={x} y={y} w={390} h={168} z={z + 1} glow className="lcd-shade"><g transform={`translate(${x + 5} ${y + 5})`}><Artwork /></g></Layer>
    <Layer x={x} y={y} w={390} h={168} z={z + 4} glow className="lcd"><g transform={`translate(${x + 4} ${y + 4})`}><Artwork /></g></Layer>
    <Layer x={x} y={y} w={390} h={168} z={z + 8} className="glass">
      <path d={`M${x} ${y}h150l-70 168h-80Z`} fill="#fff" opacity=".07" />
      <path d={`M${x + 172} ${y}h26l-70 168h-26Z`} fill="#fff" opacity=".05" />
    </Layer>
  </>
);
