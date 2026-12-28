import { Bin, Ce, Eac, Hole, Screen, T, UsbC } from '../art';
import { Layer } from '../parts';
import { inset, type Device } from '../solidbody';

const W = 401, H = 160, D = 102;
const ORANGE = '#f97316';
const BODY = 'M4 80Q-1 88 4 96L40 148Q48 160 60 160H380Q396 160 398 146L401 74Q401 64 396 57L352 8Q344 0 332 0H70Q58 0 51 9Z';
const TOP = 'M95 2H332Q342 2 349 9L385 52Q391 60 391 68L388 106Q386 118 374 118H66Q56 118 51 110L41 94Q37 86 42 78L84 9Q88 2 95 2Z';

/** Letters of the printed name, one stroke each, thin at the top and stepped like pixels on the slant. */
const NAME = 'M8 4H34M8 4L0 28M5 14H26 M46 4L39 25H62 M76 4L68 25 M88 4L80 25M88 4H112L109 14H85 M124 4L116 25M124 4H148L145 14H121 M184 4H160L152 25H176M156 14H176 M196 4L188 25M196 4H222L219 14H193M206 14L224 27';

/** The sloping faces around the raised plateau, with the name on the lowest one. */
const Slopes = () => (
  <>
      <path d={BODY} fill="#dcd9cf" transform="translate(6 3) scale(.97 .965)" />
      {/* sloping faces around the raised plateau */}
      <path d="M12 88L41 94 51 110 66 118H374L388 106 392 146Q388 156 376 156H62Q50 156 43 146Z" fill="#e3e0d6" /><path d="M12 82L52 14Q58 4 70 4H95L84 9 42 78 41 94Z" fill="#f4f2ea" /><path d="M349 9L391 58 396 70 392 146 388 106 391 68 385 52Z" fill="#cfccc2" /><path d="M66 118H374" stroke="#fff" strokeWidth="1.500" opacity=".9" />
      <g fill="none" stroke={ORANGE} strokeWidth="4.200" strokeLinejoin="miter" transform="translate(141 121) scale(.74 1) skewX(-8)"><path d={NAME} /></g>
  </>
);
const LOW = [4, 88, 51, 9, 70, 0, 332, 0, 352, 8, 396, 57, 401, 74, 398, 146, 380, 160, 60, 160, 40, 148];
const HIGH = [42, 86, 84, 9, 95, 2, 332, 2, 349, 9, 385, 52, 391, 68, 388, 106, 374, 118, 66, 118, 51, 110];
/** Each cut through the slopes carries the same picture, cut off where the slope is at that height. */
const slope = (t: number) => (
  <>
    <clipPath id={`fl-${Math.round(t * 100)}`}><polygon points={LOW.map((v, i) => v + (HIGH[i] - v) * t).join(' ')} /></clipPath>
    <g clipPath={`url(#fl-${Math.round(t * 100)})`}><Slopes /></g>
  </>
);

function Front() {
  return (
    <>
      <path d={TOP} fill="#f3f1ea" stroke="#fff" strokeWidth="1" />
      {/* screen window */}
      <rect x="93" y="13" width="156" height="86" rx="9" fill="#c9c6bb" /><rect x="95" y="15" width="152" height="82" rx="7.500" fill="#2f2b24" />
      <circle cx="260" cy="98" r="3.200" fill="#6a675f" /><circle cx="260" cy="98" r="2.300" fill="#37352f" />
      <circle cx="298" cy="56" r="45.500" fill="#c7c3b7" /><circle cx="360" cy="83" r="16.500" fill="#c7c3b7" />
    </>
  );
}

const FONT: Record<string, string[]> = {
  A: ['.#.', '#.#', '###', '#.#', '#.#'], B: ['##.', '#.#', '##.', '#.#', '##.'], C: ['.##', '#..', '#..', '#..', '.##'], D: ['##.', '#.#', '#.#', '#.#', '##.'], E: ['###', '#..', '##.', '#..', '###'],
  F: ['###', '#..', '##.', '#..', '#..'], G: ['.##', '#..', '#.#', '#.#', '.##'], H: ['#.#', '#.#', '###', '#.#', '#.#'], I: ['#', '#', '#', '#', '#'], K: ['#.#', '#.#', '##.', '#.#', '#.#'],
  L: ['#..', '#..', '#..', '#..', '###'], M: ['#...#', '##.##', '#.#.#', '#...#', '#...#'], N: ['#..#', '##.#', '#.##', '#..#', '#..#'], O: ['.#.', '#.#', '#.#', '#.#', '.#.'], P: ['##.', '#.#', '##.', '#..', '#..'],
  R: ['##.', '#.#', '##.', '#.#', '#.#'], S: ['.##', '#..', '.#.', '..#', '##.'], T: ['###', '.#.', '.#.', '.#.', '.#.'], U: ['#.#', '#.#', '#.#', '#.#', '###'], V: ['#.#', '#.#', '#.#', '#.#', '.#.'], Z: ['###', '..#', '.#.', '#..', '###'],
  1: ['.#', '##', '.#', '.#', '.#'], 2: ['##.', '..#', '.#.', '#..', '###'], 7: ['###', '..#', '.#.', '.#.', '.#.'], 0: ['###', '#.#', '#.#', '#.#', '###'], ' ': ['.', '.', '.', '.', '.'], ':': ['.', '#', '.', '#', '.'],
};
function pixelText(g: CanvasRenderingContext2D, text: string, x: number, y: number) {
  for (const c of text) {
    const rows = FONT[c] ?? FONT[' '];
    rows.forEach((row, j) => [...row].forEach((p, i) => { if (p === '#') g.fillRect(x + i, y + j, 1, 1); }));
    x += rows[0].length + 1;
  }
}

/** My own dolphin, 34 by 20 pixels, resting on the water. */
const DOLPHIN = [
  '..............####................', '............##....#...............', '..........###......#..............', '.......###...........###..........',
  '.....##.................##........', '....#.....................##......', '...#...##...................#.....', '..#....##....................#....',
  '.#............................#...', '#...#..........................#..', '.####.....#####.................#.', '.....#...#.....#............#...#.',
  '......###.......#..........#.#...#', '................#.........#...#..#', '...............#.........#.....##.', '..............#.........#.........',
  '..............#........#..........', '...............#......#...........', '................######............',
];

function draw(g: CanvasRenderingContext2D, t: number) {
  g.fillStyle = '#ff9a2e';
  g.fillRect(0, 0, 128, 64);
  g.fillStyle = '#1d1108';
  // status bar
  g.fillRect(0, 9, 128, 1);
  pixelText(g, 'LVL 1', 3, 2);
  g.strokeStyle = '#1d1108';
  g.strokeRect(107.5, 1.5, 15, 6);
  g.fillRect(123, 3, 2, 3);
  g.fillRect(109, 3, 9, 3);
  g.fillRect(99, 2, 5, 5); g.clearRect(101, 3, 1, 1);
  // dolphin, bobbing with the swell
  const bob = Math.round(Math.sin(t * 1.6) * 1.5);
  const blink = t % 4 > 3.8;
  DOLPHIN.forEach((row, j) => [...row].forEach((p, i) => { if (p === '#' && !(blink && j === 6 && i < 9 && i > 6)) g.fillRect(28 + i, 22 + j + bob, 1, 1); }));
  // sea
  for (let x = 0; x < 128; x++) {
    const y = 47 + Math.round(Math.sin(x / 7 + t * 1.8) * 1.6);
    g.fillRect(x, y, 1, 1);
    if ((x + Math.floor(t * 6)) % 9 < 4) g.fillRect(x, y + 5, 1, 1);
    if ((x + Math.floor(t * 4)) % 14 < 5) g.fillRect(x, y + 10, 1, 1);
  }
  // moon and a far island
  g.beginPath(); g.arc(104, 23, 6, 0, 7); g.fill(); g.fillStyle = '#ff9a2e'; g.beginPath(); g.arc(101, 21, 5, 0, 7); g.fill();
  g.fillStyle = '#1d1108';
  g.fillRect(84, 43, 18, 1); g.fillRect(87, 42, 12, 1); g.fillRect(92, 34, 1, 8); g.fillRect(89, 34, 7, 1); g.fillRect(88, 35, 2, 1); g.fillRect(95, 35, 2, 1);
}

const Pad = () => (
  <>
    {[3, 7].map((z) => <Layer key={z} z={D + z} x={252} y={10} w={126} h={92}><circle cx="298" cy="56" r="43" fill="#c25b08" /><circle cx="360" cy="83" r="14" fill="#c25b08" /></Layer>)}
    <Layer z={D + 10} x={252} y={10} w={126} h={92}>
      <defs><radialGradient id="fl-pad" cx=".4" cy=".35" r=".75"><stop offset="0" stopColor="#ff9a3d" /><stop offset=".75" stopColor={ORANGE} /><stop offset="1" stopColor="#dd6a0c" /></radialGradient></defs>
      <circle cx="298" cy="56" r="43" fill="url(#fl-pad)" /><circle cx="360" cy="83" r="14" fill="url(#fl-pad)" />
      <g fill="none" stroke="#d96a10" strokeWidth="1.800" strokeLinejoin="round"><path d="M298 21l6 9h-12ZM298 91l6-9h-12ZM263 56l9-6v12ZM333 56l-9-6v12ZM354 79h9a4 4 0 0 1 0 9h-6M357 76l-4 3 4 3" /></g>
      <circle cx="298" cy="56" r="15.500" fill="#c9600d" />
    </Layer>
    <Layer z={D + 14} x={280} y={38} w={36} h={36}><circle cx="298" cy="56" r="13.500" fill="url(#fl-pad)" /></Layer>
  </>
);

function Back() {
  const ink = '#8b867a';
  return (
    <g transform="translate(401 0) scale(-1 1)" clipPath="url(#fl-back)">
      <clipPath id="fl-back"><path d={BODY} transform="translate(9 8) scale(.955 .9)" /></clipPath>
      <path d={BODY} fill="#d9d5ca" transform="translate(6 3) scale(.97 .965)" /><path d={TOP} fill="#eae7de" stroke="#f8f7f2" transform="translate(0 20)" />
      <path d="M12 82L52 14Q58 4 70 4H332Q344 4 352 12L385 52V72Q378 24 332 22H95Q86 22 82 30L41 100Z" fill="#f2f0e8" />
      <g transform="translate(401 0) scale(-1 1)">
        <Ce x={116} y={31} k={1.05} c={ink} /><T x={157} y={41} s={11.500} fill={ink}>UK</T><T x={157} y={51} s={11.500} fill={ink}>CA</T><Eac x={190} y={32} k={1.100} c={ink} /><Bin x={222} y={32} k={1.150} c={ink} />
        <T x={105} y={66} s={6.400} f="mono" fill={ink}>MODEL FZ.1  INPUT 5V 1A  ASSEMBLED IN CHINA</T><T x={120} y={76} s={6.400} f="mono" fill={ink}>FLIPPER ZERO BY FLIPPER DEVICES INC</T>
      </g>
      {/* finger dish and the three iButton contacts on the nose */}
      <circle cx="70" cy="90" r="29" fill="#cfcbbf" /><path d="M44 78a29 29 0 0 1 48-8" fill="none" stroke="#a9a497" strokeWidth="2" /><path d="M46 106a29 29 0 0 0 46 2" fill="none" stroke="#fff" strokeWidth="1.500" />
      <path d="M12 74Q30 60 46 66Q54 72 54 90T46 114Q30 118 14 98Z" fill="#dedad0" stroke="#bdb8ab" /><path d="M10 82Q22 70 34 74Q38 80 38 90T34 104Q22 106 10 94Z" fill="#efece4" stroke="#fff" />
      {[[56, 90], [32, 89], [13, 88]].map(([x, y]) => <g key={x}><path d={`M${x + 5} ${y}l-5 4-5-4 5-4Z`} fill="#a59f90" /><circle cx={x} cy={y} r="2.400" fill="url(#steel)" /></g>)}
      <g transform="translate(401 0) scale(-1 1)"><T x={312} y={92} s={6} f="mono" fill={ink}>GPIO 17</T></g>
      <Hole x={64} y={24} r={5.500} /><Hole x={51} y={138} r={5.500} /><Hole x={360} y={64} r={6.500} /><Hole x={359} y={141} r={6.500} />
    </g>
  );
}

const PINS_A = ['5V', 'A7', 'A6', 'A4', 'B3', 'B2', 'C3', 'GND'];
const PINS_B = ['3V3', 'SWC', 'GND', 'SIO', 'TX', 'RX', 'C1', 'C0', '1W', 'GND'];
const seam = <><path d="M74 44H376" stroke="#b5b0a3" strokeWidth="1" /><path d="M74 45H376" stroke="#fff" strokeOpacity=".6" strokeWidth=".8" /></>;

/** Top edge. The labels are printed for someone who looks from behind, so here they stand on their heads. */
function Pins() {
  const strip = (labels: string[], x: number, first: number) => (
    <g>
      <rect x={x - 5} y="41" width={labels.length * 11.300 + 4} height="16" rx="2" fill="#d4d0c4" stroke="#f8f7f2" strokeWidth=".8" />
      {labels.map((label, i) => (
        <g key={i} transform={`translate(${x + 2 + i * 11.300} 49)`}>
          <rect x="-3" y="-3" width="6" height="6" rx="1.500" fill="#141414" />
          <T x={2.200} y={20} s={7} f="mono" r={-90} fill="#827d70">{first + i}</T><T x={2.200} y={-9.500} s={7} f="mono" r={-90} fill="#827d70">{label}</T>
        </g>
      ))}
    </g>
  );
  return <g><rect x="74" y="24" width="254" height="78" fill="#e9e6dc" /><path d="M74 30H328" stroke="#b5b0a3" />{strip(PINS_A, 92, 1)}{strip(PINS_B, 210, 9)}</g>;
}

const cuts = [
  [0, 9, '#bdb8ab'], [8, 6, '#c6c1b4'], [16, 3.500, '#cfcbbf'], [24, 1, '#d8d4c9'], [33, 0, '#dfdcd1'], [43, 0, '#dfdcd1'], [45, 0.8, '#aaa598'], [47, 0, '#e2dfd5'],
  [56, 0, '#e4e1d7'], [65, 0, '#e4e1d7'], [74, 0, '#e6e3d9'],
].map(([z, by, fill]) => ({ z: z as number, art: inset(BODY, W, H, by as number, fill as string) }));
cuts.push(...[0, 0.17, 0.34, 0.5, 0.67, 0.84].map((t) => ({ z: 80 + 21 * t, art: slope(t) })));

export const flipper: Device = {
  id: 'flipper', name: 'Flipper Zero', w: W, h: H, d: D, outline: BODY, cuts,
  front: <Front />,
  raised: <><Screen device="flipper" x={106} y={24} z={D + 0.800} w={130} h={65} pw={128} ph={64} draw={draw} fps={10} /><Pad /></>,
  back: <Back />,
  edges: {
    top: <Pins />,
    bottom: (
      <g>
        <rect x="64" y="14" width="316" height="58" fill="#e9e6dc" />{<g transform="translate(0 14)">{seam}</g>}
        <path d="M264 24h8l2 2v3l1 2v8h-11Z" fill="none" stroke="#a29d90" /><path d="M266.500 25v3M269 25v3M271.500 26v2" stroke="#a29d90" />
        <rect x="281" y="25" width="54" height="13" rx="5" fill="#d0ccc0" /><rect x="284" y="28" width="48" height="7" rx="1" fill="#18191a" /><path d="M285 29.500h46" stroke="#4a4c4e" />
        <rect x="374" y="42" width="13" height="12" rx="4" fill="#c9c5b8" /><rect x="376" y="44" width="10" height="9" rx="3" fill="#b8391c" />
      </g>
    ),
    left: (
      <g transform="translate(102 0) scale(-1 1)">
        <rect x="32" y="66" width="38" height="46" rx="8" fill="#c8c4b7" /><rect x="33" y="67" width="36" height="44" rx="7" fill="#0b0a0c" /><path d="M36 73Q51 68 66 73" stroke="#fff" strokeOpacity=".2" fill="none" />
      </g>
    ),
    right: (
      <g>
        <rect x="14" y="66" width="74" height="74" fill="#dedace" opacity=".9" /><path d="M58 66V140" stroke="#b5b0a3" />
        <g transform="translate(40 98) rotate(90)"><UsbC x={0} y={0} w={37} h={13} /></g>
        <rect x="47" y="136" width="12" height="13" rx="4" fill="#b8391c" stroke="#c9c5b8" strokeWidth="2" />
      </g>
    ),
  },
  rolls: { top: 180, left: -90, right: 90 },
  views: { front: 'front', back: 'back', top: 'pins', bottom: 'card slot', left: 'nose', right: 'tail' },
};
