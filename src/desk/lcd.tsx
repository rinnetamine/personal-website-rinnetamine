import { useDesk } from './parts';
import { PAGES } from './store';

const SEG: Record<string, string> = {
  a: 'M2 0H12L10 2.500H4Z', b: 'M13 1V11.500L11.500 12.500 10.500 11.500V4Z', c: 'M13 24V13.500L11.500 12.500 10.500 13.500V21Z', d: 'M2 25H12L10 22.500H4Z',
  e: 'M1 24V13.500L2.500 12.500 3.500 13.500V21Z', f: 'M1 1V11.500L2.500 12.500 3.500 11.500V4Z', g: 'M3 12.500L4.500 11.300H9.500L11 12.500 9.500 13.700H4.500Z',
};
const GLYPHS: Record<string, string> = {
  0: 'abcdef', 1: 'bc', 2: 'abged', 3: 'abgcd', 4: 'fgbc', 5: 'afgcd', 6: 'afgedc', 7: 'abc', 8: 'abcdefg', 9: 'abcdfg', '-': 'g', ' ': '',
  a: 'abcefg', b: 'cdefg', c: 'deg', d: 'bcdeg', e: 'adefg', f: 'aefg', i: 'c', l: 'def', m: 'aceg', n: 'ceg', o: 'cdeg', p: 'abefg', r: 'eg', t: 'defg',
};
const on = (lit: boolean) => `seg ${lit ? 'on' : ''}`;

function Boxers() {
  const { step, hits } = useDesk((s) => s.beat);
  const stopped = step < 0;
  const kick = hits.includes(8), snare = hits.includes(9) || hits.includes(10), hat = hits.some((h) => h >= 11), tune = hits.some((h) => h < 8);
  const punch = kick || snare;
  return (
    <g fill="none" strokeWidth="1.500" strokeLinecap="round" strokeLinejoin="round">
      {/* corner man, always there: bandaged head, gloves in his lap */}
      <g className={on(stopped)}>
        <path d="M13 42a9 9 0 1 1 14 6l1 4h-9l-1-3C15 48 13 45 13 42ZM15 37l10 8M25 36l-9 9M14 41h13M19 26v-3M23 27l2-3" /><path d="M14 55c-4 3-5 9-4 15h20c1-6-1-12-6-16M12 60c4-3 9 0 8 4s-7 5-9 1M28 60c-4-3-9 0-8 4s7 5 9 1M11 70v6h7v-4M22 72v4h8v-6" />
      </g>
      {/* red corner: guard, then jab */}
      <g className={on(!stopped)}><path d="M50 24a7.500 7.500 0 1 1 .100 0ZM44 15h13M44 27c-5 4-6 13-5 21h15c1-8 0-16-4-21M40 48l-4 14 2 12h7M53 48l4 12-1 14h7M39 51h15" /></g>
      <g className={on(!stopped && !kick)}><path d="M52 31l9 5 2-8M61 29a4.500 4.500 0 1 1 5 0 4.500 4.500 0 0 1-5 0ZM43 33l9 8" /></g>
      <g className={on(kick)}><path d="M52 31l22-6M75 28a5 5 0 1 1 6-6 5 5 0 0 1-6 6Z" /></g>
      {/* blue corner: guard, hook, and his head going back */}
      <g className={on(!stopped)}><path d="M103 28c5 4 7 12 6 20H94c-1-8 1-15 4-20M95 48l-5 12 2 14h-7M108 48l5 13-2 13h7M94 51h15" /></g>
      <g className={on(!stopped && !kick)}><path d="M99 25a7.500 7.500 0 1 1 .100 0ZM93 13h12" /></g>
      <g className={on(kick)}><path d="M110 24a7.500 7.500 0 1 1 .100 0ZM103 15l11-3M99 9l-3-4M96 14l-5-1M104 6l0-5" /></g>
      <g className={on(!stopped && !snare)}><path d="M97 32l-8 5-3-8M83 29a4.500 4.500 0 1 1 5 0 4.500 4.500 0 0 1-5 0Z" /></g>
      <g className={on(snare)}><path d="M97 32l-16-1-9-10M72 20a5 5 0 1 1-1-8 5 5 0 0 1 1 8Z" /></g>
      <path className={on(punch)} d="M78 10l3 5M84 7l1 6M91 10l-3 5M73 40l4-3M94 40l-4-3" />
      {/* ring: ropes shake with the hats, the bell rings with the tune */}
      <path className={on(!stopped && !hat)} d="M34 46H36M59 46H89M114 46H126M34 56H35M60 56H88M116 56H126" /><path className={on(hat)} d="M59 47q7-5 15 0t15 0M114 47q6-4 12 0M60 57q7-5 14 0t14 0M116 57q5-4 10 0" />
      <path className={on(!stopped)} d="M6 77H128M126 38V77M123 38h6" />
      <path className={on(tune)} d="M118 14a7 7 0 0 1 14 0v5h-14ZM116 19h18M125 22v2M113 10l-3-2M137 10l3-2" />
    </g>
  );
}

function clock() {
  const now = new Date();
  return { time: `${now.getHours() % 12 || 12}${String(now.getMinutes()).padStart(2, '0')}`.padStart(4), am: now.getHours() < 12 };
}

export function LcdArt() {
  const s = useDesk((state) => state);
  const { time, am } = clock();
  const idle = !s.playing && !s.hold && !s.readout && !s.write;
  const main = s.readout ?? (s.armed !== null ? `r ${s.armed + 1}` : s.hold === 'sound' ? String(s.slot + 1) : s.hold === 'pattern' ? String(s.pattern + 1) : s.hold === 'fx' ? (s.fx === null ? 'f -' : `f ${s.fx + 1}`) : idle ? time : String(s.bpm));
  const row = s.patterns[s.pattern][s.slot];
  const words: [string, number, number, boolean][] = [
    ['am', 188, 14, idle && am], ['pm', 188, 24, idle && !am],
    ['snd', 144, 44, s.hold === 'sound'], ['pat', 163, 44, s.hold === 'pattern'], ['fx', 182, 44, s.hold === 'fx' || s.fx !== null],
    ['rec', 144, 54, s.armed !== null || s.recording], ['lck', 163, 54, s.tabBroken], ['wr', 182, 54, s.write],
    [PAGES[0], 144, 64, s.page === 0], ['filt', 163, 64, s.page === 1], [PAGES[2], 182, 64, s.page === 2],
  ];
  return (
    <g>
      <Boxers />
      {[...main.padStart(4).slice(-4)].map((char, i) => (
        <g key={i} transform={`translate(${130 + i * 14.500} 4) skewX(-5) scale(.92)`}>{Object.entries(SEG).map(([name, d]) => <path key={name} d={d} className={on(GLYPHS[char]?.includes(name) ?? false)} />)}</g>
      ))}
      <path className={on(idle)} d="M157.500 11h2v2h-2ZM156.500 19h2v2h-2Z" />
      {words.map(([word, x, y, lit]) => <text key={word} x={x} y={y} className={`t-inter ${on(lit)}`} fontSize="7.500">{word}</text>)}
      {row.map((cell, i) => (
        <g key={i} transform={`translate(${142 + (i % 8) * 7.200} ${68 + (i >> 3) * 7})`}>
          <path className={on(cell !== null)} d="M0 0h5.500v4H0Z" /><path className={on(s.beat.step === i)} d="M0 5h5.500v1.200H0Z" />
        </g>
      ))}
    </g>
  );
}
