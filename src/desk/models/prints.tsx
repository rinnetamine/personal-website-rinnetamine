/** Artwork for everything printed on the models. `node src/desk/models/prints.mjs` turns it into pictures. Units: 4 per millimetre. */
import type { ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import '../desk.css';
import { Bin, Ce, Eac, Sony, T } from '../art';

interface Sheet { name: string; box: [x: number, y: number, w: number, h: number]; scale: number; art: ReactNode }

// ---- PO-33 board: colour, then roughness and metal, then height, from one drawing ----

type Ink = 'mask' | 'trace' | 'white' | 'orange' | 'gold' | 'dark';
const COLOUR: Record<Ink, string> = { mask: '#1b1b1d', trace: '#222224', white: '#e9e8e2', orange: '#ee7422', gold: '#a07250', dark: '#141518' };
const SURFACE: Record<Ink, string> = { mask: '#ff8c00', trace: '#ff8200', white: '#ffbe00', orange: '#ffb400', gold: '#ff6cf0', dark: '#ff8c00' };
const HEIGHT: Record<Ink, string> = { mask: '#707070', trace: '#757575', white: '#b8b8b8', orange: '#b8b8b8', gold: '#5c5c5c', dark: '#606060' };
type Inks = typeof COLOUR;

const COLS = [37, 81, 124, 167, 210], ROWS = [259, 307, 356, 404, 453];

/** Copper under the black mask: buses that bend at 45 degrees, and the pads they end in. */
function traces(seed: number, back: boolean) {
  let s = seed;
  const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const lines: string[] = [], pads: [number, number][] = [];
  if (!back) for (let i = 0; i < 20; i++) {
    const x = 51 + i * 8.2, to = 74 + i * 4.6, lift = Math.abs(to - x) / 1.6;
    lines.push(`M${x} 121V${116 - (9.5 - Math.abs(i - 9.5)) * 0.4}L${to} ${Math.max(82, 112 - lift)}V80`);
  }
  for (let bus = 0; bus < 26; bus++) {
    const n = 2 + Math.floor(rnd() * 5), y = 240 + rnd() * 240, x = 10 + rnd() * 90, run = 30 + rnd() * 90, dip = (rnd() - 0.5) * 60;
    for (let k = 0; k < n; k++) {
      const o = k * 2.6, d = Math.abs(dip);
      lines.push(`M${x} ${y + o}h${run - o * Math.sign(dip) * 0.4}l${d} ${dip}h${10 + rnd() * 50}`);
      if (rnd() > 0.6) pads.push([x, y + o]);
    }
  }
  for (let i = 0; i < 40; i++) pads.push([12 + rnd() * 215, 236 + rnd() * 246]);
  return { lines: lines.join(''), pads };
}
const Copper = ({ c, back = false }: { c: Inks; back?: boolean }) => {
  const { lines, pads } = traces(back ? 77 : 31, back);
  return <><path d={lines} fill="none" stroke={c.trace} strokeWidth="1.1" strokeLinejoin="round" />{pads.map(([x, y], i) => <g key={i}><circle cx={x} cy={y} r="1.9" fill={c.trace} /><circle cx={x} cy={y} r=".7" fill={c.dark} /></g>)}</>;
};

function Front({ c }: { c: Inks }) {
  const label = (x: number, r: number, text: string, s = 11.5) => <T key={text} x={x} y={ROWS[r] + 28} s={s} f="varela" a="middle" fill={c.white}>{text}</T>;
  const disc = (x: number, y: number, fill: string) => <g key={`${x}${y}`}><circle cx={x} cy={y} r="18" fill={fill} /><path d={`M${x - 8} ${y - 13}h20v4h-20ZM${x - 8} ${y + 13}h20v4h-20Z`} fill={c.mask} /></g>;
  /** The real print draws a 1 as a plain bar. */
  const number = (x: number, r: number, n: number) => {
    const wide = (d: string) => (d === '1' ? 3.6 : 7.4), digits = [...String(n)];
    let at = x - digits.reduce((sum, d) => sum + wide(d), 0) / 2;
    return <g key={n}>{digits.map((d, i) => { const middle = at + wide(d) / 2; at += wide(d); return d === '1' ? <rect key={i} x={middle - 0.8} y={ROWS[r] + 19.9} width="1.600" height="8.100" rx=".4" fill={c.white} /> : <T key={i} x={middle} y={ROWS[r] + 28} s={11.5} f="varela" a="middle" fill={c.white}>{d}</T>; })}</g>;
  };
  /** FX and write: arrows on the left, slanted lines on top, dots on the right. */
  const pad = (y: number) => (
    <g key={y} transform={`translate(210 ${y})`} fill="none" stroke={c.white}>
      <clipPath id={`arrows${y}${c.white.slice(1)}`}><path d="M-6.500 -18V18A19 19 0 0 1 -6.500 -18Z" /></clipPath>
      <g clipPath={`url(#arrows${y}${c.white.slice(1)})`}><path d={[-14.6, -10.9, -7.2, -3.5, 0.2, 3.9, 7.6].map((v) => `M-21 ${v + 8}L-12.600 ${v}L-5 ${v + 7}`).join('')} strokeWidth="1.700" /></g>
      <path d={[-6, -2.4, 1.2, 4.8].map((v) => `M${v - 1.2} -13L${v + 2.2} -18.400`).join('')} strokeWidth="1.600" />
      <g fill={c.white} stroke="none">{[[11, -15.4, 0.8], [12.6, -13.2, 1.1], [15.2, -7.6, 1.2], [15.6, -3.6, 1.4], [15.4, 0.4, 1.4]].map(([cx, cy, r]) => <circle key={cy} cx={cx} cy={cy} r={r} />)}</g>
    </g>
  );
  /** A word that reads upwards, from `y0` to `y1`, between two brackets that bend towards the keys. */
  const group = (word: string, y0: number, y1: number, from: number, to: number, gap: number) => (
    <g key={word}>
      <text className="t-varela" transform={`translate(14.600 ${y0}) rotate(-90)`} fontSize="8.800" textLength={y0 - y1} lengthAdjust="spacingAndGlyphs" fill={c.orange} stroke={c.orange} strokeWidth=".35">{word}</text>
      <path d={`M10.900 ${y0 + gap}V${from}H15M10.900 ${y1 - gap}V${to}H15`} stroke={c.orange} strokeWidth="1.400" fill="none" />
    </g>
  );
  return (
    <>
      <rect width="240" height="492" fill={c.mask} /><Copper c={c} />
      <T x={123} y={61} s={13} f="varela" a="middle" fill={c.gold}>pocket operator</T>
      <path d="M22 97v14M32 97l-9.500 8 9.500 6M35.500 110.300v.8M46 97a7 7 0 1 0 .010 0M59.500 97l-3 9.500M55.300 110.300v.8" fill="none" stroke={c.orange} strokeWidth="1.700" />
      <g fill={c.gold}><path d="M108 87l9 5-5 10 14 7-4 8-14-7-3.500 6-9-5 4-7-3-1.500 4-8 3 1.500Z" /><path fillRule="evenodd" d="M137 88h13l7 12-7 12h-13l-7-12Zm6.500 6.500a5.500 5.500 0 1 0 .010 0Z" /></g>
      <g stroke={c.orange} fill="none" strokeWidth="2.200"><path d="M207 98c0 12 18 12 18 0M216 108v7M211 115h10" /></g><path d="M208.500 95v-3a7.500 7.500 0 0 1 15 0v3Z" fill={c.orange} /><path d="M210 88h12M209 91.500h14M213 85v10M216 84.500v10.500M219 85v10" stroke={c.mask} strokeWidth=".8" />
      <T x={11.5} y={157} s={9.5} f="varela" r={-90} fill={c.white}>lock</T>
      <circle cx="146" cy="257" r="4.200" fill={c.gold} />{Array.from({ length: 20 }, (_, i) => <circle key={i} cx={51 + i * 8.2} cy="121.800" r="3.200" fill={c.gold} />)}
      {[0, 1, 2].map((i) => disc(COLS[i], ROWS[0], i ? c.white : c.orange))}
      {[1, 2, 3, 4].flatMap((r) => COLS.map((x, i) => disc(x, ROWS[r], i < 4 || r === 3 ? c.white : r === 1 ? c.orange : c.mask)))}{pad(ROWS[2])}{pad(ROWS[4])}
      <g stroke={c.gold} fill="none" strokeWidth="1"><circle cx="59.500" cy="242" r="4" /><path d="M59.500 239.500v2.500h2M55.500 236.500l1.500 1.500M63.500 236.500l-1.500 1.500" /></g>
      <T x={37} y={286} s={10.500} f="varela" a="middle" fill={c.orange}>sound</T><T x={81} y={286} s={10.500} f="varela" a="middle" fill={c.white}>pattern</T><T x={121} y={286} s={10.500} f="varela" a="middle" fill={c.white}>bpm</T>
      {[1, 2, 3, 4].flatMap((r) => [0, 1, 2, 3].map((i) => number(COLS[i], r, (r - 1) * 4 + i + 1)))}
      <rect x="187" y="325.500" width="45" height="12" rx="6" fill={c.orange} /><T x={209.500} y={335} s={10.500} f="varela" a="middle" fill={c.mask}>record</T>
      {label(210, 2, 'FX', 10.5)}{label(210, 3, 'play', 10.5)}{label(210, 4, 'write', 10.5)}
      {group('MELODIC', 349, 310.8, 355, 304.6, 2.2)}{group('DRUM', 439.4, 413.4, 450.8, 401, 2.2)}
    </>
  );
}

function Back({ c }: { c: Inks }) {
  const Print = ({ x, y, w, title, lines }: { x: number; y: number; w: number; title: string; lines: string[] }) => (
    <g><rect x={x} y={y} width={w} height="13" rx="6.500" fill={c.gold} /><T x={x + w / 2} y={y + 10} s={9} f="varela" a="middle" fill={c.mask}>{title}</T>{lines.map((line, i) => <T key={line} x={x + 1} y={y + 26 + i * 10.500} s={8.500} f="varela" fill={c.gold}>{line}</T>)}</g>
  );
  const pad = (x: number, y: number, r: number) => <circle key={`${x}.${y}`} cx={x} cy={y} r={r} fill={c.gold} />;
  return (
    <>
      <rect width="240" height="492" fill={c.mask} /><Copper c={c} back />
      {Array.from({ length: 7 }, (_, i) => [pad(89 + i * 9, 96, 2), pad(89 + i * 9, 107, 2)])}
      <T x={86} y={88} s={6.500} f="varela" fill={c.gold}>SV1</T><T x={128} y={88} s={6.500} f="varela" fill={c.gold}>SV2</T>
      {Array.from({ length: 20 }, (_, i) => pad(50 + i * 7.1, 229, 3))}{[25, 33, 41, 60, 68, 76].map((x) => pad(x, 271, 3.8))}{[[17, 242], [52, 245], [87, 248]].map(([x, y]) => pad(x, y, 8))}
      {pad(24, 211, 4)}{pad(207, 229, 3)}{pad(105, 252, 5)}{pad(105, 272, 2)}{pad(105, 290, 5)}
      <Print x={24} y={284} w={68} title="BPM & SWING" lines={['hold BPM and turn', 'knob A - swing', 'knob B - fine bpm']} />
      <Print x={122} y={284} w={64} title="SAMPLE" lines={['1 hold record and', 'use microphone /', 'line in', '2 hold 1-16']} />
      <Print x={24} y={344} w={68} title="CLEAR" lines={['1 hold record', '2 press pattern']} />
      <Print x={122} y={352} w={64} title="DUPLICATE" lines={['hold write', '+ pattern 1-16']} />
      <Ce x={24} y={454} k={0.8} c={c.gold} /><Eac x={54} y={454} k={0.8} c={c.gold} /><Bin x={82} y={454} k={0.85} c={c.gold} /><circle cx="106" cy="460" r="6" fill="none" stroke={c.gold} /><path d="M106 454v12M106 460l-4.500 4M106 460l4.500 4" stroke={c.gold} />
      <T x={24} y={479} s={5.800} f="varela" fill={c.gold}>PO-33 teenage engineering, designed in Stockholm, assembled in China</T>
    </>
  );
}

/** Wrapped round both cells: 44.5 mm long, 33 mm round. */
const Cell = ({ surface }: { surface?: boolean }) => (
  <>
    <rect width="178" height="132" fill={surface ? '#ff50c8' : '#c4c8cb'} /><rect width="58" height="132" fill={surface ? '#ff4650' : '#76c60a'} /><rect x="58" width="1.200" height="132" fill={surface ? '#ff5000' : '#2b2e30'} />
    {!surface && [22, 88].map((y) => (
      <g key={y}>
        <path d={`M36 ${y + 11}h12M42 ${y + 5}v12`} stroke="#fff" strokeWidth="3" />
        <T x={70} y={y + 15} s={15} fill="#202325">AAA 1.5V</T>
        <T x={70} y={y + 24} s={4.200} fill="#3a3e41">ALKALINE BATTERY  LR03  DO NOT RECHARGE</T><Bin x={148} y={y + 3} k={1.1} c="#202325" />
      </g>
    ))}
  </>
);

// ---- camcorder ----

const INK = '#ddd6da', PALE = '#e4e6e6';
/** Lettering traced from the photos of the camera, as strokes in tenths. */
const EXMOR = 'M17.500 1H4.500L.8 12.500H14M3 6.500H14.500M17 5L28.500 12.700M31 5L15.500 12.700M32.500 13L35 5.300H47.500L45.300 13M41 5.300L38.900 13M53 5.300H65.500L63.300 12.300H50.800ZM67 13L69.200 5.300H78.500';
const EXMOR_R = 'M80.500 13.600L85 0H107L102.600 13.600H100L103.600 2.400H87.200L83.500 13.600ZM87.500 13.600L89.300 8.200H92.500L98.600 13.600ZM90.200 6L91 3.800H100.800L99 9.200L96.300 6.700L96.800 6Z';
const CamTop = () => (
  <>
    <T x={420} y={299} s={9.200} a="middle" fill={INK} sx={0.96}>5.1ch SURROUND MIC</T>
    <T x={432} y={360} s={16} a="middle" fill={INK}>GPS</T>
    <g fill="none" stroke={INK} strokeWidth="1.100" transform="translate(405 354) rotate(-38)"><path d="M-2.700 -3.400H2.700V3.400H-2.700ZM-4.300 -2.300H-10.500V2.300H-4.300ZM-7.400 -2.300V2.300M4.300 -2.300H10.500V2.300H4.300ZM7.400 -2.300V2.300M-1.600 3.400V5.200H1.600V3.400M-4.300 0H-2.700M2.700 0H4.300" /></g>
    <g transform="translate(357 168) rotate(90) scale(.62)" stroke={INK} fill="none"><path d={EXMOR} strokeWidth="1.900" transform="translate(0 -13.600)" /><path d={EXMOR_R} fill={INK} stroke="none" fillRule="evenodd" transform="translate(0 -13.600)" /></g>
    <g transform="translate(357 288.500) rotate(90)"><g transform="skewX(-14)"><T x={0} y={0} s={9.600} sx={0.92} fill={INK}>Optical</T></g><T x={33.5} y={0} s={9.600} sx={0.98} fill={INK}>SteadyShot</T></g>
    <T x={391} y={504} s={9.500} a="middle" fill={PALE}>W</T><T x={449.500} y={504} s={9.500} a="middle" fill={PALE}>T</T>
    <rect x="402" y="526.500" width="36" height="9.400" rx="4.700" fill={PALE} /><T x={420} y={534} s={7.800} a="middle" fill="#24282a">PHOTO</T><T x={420} y={562.500} s={8} a="middle" fill={PALE}>MODE</T>
  </>
);
const CamLeft = () => (
  <g fill="#aaa2aa">
    <T x={162.500} y={98.500} s={16} sx={1.1} a="middle" fill="#d9d4d8" stroke="#d9d4d8" sw={0.6}>G</T>
    <T x={330} y={68} s={8} fill="#d9d4d8">POWER</T><rect x="372" y="60" width="13" height="9" rx="2" fill="none" stroke="#d9d4d8" /><path d="M376.500 62v5l4.500-2.500Z" fill="#d9d4d8" /><T x={362} y={102} s={8} fill="#d9d4d8">LIGHT</T>
    <T x={320} y={164} s={11}>DOLBY</T><path d="M308 156h9v8h-9Z" /><T x={320} y={174} s={6}>DIGITAL 5.1 CREATOR</T><T x={314} y={200} s={12}>S-master</T>
    <path d="M424 91a5 5 0 1 1 10 0M424 89v5M434 89v5" fill="none" stroke="#a59da5" strokeWidth="1.300" /><T x={467} y={125} s={6.500}>MIC</T><T x={467} y={133} s={5}>PLUG IN POWER</T><T x={474} y={172} s={6.500}>HDMI OUT</T><T x={467} y={210} s={6.500}>USB</T><T x={530} y={81} s={7}>RESET</T>
  </g>
);
const CamRight = () => (
  <>
    <T x={92} y={77} s={11} a="end" fill={INK}>START/</T><T x={92} y={88} s={11} a="end" fill={INK}>STOP</T>
    <T x={120} y={89} s={10.500} fill={INK}>DC IN</T><path d="M122 100l7 5-7 5" stroke="#0d090b" fill="none" strokeWidth="2" /><T x={120} y={128} s={10.500} fill={INK}>A/V R</T>
    <T x={330} y={118} s={17} a="middle" fill="#8a7680">SD</T><T x={330} y={126} s={6} a="middle" fill="#8a7680">SDHC SDXC</T><g fill="none" stroke="#8a7680" strokeWidth="2"><ellipse cx="376" cy="114" rx="22" ry="9" /><path d="M358 118l10-10 8 9 8-9 10 10" /></g>
    <T x={430} y={86} s={20} a="middle" fill={INK}>17x</T><T x={430} y={97} s={7} a="middle" fill={INK}>EXTENDED</T><T x={430} y={106} s={7} a="middle" fill={INK}>ZOOM</T>
  </>
);
const CamBack = () => (
  <>
    <g transform="translate(0 2.500)" opacity=".62"><rect x="396" y="24" width="12" height="11" fill="none" stroke={INK} strokeWidth="1.600" /><path d="M393 24v11M411 24v11" stroke={INK} strokeWidth="2" strokeDasharray="1.800 1.500" /><path fillRule="evenodd" d="M424 26h4l2-3h5l2 3h4v10h-17Zm8.500 1.700a2.800 2.800 0 1 0 .010 0Z" fill={INK} /></g>
    <T x={466} y={50} s={10} fill={INK}>/CHG</T><path d="M463 40l-5 6h4l-3 6 6-7h-4Z" fill={INK} />
    <g fill="#c3c2c4"><T x={382} y={136} s={17} r={90}>ActiFORCE</T><path d="M414.500 104l5.500 10h-11Z" /><rect x="408" y="125" width="13" height="14" rx="4.500" fill="none" stroke="#c3c2c4" strokeWidth="1.700" /><T x={411.300} y={144} s={9.500} r={90}>InfoLITHIUM</T><path fillRule="evenodd" d="M410 206h9q4 0 4 4v8q0 4-4 4h-9q-4 0-4-4v-8q0-4 4-4Zm.500 3.500l3 9h2l3-9h-2l-2 6.500-2-6.500Z" /></g>
  </>
);
const CamBottom = () => (
  <g transform="matrix(0 1 -1 0 206 -139)">
    <rect x="222" y="54" width="92" height="84" rx="1" fill="#48444a" /><g fill="#ddd8dc"><Sony x={228} y={67} s={11} fill="#ddd8dc" /><T x={228} y={77} s={6.500}>MODEL NO. HDR-CX360VE</T><T x={228} y={84} s={4.800}>DIGITAL HD VIDEO CAMERA RECORDER</T><T x={228} y={90} s={4.800}>7.2V PAL  MADE IN CHINA</T><T x={228} y={96} s={4.800}>SONY CORPORATION</T></g><Ce x={228} y={108} k={1.250} c="#ddd8dc" /><Bin x={276} y={104} k={1.350} c="#ddd8dc" bar />
    <path d="M470 82h16M470 78v8M474 132h12v10h-12Z" stroke="#5a505b" strokeWidth="1.600" fill="none" />
  </g>
);
// Heavy strokes on the upper half, thinner ones below, as on the lid.
const HANDY_HEAVY = 'M7.500 .5L5 13M23 .5L20.500 13M41.500 4.200H56.500M61 3.400H81.500M98.500 2.800H111.500M97.500 10.600H111M127.500 3.200H147M95.500 .5L83.500 15.500';
const HANDY_THIN = 'M7 7H22M25.500 13L33 1.500H35L44 13M42 6L40.500 13M56 6L54.500 13M62 5L60.500 13M66 11.700H74L82 4M81 6L88 11.500M99 3L94.500 7.500L98 11M112.500 13L121 1.500H123L130.500 13M130 5L129 13M138 5L137 13M146 5L145 13';
const AVCHD = 'M31.500 99.800L39.500 89.500L45.500 99.800ZM43.500 89.500L50.500 99.800L58.500 89.500M72 90.300H65Q61.500 90.300 60.300 94.700T62.500 99.100H69.500M75.500 89.500L72.800 99.800M87 89.500L84.300 99.800M74.300 94.600H85.500M91 90.300H97.500Q102 90.300 100.800 94.700T94.500 99.100H88.500Z';
const Lid = () => (
  <>
    <Sony x={230} y={30} s={22.500} fill="#e8e4e7" />
    <path fillRule="evenodd" fill="#c4bdba" d="M18.300 58H27.800V68H46.900V58H56.400V82.300H46.900V72.800H27.800V82.300H18.300ZM61.500 58H84Q99 58 99 70.200T84 82.300H61.500ZM71 62.800V77.500H82.500Q89.300 77.500 89.300 70.200T82.500 62.800Z" />
    <path d={AVCHD} fill="none" stroke="#e0dbdd" strokeWidth="2.300" />
    <g transform="translate(193 124) scale(.93)" fill="none" stroke="#e0dbdf"><path d={HANDY_HEAVY} strokeWidth="4.200" /><path d={HANDY_THIN} strokeWidth="2.300" /></g>
    <T x={208} y={160} s={9} a="end" fill="#e2dce0">HDR-CX360</T>
    <g transform="translate(219 160.500) skewX(-13)"><T x={0} y={0} s={22} sx={0.95} fill="#e8e4e7" stroke="#e8e4e7" sw={0.7}>7.1</T></g>
    <g transform="translate(247 152.500) skewX(-13)"><T x={0} y={0} s={11} sx={1.02} fill="#e8e4e7" stroke="#e8e4e7" sw={0.6}>MEGA PIXELS</T></g><T x={246} y={160.500} s={6.400} fill="#d6d0d4">STILL IMAGE RECORDING</T>
  </>
);
const Ring = () => <g fill="#c9c9cc"><T x={14} y={10.500} s={8.400}>NANO-C Series</T><T x={104} y={10.500} s={8.400}>UV</T><T x={136} y={10.500} s={8.400}>HMC</T><T x={176} y={10.500} s={8.400}>37mm</T></g>;

// `scale` counts picture points per unit.
const SHEETS: Sheet[] = [
  { name: 'po33-front', box: [0, 0, 240, 492], scale: 8, art: <Front c={COLOUR} /> },
  { name: 'po33-front-orm', box: [0, 0, 240, 492], scale: 4, art: <Front c={SURFACE} /> },
  { name: 'po33-front-height', box: [0, 0, 240, 492], scale: 6, art: <Front c={HEIGHT} /> },
  { name: 'po33-back', box: [0, 0, 240, 492], scale: 8, art: <Back c={COLOUR} /> },
  { name: 'po33-back-orm', box: [0, 0, 240, 492], scale: 4, art: <Back c={SURFACE} /> },
  { name: 'po33-back-height', box: [0, 0, 240, 492], scale: 6, art: <Back c={HEIGHT} /> },
  { name: 'po33-cell', box: [0, 0, 178, 132], scale: 8, art: <Cell /> },
  { name: 'po33-cell-orm', box: [0, 0, 178, 132], scale: 2, art: <Cell surface /> },
  { name: 'cam-top', box: [334, 139, 192, 432], scale: 6, art: <CamTop /> },
  { name: 'cam-left', box: [139, 24, 432, 240], scale: 6, art: <CamLeft /> },
  { name: 'cam-right', box: [41, 24, 432, 240], scale: 6, art: <CamRight /> },
  { name: 'cam-back', box: [334, 0, 192, 264], scale: 6, art: <CamBack /> },
  { name: 'cam-bottom', box: [0, 0, 192, 432], scale: 6, art: <CamBottom /> },
  { name: 'cam-lid', box: [0, 0, 348, 214], scale: 6, art: <Lid /> },
  { name: 'cam-ring', box: [0, 0, 260, 14.4], scale: 7, art: <Ring /> },
];

createRoot(document.getElementById('root')!).render(
  <div style={{ position: 'absolute', overflow: 'visible' }}>
    {SHEETS.map(({ name, box, scale, art }) => <svg key={name} id={name} viewBox={box.join(' ')} width={box[2] * scale} height={box[3] * scale} style={{ display: 'block' }}>{art}</svg>)}
  </div>,
);
