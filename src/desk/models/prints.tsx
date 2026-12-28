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

// ---- the other devices: each sheet is drawn round the middle of its side ----

// Flipper Zero. Letters of the printed name, one stroke each, thin at the top and stepped like pixels on the slant.
const FLIPPER = 'M8 4H34M8 4L0 28M5 14H26 M46 4L39 25H62 M76 4L68 25 M88 4L80 25M88 4H112L109 14H85 M124 4L116 25M124 4H148L145 14H121 M184 4H160L152 25H176M156 14H176 M196 4L188 25M196 4H222L219 14H193M206 14L224 27';
const FL = '#69614f';
const FlName = () => <g fill="none" stroke="#d24e04" strokeWidth="4.900" strokeLinejoin="miter" transform="translate(-60 42) scale(.74 1) skewX(-8)"><path d={FLIPPER} /></g>;
const FlBack = () => (
  <>
    <Ce x={-85} y={-49} k={1.05} c={FL} /><T x={-43} y={-41} s={11.500} fill={FL}>UK</T><T x={-43} y={-31} s={11.500} fill={FL}>CA</T><Eac x={-11} y={-48} k={1.100} c={FL} /><Bin x={21} y={-48} k={1.150} c={FL} />
    <T x={-96} y={-14} s={6.400} f="mono" fill={FL}>MODEL FZ.1  INPUT 5V 1A  ASSEMBLED IN CHINA</T><T x={-81} y={-4} s={6.400} f="mono" fill={FL}>FLIPPER ZERO BY FLIPPER DEVICES INC</T>
  </>
);
const FlDish = () => <T x={117} y={2.200} s={5.600} f="mono" fill={FL}>GPIO 17</T>;
/** Read from behind: pin 18 is on the left. */
const FlPins = () => {
  const strip = (labels: string[], x: number, first: number) => labels.map((label, i) => (
    <g key={i} transform={`translate(${-x - i * 10.16} -51.600)`}><T x={2.200} y={-9} s={7} f="mono" r={-90} fill={FL}>{first + i}</T><T x={2.200} y={9 + label.length * 4.3} s={7} f="mono" r={-90} fill={FL}>{label}</T></g>
  ));
  return <>{strip(['5V', 'A7', 'A6', 'A4', 'B3', 'B2', 'C3', 'GND'], 98 - 200.5, 1)}{strip(['3V3', 'SWC', 'GND', 'SIO', 'TX', 'RX', 'C1', 'C0', '1W', 'GND'], 222 - 200.5, 9)}</>;
};
const FlCard = () => <path d="M64 -68h8l2 2v3l1 2v8h-11ZM66.500 -67v3M69 -67v3M71.500 -66v2" fill="none" stroke={FL} strokeWidth=".9" />;

// Switch Lite
const SW = '#f7d9d5', ETCH = '#a73c42';
const SwFront = () => (
  <g transform="translate(-416 -182)" fill="#a9a49a">
    {([[752, 78, 'X'], [719, 108, 'Y'], [784, 108, 'A'], [752, 140, 'B']] as const).map(([x, y, name]) => <T key={name} x={x} y={y + 6.4} s={18} a="middle">{name}</T>)}
    <path d="M705.500 313l8.500-7.500 8.500 7.500M708.300 311v7.500h11.400v-7.500" fill="none" stroke="#a9a49a" strokeWidth="1.400" />
  </g>
);
const SwBack = () => (
  <g transform="translate(-416 -182)">
    <g fill={SW}><path fillRule="evenodd" d="M393 84h16v103h-16a32 32 0 0 1-32-32v-39a32 32 0 0 1 32-32Zm0 8a24 24 0 0 0-24 24v39a24 24 0 0 0 24 24h8V92ZM420 84h13a32 32 0 0 1 32 32v39a32 32 0 0 1-32 32h-13Zm20 46a10.500 10.500 0 1 0 .010 0Z" /><circle cx="386" cy="116" r="9.500" /></g>
    <T x={406} y={219} s={17.500} a="middle" ls={5.400} fill={SW}>NINTENDO</T><T x={405} y={249} s={36.500} a="middle" ls={0.6} sx={1.020} fill={SW}>SWITCH</T>
    <rect x="215" y="288" width="65" height="17" rx="8.500" fill="none" stroke={SW} strokeWidth="2" /><T x={247.500} y={301} s={12.500} a="middle" fill={SW}>Nintendo</T><path d="M290 283v28" stroke={SW} />
    <T x={298} y={296} s={6.300} fill={SW}>MOD. HDH-001  INPUT / ENTRÉE : 15 V 2.6 A  FCC ID: BKEHDH001</T><T x={298} y={306} s={6.300} fill={SW}>MADE IN CHINA  HDH-S-JXE-C0  Kyoto, 601-8501 Japan</T>
    <Ce x={496} y={290} k={1.250} c={SW} /><Eac x={541} y={290} k={1.250} c={SW} /><Bin x={578} y={290} k={1.150} c={SW} bar />
  </g>
);
/** Read with the screen towards you, so it stands on its head on the model. */
const SwTop = () => (
  <g transform="rotate(180) translate(-416 0)" fill={ETCH}>
    <T x={56} y={-3} s={11} a="middle" fill="#a9a49a">ZL</T><T x={776} y={-3} s={11} a="middle" fill="#a9a49a">ZR</T>
    <T x={216} y={16.5} s={8} a="middle">VOLUME</T><T x={658} y={33} s={9} a="middle">GAME CARD</T>
    <path d="M545 33a6 6 0 1 1 12 0M545 32v5M557 32v5" fill="none" stroke={ETCH} strokeWidth="1.600" />
  </g>
);
const SwFlap = () => <path d="M-312 163v12M-312 163l6 3.500v6" fill="none" stroke={ETCH} strokeWidth="1.500" />;

// Cyber-shot
const ENGRAVED = '#4b5053';
const CyCover = () => <g><Sony x={52.600} y={-36.300} s={18} fill="#5d6265" /><Sony x={52} y={-37} s={18} fill="#c3c6c8" /></g>;
const CyFront = () => (
  <g fill="none" stroke="#2b2e30" strokeWidth="1.600" strokeLinecap="round" strokeLinejoin="round" transform="translate(-136 74) scale(.98)">
    <path d="M17 2H7Q1 2 1 8T7 14H17M21 6V11Q21 14 24 14H30M31 6V15Q31 19 27 19H23M36 0V14H43Q46 14 46 11V9Q46 6 43 6H36M61 10H51M61 10V9Q61 6 58 6H54Q51 6 51 9V11Q51 14 54 14H60M66 14V9Q66 6 69 6H73M77 9H81M95 6H88Q85 6 85 8T88 10H92Q95 10 95 12T92 14H85M100 0V14M100 6H107Q110 6 110 9V14M115 9Q115 6 118 6H122Q125 6 125 9V11Q125 14 122 14H118Q115 14 115 11ZM131 1V11Q131 14 134 14H138M128 6H138" />
  </g>
);
const CyLens = () => <g fill="#1d1f21"><T x={-142} y={-80} s={6.200} ls={0.2}>Carl Zeiss  Vario-Tessar</T><T x={-142} y={-73.500} s={5}>3,5-4,3/6,33-19,0</T></g>;
const CyBack = () => <g transform="translate(-180 -113)"><Sony x={36} y={15} s={10} fill={ENGRAVED} /><T x={196} y={14} s={6.400} fill={ENGRAVED}>Super SteadyShot  DSC-T70</T></g>;
const CyTop = () => (
  <g transform="translate(-180 -74)" fill="#3a3f42"><T x={150} y={25} s={6} a="middle">ON/OFF</T><path d="M186.500 32.400v6l5-3Z" /><T x={289} y={23} s={6.500} a="middle">W</T><T x={313} y={23} s={6.500} a="middle">T</T></g>
);
const CyBottom = () => (
  <g transform="translate(-180 -74)" fill={ENGRAVED}>
    <T x={42} y={38} s={6}>MEMORY STICK DUO</T><T x={42} y={52} s={6}>NP-BD1 / FD1</T><path d="M103 46h26v7h-26zM129 48h3v3h-3" fill="none" stroke={ENGRAVED} /><path d="M150 41h8M155 38l3 3-3 3" stroke={ENGRAVED} fill="none" />
    <Ce x={210} y={46} k={0.8} c={ENGRAVED} /><Bin x={246} y={43} k={0.8} c={ENGRAVED} bar />
  </g>
);

// PSP
const LIGHT = '#c9cccd';
const PspLogo = ({ x, y, k = 1, c = LIGHT, w = 1.600 }: { x: number; y: number; k?: number; c?: string; w?: number }) => (
  <path d="M0 0H30V8H0V14M52 0H36V7H52V13H34M58 0H92V8H58V14" transform={`translate(${x} ${y}) scale(${k})`} fill="none" stroke={c} strokeWidth={w} />
);
const SIGNS: [number, number, string][] = [[608, 80, 'M0-7L7 5.500H-7Z'], [571, 119, 'M-6-6H6V6H-6Z'], [651, 119, 'M0-7A7 7 0 1 0 .010-7Z'], [615, 158, 'M-6-6L6 6M6-6L-6 6']];
const PspFront = () => (
  <g transform="translate(-339 -143)" fill={LIGHT}>
    <Sony x={70} y={42} s={13.500} fill={LIGHT} />
    {SIGNS.map(([x, y, d]) => <path key={x} d={d} transform={`translate(${x} ${y})`} fill="none" stroke="#a9adaf" strokeWidth="1.500" />)}
    <g fill="none" stroke="#a9adaf" strokeWidth="1.400">{[0, 90, 180, 270].map((r) => <path key={r} d="M66.500 83.500l3.500-4.500 3.500 4.500" transform={`rotate(${r} 70 122)`} />)}</g>
    {[[148, 'PS'], [504, 'SELECT'], [550, 'START']].map(([x, text]) => <T key={text} x={x as number} y={258.700} s={7.500} a="middle">{text}</T>)}
    <T x={228} y={258.700} s={7.500} a="middle">VOL</T>
    <g fill="none" stroke={LIGHT} strokeWidth="1.500"><path d="M200 256h8M248 256h8M252 252v8" /><rect x="423.500" y="252.500" width="9" height="7" rx="2" /><path d="M460 260v-8l4 2" /></g><circle cx="458.300" cy="260" r="1.800" />
    <PspLogo x={306} y={249} />
    <T x={642} y={183} s={7.500} a="middle">POWER</T><T x={632} y={225} s={7.500} a="middle">HOLD</T>
  </g>
);
const PspBack = () => (
  <g transform="translate(-339 -143)" fill="#8f9395">
    <T x={508} y={196} s={8}>PlayStation Portable</T><T x={508} y={207} s={6.500}>PSP-3006  DC 5V 1500mA</T><T x={508} y={217} s={6.500}>Sony Computer Entertainment Inc.</T><T x={508} y={227} s={6.500}>MADE IN CHINA</T>
    <Ce x={574} y={220} k={0.8} c="#8f9395" /><Bin x={606} y={219} k={0.8} c="#8f9395" bar />
  </g>
);
const PspDoor = () => <g transform="translate(-339 -143)"><T x={452} y={25} s={11} a="middle" fill={LIGHT}>UMD</T><PspLogo x={270} y={134} k={1.350} w={1.500} c="#b9bdbe" /></g>;
/** A disc of our own: what it says is a song made on this desk. */
const PspDisc = () => (
  <g transform="translate(-7 0)">
    <circle r="114" fill="#efeae0" /><path d="M0 0L-114 40A114 114 0 0 0 20 112.200Z" fill="#e8412c" /><path d="M0 0L114-20A114 114 0 0 1 60 97Z" fill="#26242b" /><path d="M0 0L-60-97A114 114 0 0 1 30-110Z" fill="#8f86b5" />
    <circle r="96" fill="none" stroke="#26242b" strokeWidth="1.500" /><circle r="52" fill="#efeae0" />
    <T x={0} y={-66} s={21} a="middle" fill="#26242b">desk song</T><T x={-34} y={78} s={11} a="middle" fill="#efeae0">disc / 1 track</T>
  </g>
);
/** Along the edges, positions count from the middle and heights go up from the back. */
const PspTop = () => (
  <g fill={ENGRAVED}>
    <T x={247} y={-32} s={14} a="middle" fill="#aeb3b5">L</T><T x={-245} y={-32} s={14} a="middle" fill="#aeb3b5">R</T><T x={137.500} y={-38.500} s={7} a="middle">WLAN</T>
    <path d="M23-31v-11M20-38.500l3-4 3 4M20-34h6" stroke={ENGRAVED} strokeWidth="1.200" fill="none" />
  </g>
);
const PspBottom = () => (
  <g fill={ENGRAVED}><path d="M-235-33a7 7 0 1 1 14 0M-235-34v5M-221-34v5M-214-28l6-16M-202-41h10v8h-10M-196-37h9l-3-3m3 3l-3 3" fill="none" stroke={ENGRAVED} strokeWidth="1.500" /><T x={176} y={-34} s={8}>DC IN 5V</T><path d="M225-37h6m8 0h6M239-37a4 4 0 1 0-4 4" fill="none" stroke={ENGRAVED} strokeWidth="1.200" /></g>
);
const PspLeft = () => <T x={-32} y={-34.500} s={7.500} a="middle" fill={ENGRAVED}>MEMORY STICK Duo</T>;

// Nintendo 3DS
const DS = '#cfccc7', DSDIM = '#8f8a86';
const DsFace = () => (
  <g transform="translate(-268 -415)" fill={DS}>
    {([[466, 339, 'X'], [436, 371, 'Y'], [498, 371, 'A'], [470, 402, 'B']] as const).map(([x, y, name]) => <T key={name} x={x} y={y + 6} s={17} a="middle">{name}</T>)}
    <T x={180} y={536} s={11.500} a="middle">SELECT</T><T x={280} y={536} s={11.500} a="middle">HOME</T><path d="M240 531l6.500-6.500 6.500 6.500v6.500h-4.500v-4h-4v4H240Z" /><T x={363} y={536} s={11.500} a="middle">START</T>
    <T x={456} y={520} s={11}>POWER</T><path d="M437 512a5 5 0 1 0 7 0M440.500 509.500v6" fill="none" stroke={DS} strokeWidth="1.500" />
  </g>
);
const DsLid = () => <g transform="translate(-268 -421.600)" fill={DS}><path d="M514 162h8l-2 30h-4Z" fill="#e4e1da" /><T x={511} y={196} s={10} a="end">OFF</T></g>;
const DsBack = () => {
  const line = (y: number, text: string) => <T x={122} y={y} s={6.300}>{text}</T>;
  return (
    <g transform="translate(-268 -415)" fill={DS}>
      <path d="M267 324h12v11h-3v2h-6v-2h-3Z" fill="none" stroke={DS} strokeWidth="1.200" />
      <T x={205} y={361} s={12.500} sx={1.030}>NINTENDO</T><path d="M274 349h7v5h-7ZM274 358h7v7h-7Z" fill="none" stroke={DS} strokeWidth="1.300" /><T x={283} y={368} s={24} sx={1.060}>3DS</T>
      {line(387, 'Patents issued and pending, see Operations Manual. RATING: 4.6V 4.1W, POWER SUPPLY INPUT:')}{line(396, '4.6V 900mA. USE WAP-002 AC ADAPTER ONLY. Brevets émis et en cours, voir mode d’emploi.')}{line(405, 'PUISSANCE : 4,6V 4,1W, ALIMENTATION : 4,6V 900 mA. UTILISER UNIQUEMENT AVEC WAP-002.')}{line(414, '2010 2011 Nintendo PAT.PEND.   CTR-001(EUR)   MADE IN CHINA   CTR-S-EUR-C1')}
      <g fill="none" stroke={DS} strokeWidth="1.300"><rect x="122" y="421" width="83" height="38" rx="7" /><path d="M159 421v38" /><circle cx="140" cy="440" r="14" /><path d="M140 431l7 13h-14Z" /></g><T x={182} y={454} s={28} a="middle">GS</T>
      <Ce x={222} y={426} k={1.450} c={DS} /><T x={266} y={446} s={24} sx={0.900}>0197</T><T x={222} y={459} s={8}>D-63760 Großostheim</T>
      <g fill="none" stroke={DS} strokeWidth="1.200"><path d="M340 429h20v11h-20ZM346 429l4-5 4 5" /><circle cx="345" cy="443" r="2.500" /><circle cx="355" cy="443" r="2.500" /></g><circle cx="327" cy="456" r="6" /><path d="M323.500 455l3 4 5-7" stroke="#393433" strokeWidth="1.800" fill="none" /><T x={336} y={459} s={6.500}>ACN 060 566 083</T><Bin x={400} y={426} k={1.500} c={DS} bar />
      <rect x="247" y="476" width="51" height="13" rx="6.500" fill="none" stroke={DS} strokeWidth="1.500" /><T x={272.500} y={486.300} s={9.800} a="middle">Nintendo</T>
    </g>
  );
};
const DsEdge = () => <path d="M28-16a5.500 5.500 0 1 1 11 0M28-18v5M39-18v5M174.500-14a4 4 0 1 0 6 0M177.500-17v4M208-10l3-6v4h3l-3 6" fill="none" stroke={DSDIM} strokeWidth="1.300" />;
const DsLeft = () => <g fill={DSDIM}><T x={-50} y={-17.500} s={8} a="middle">SD CARD</T><path d="M3-20h7M6.500-23.500v7M85-20h7" stroke={DSDIM} strokeWidth="1.300" /></g>;
const DsRight = () => <T x={2} y={-21} s={7} fill={DSDIM}>WIRELESS</T>;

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
  { name: 'fl-name', box: [-68, 36, 200, 44], scale: 6, art: <FlName /> },
  { name: 'fl-back', box: [-116, -56, 220, 64], scale: 6, art: <FlBack /> },
  { name: 'fl-dish', box: [108, -6, 44, 20], scale: 8, art: <FlDish /> },
  { name: 'fl-pins', box: [-132, -80, 260, 56], scale: 6, art: <FlPins /> },
  { name: 'fl-card', box: [60, -72, 20, 26], scale: 8, art: <FlCard /> },
  { name: 'sw-front', box: [-396, -128, 792, 278], scale: 3, art: <SwFront /> },
  { name: 'sw-back', box: [-236, -106, 460, 240], scale: 6, art: <SwBack /> },
  { name: 'sw-top', box: [-384, -46, 770, 70], scale: 5, art: <SwTop /> },
  { name: 'sw-flap', box: [-318, 159, 18, 19], scale: 8, art: <SwFlap /> },
  { name: 'cy-cover', box: [42, -55, 104, 24], scale: 6, art: <CyCover /> },
  { name: 'cy-front', box: [-140, 67, 150, 32], scale: 6, art: <CyFront /> },
  { name: 'cy-lens', box: [-144, -88, 128, 16], scale: 8, art: <CyLens /> },
  { name: 'cy-back', box: [-152, -108, 272, 14], scale: 7, art: <CyBack /> },
  { name: 'cy-top', box: [-50, -57, 196, 37], scale: 7, art: <CyTop /> },
  { name: 'cy-bottom', box: [-144, -52, 256, 38], scale: 7, art: <CyBottom /> },
  { name: 'psp-front', box: [-319, -113, 656, 238], scale: 4, art: <PspFront /> },
  { name: 'psp-back', box: [-336, -136, 656, 272], scale: 4, art: <PspBack /> },
  { name: 'psp-door', box: [-144, -136, 288, 272], scale: 4, art: <PspDoor /> },
  { name: 'psp-disc', box: [-123, -116, 232, 232], scale: 4, art: <PspDisc /> },
  { name: 'psp-top', box: [-284, -50, 568, 26], scale: 5, art: <PspTop /> },
  { name: 'psp-bottom', box: [-250, -50, 520, 26], scale: 5, art: <PspBottom /> },
  { name: 'psp-left', box: [-80, -50, 92, 26], scale: 7, art: <PspLeft /> },
  { name: 'ds-face', box: [-128, -95, 380, 228], scale: 5, art: <DsFace /> },
  { name: 'ds-lid', box: [202, -263.6, 54, 42], scale: 7, art: <DsLid /> },
  { name: 'ds-back', box: [-158, -97, 320, 177], scale: 7, art: <DsBack /> },
  { name: 'ds-edge', box: [22, -32, 200, 26.4], scale: 6, art: <DsEdge /> },
  { name: 'ds-left', box: [-96, -32, 192, 23.2], scale: 6, art: <DsLeft /> },
  { name: 'ds-right', box: [-96, -32, 128, 23.2], scale: 6, art: <DsRight /> },
];

createRoot(document.getElementById('root')!).render(
  <div style={{ position: 'absolute', overflow: 'visible' }}>
    {SHEETS.map(({ name, box, scale, art }) => <svg key={name} id={name} viewBox={box.join(' ')} width={box[2] * scale} height={box[3] * scale} style={{ display: 'block' }}>{art}</svg>)}
  </div>,
);
