import { Hole, Phillips, Screen, Sony, T } from '../art';
import { Layer } from '../parts';
import { inset, type Device } from '../solidbody';

const W = 678, H = 286, D = 74;
const BODY = 'M104 5H574Q584 5 588 14L592 20Q632 22 654 58Q678 98 678 144Q678 190 654 232Q636 262 600 267Q590 270 586 278Q582 286 572 286H106Q96 286 92 278Q88 270 78 267Q42 262 24 232Q0 190 0 144Q0 98 24 58Q46 22 86 20L90 14Q94 5 104 5Z';
const SCREEN = { x: 150, y: 18, w: 381, h: 216 };

const Defs = () => (
  <defs>
    <linearGradient id="psp-smoke" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#3d423f" /><stop offset=".5" stopColor="#262a29" /><stop offset="1" stopColor="#1a1d1d" /></linearGradient>
    <linearGradient id="psp-chrome" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#3b4141" /><stop offset=".25" stopColor="#8f9796" /><stop offset=".42" stopColor="#3a403f" /><stop offset=".7" stopColor="#646c6a" /><stop offset="1" stopColor="#222625" /></linearGradient>
    <linearGradient id="psp-ring" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#f2f5f4" /><stop offset=".5" stopColor="#8d9493" /><stop offset="1" stopColor="#dfe4e3" /></linearGradient>
    <radialGradient id="psp-clear" cx=".4" cy=".32" r=".75"><stop offset="0" stopColor="#c3cbc6" stopOpacity=".85" /><stop offset=".55" stopColor="#6f7873" stopOpacity=".7" /><stop offset="1" stopColor="#2c312f" stopOpacity=".9" /></radialGradient>
    <pattern id="psp-mesh" width="3" height="3" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="3" height="3" fill="#aeb3b0" /><rect width="1.800" height="1.800" fill="#565b58" /></pattern>
  </defs>
);

const Logo = ({ x, y, k = 1, c = '#eceff0', w = 1.600 }: { x: number; y: number; k?: number; c?: string; w?: number }) => (
  <path d="M0 0H30V8H0V14M52 0H36V7H52V13H34M58 0H92V8H58V14" transform={`translate(${x} ${y}) scale(${k})`} fill="none" stroke={c} strokeWidth={w} />
);

function Front() {
  const pill = (x: number, w: number, text?: string) => (
    <g key={x}><rect x={x - w / 2} y="248" width={w} height="16" rx="8" fill="url(#psp-clear)" stroke="#cfd6d3" strokeOpacity=".7" />{text && <T x={x} y={259} s={7.500} a="middle" fill="#f0f2f1">{text}</T>}</g>
  );
  return (
    <>
      <Defs />
      <path d={BODY} fill="url(#psp-smoke)" />
      {/* board and flex under the right grip */}
      <g>
        <path d="M546 30H596Q640 34 658 84L664 110Q640 90 610 76T546 60Z" fill="#26392f" /><path d="M560 38h36M560 46h52M604 60l34 26M560 54h24" stroke="#6f8f78" strokeWidth="1.300" opacity=".7" />
        <path d="M548 160H590V250H548Z" fill="#222826" /><path d="M562 206h54v14h18v18h-10v14h-26v-16h-22v-14h-14Z" fill="#b48a18" /><path d="M566 210h46M598 224h32M600 232h20" stroke="#e0b93c" strokeWidth="1.500" /><rect x="640" y="206" width="16" height="22" fill="#8d7c66" /><rect x="630" y="208" width="6" height="16" fill="#e8ebe9" />
        <path d="M552 178h30M552 183h30M552 188h30M552 193h30" stroke="#8a8f6f" strokeWidth="1.500" strokeDasharray="2 1.500" /><rect x="556" y="62" width="18" height="32" rx="4" fill="none" stroke="#767d79" /><circle cx="604" cy="48" r="4" fill="#111" stroke="#7f8783" />
        <path d="M600 112h10v6h-10zM602 122h8v6h-8z" fill="#5b625e" /><path d="M560 76Q604 40 648 80M556 160Q590 186 622 178" fill="none" stroke="#7d8581" strokeOpacity=".6" />
      </g>
      {/* mirror plate under the left grip */}
      <path d="M92 26H138V262H92Q44 258 26 226Q8 190 8 144Q8 98 28 62Q50 28 92 26Z" fill="url(#psp-chrome)" /><path d="M96 28L40 62 14 130 60 70Z" fill="#fff" opacity=".16" />
      <path d="M20 184L8 174Q14 220 44 250L92 262Z" fill="#141717" opacity=".7" />
      <circle cx="70" cy="122" r="56" fill="#747b79" stroke="url(#psp-ring)" strokeWidth="4" /><path d="M32 84L108 160M108 84L32 160" stroke="#dfe4e2" strokeWidth="9" opacity=".8" /><circle cx="70" cy="122" r="11" fill="#e6eae8" />
      <circle cx="74" cy="216" r="31" fill="none" stroke="url(#psp-ring)" strokeWidth="4" /><circle cx="74" cy="216" r="28" fill="#2f3433" />
      <Sony x={56} y={46} s={12.500} fill="#eef1f0" />
      <path d="M104 60l3-4h10l3 4v8h-16ZM108 62h8" fill="#161919" /><g stroke="#e8ebea" fill="none"><path d="M28 192h12M30 196h8M36 224v4M40 222a8 8 0 0 1 0 8M44 219a12 12 0 0 1 0 14" /></g>
      {/* screen bed: clear lip, silver rails */}
      <rect x="136" y="8" width="408" height="236" rx="4" fill="#5e6764" opacity=".55" stroke="#c3cbc8" strokeOpacity=".6" /><path d="M141 12V238M540 12V238" stroke="#dfe5e3" strokeWidth="3" /><rect x="146" y="13" width="389" height="226" fill="#09090b" />
      {/* bottom bar */}
      <path d="M124 244H566L574 266Q572 280 564 280H116Q108 274 108 262Z" fill="#3a4745" opacity=".9" /><path d="M118 279H562" stroke="#0d0f0f" strokeWidth="4" />
      {pill(148, 38)}<path d="M143 252l6 2v8M146 260l-6-2 4-1M151 257l6 1-6 2" stroke="#f0f2f1" strokeWidth="1.500" fill="none" />
      {pill(204, 26)}<path d="M200 256h8" stroke="#f0f2f1" strokeWidth="1.600" /><T x={228} y={259} s={7.500} a="middle" fill="#f0f2f1">VOL</T>{pill(252, 26)}<path d="M248 256h8M252 252v8" stroke="#f0f2f1" strokeWidth="1.600" />
      <path d="M284 257h9" stroke="#e8ebea" strokeWidth="1.600" /><Logo x={306} y={250} />
      {pill(428, 26)}<rect x="424" y="253" width="8" height="6" rx="2" fill="none" stroke="#f0f2f1" strokeWidth="1.300" />{pill(460, 26)}<path d="M459 260v-8l4 2" stroke="#f0f2f1" strokeWidth="1.400" fill="none" /><circle cx="457.500" cy="260" r="1.800" fill="#f0f2f1" />
      {pill(504, 42, 'SELECT')}{pill(550, 38, 'START')}
      <T x={650} y={187} s={8} a="middle" fill="#eef1f0">POWER</T><T x={646} y={218} s={8} a="middle" fill="#eef1f0">HOLD</T><circle cx="668" cy="190" r="2" fill="#4cc06a" /><circle cx="662" cy="222" r="2" fill="#d99a2a" />
      <path d={BODY} fill="none" stroke="#a7afab" strokeOpacity=".65" strokeWidth="1.500" /><path d="M30 66Q52 28 92 26M588 20Q632 24 654 62" stroke="#fff" strokeOpacity=".4" fill="none" strokeWidth="2" />
      {/* strap hole */}
      <path d="M36 247Q44 262 78 266L96 280H104L94 262Q60 262 42 246Z" fill="#0a0b0b" />
    </>
  );
}

const ICONS: [string, (g: CanvasRenderingContext2D) => void][] = [
  ['Settings', (g) => { g.beginPath(); g.arc(0, 0, 7, 0, 7); g.stroke(); for (let i = 0; i < 8; i++) { g.save(); g.rotate((i * Math.PI) / 4); g.strokeRect(-1.5, -12, 3, 4); g.restore(); } }],
  ['Photo', (g) => { g.strokeRect(-11, -7, 22, 15); g.beginPath(); g.arc(0, 1, 4.5, 0, 7); g.stroke(); g.strokeRect(-4, -11, 8, 4); }],
  ['Music', (g) => { g.beginPath(); g.moveTo(-4, 8); g.lineTo(-4, -9); g.lineTo(8, -11); g.lineTo(8, 5); g.stroke(); g.beginPath(); g.arc(-7, 8, 3.2, 0, 7); g.arc(5, 5, 3.2, 0, 7); g.fill(); }],
  ['Video', (g) => { g.strokeRect(-11, -8, 22, 16); for (const y of [-8, 5]) for (let i = 0; i < 4; i++) g.fillRect(-9 + i * 5.4, y + 0.8, 2.6, 1.8); }],
  ['Game', (g) => { g.beginPath(); g.roundRect(-12, -6, 24, 13, 6); g.stroke(); g.fillRect(-8, -0.5, 6, 1.6); g.fillRect(-5.800, -2.700, 1.6, 6); g.beginPath(); g.arc(5, -1, 1.300, 0, 7); g.arc(8, 2, 1.300, 0, 7); g.fill(); }],
  ['Network', (g) => { g.beginPath(); g.arc(0, 0, 10, 0, 7); g.moveTo(-10, 0); g.lineTo(10, 0); g.ellipse(0, 0, 4.500, 10, 0, 0, 7); g.stroke(); }],
];

/** The icon bar, drawn in the console's 480 by 272. */
function menu(g: CanvasRenderingContext2D, t: number) {
  const sky = g.createLinearGradient(0, 0, 480, 272);
  sky.addColorStop(0, '#16324f'); sky.addColorStop(0.55, '#2f6f8f'); sky.addColorStop(1, '#0d2136');
  g.fillStyle = sky; g.fillRect(0, 0, 480, 272);
  for (let k = 0; k < 3; k++) {
    g.beginPath(); g.moveTo(0, 272);
    for (let x = 0; x <= 480; x += 8) g.lineTo(x, 168 + k * 13 + Math.sin(x / (92 + k * 21) + t * (0.35 + k * 0.1) + k * 1.7) * (20 - k * 4));
    g.lineTo(480, 272); g.fillStyle = `rgba(190,226,240,${0.09 + k * 0.03})`; g.fill();
  }
  g.fillStyle = g.strokeStyle = '#fff'; g.lineWidth = 1.7; g.lineJoin = 'round';
  ICONS.forEach(([name, icon], i) => {
    const chosen = i === 2;
    g.save(); g.translate(64 + i * 66, 88); g.scale(chosen ? 1.6 : 1.15, chosen ? 1.6 : 1.15); g.globalAlpha = chosen ? 1 : 0.55; icon(g); g.restore();
    if (chosen) { g.font = '600 13px Inter, sans-serif'; g.textAlign = 'center'; g.fillText(name, 64 + i * 66, 124); }
  });
  g.textAlign = 'left'; g.font = '600 14px Inter, sans-serif';
  g.strokeRect(180, 144, 26, 26); g.beginPath(); g.arc(193, 157, 8, 0, 7); g.arc(193, 157, 2.500, 0, 7); g.stroke();
  g.fillText('desk song', 218, 156); g.globalAlpha = 0.65; g.font = '600 11px Inter, sans-serif'; g.fillText('disc / 1 track', 218, 171);
  g.globalAlpha = 0.5; g.strokeRect(182, 186, 22, 13); g.font = '600 14px Inter, sans-serif'; g.fillText('memory stick', 218, 197); g.globalAlpha = 1;
  const now = new Date();
  g.font = '600 12px Inter, sans-serif'; g.textAlign = 'right';
  g.fillText(`${now.getDate()}/${now.getMonth() + 1}  ${now.getHours()}:${String(now.getMinutes()).padStart(2, '0')}`, 436, 22);
  g.strokeRect(444, 12, 22, 10); g.fillRect(446, 14, 14, 6); g.fillRect(467, 15, 2, 4);
}

const PadKey = ({ r }: { r: number }) => <path d="M70 116L58 104V92Q58 82 64 82H76Q82 82 82 92V104Z" transform={`rotate(${r} 70 122) translate(0 -6)`} />;
const FACES: [number, number, string][] = [[608, 80, 'M0-6L6 4.500H-6Z'], [571, 119, 'M-5-5H5V5H-5Z'], [651, 119, 'M0-6A6 6 0 1 0 .010-6Z'], [615, 158, 'M-5-5L5 5M5-5L-5 5']];

const Controls = () => (
  <>
    {[3, 6].map((z) => (
      <Layer key={z} z={D + z} w={W} h={H}><g fill="#59625d" fillOpacity=".8" stroke="#1c201e">{[0, 90, 180, 270].map((r) => <PadKey key={r} r={r} />)}</g><g fill="#5e6662" fillOpacity=".55" stroke="#c9d0cc" strokeOpacity=".5">{FACES.map(([x, y]) => <circle key={x} cx={x} cy={y} r="21" />)}</g><circle cx="74" cy="216" r="17" fill="#3a3f3d" /></Layer>
    ))}
    <Layer z={D + 9} w={W} h={H}>
      <g fill="url(#psp-clear)" stroke="#e9eeeb" strokeOpacity=".8">{[0, 90, 180, 270].map((r) => <PadKey key={r} r={r} />)}</g>
      <g fill="none" stroke="#f2f5f3" strokeOpacity=".35"><circle cx="70" cy="90" r="7" /><circle cx="70" cy="154" r="7" /><circle cx="38" cy="122" r="7" /><circle cx="102" cy="122" r="7" /></g>
      {FACES.map(([x, y, d]) => <g key={x} transform={`translate(${x} ${y})`}><circle r="18" fill="url(#psp-clear)" stroke="#eef2f0" strokeOpacity=".85" /><circle r="13" fill="none" stroke="#fff" strokeOpacity=".3" /><path d={d} fill="none" stroke="#f6f8f7" strokeWidth="1.700" /></g>)}
    </Layer>
    <Layer z={D + 13} x={46} y={188} w={56} h={56}><circle cx="74" cy="216" r="25" fill="#8b918e" /><circle cx="74" cy="216" r="24" fill="url(#psp-mesh)" /><path d="M54 204a24 24 0 0 1 32-9" stroke="#fff" strokeOpacity=".55" strokeWidth="2" fill="none" /></Layer>
    <Layer z={D + 3} x={136} y={8} w={408} h={236}><path d="M146 13H300L200 239H146Z" fill="#fff" opacity=".035" /></Layer>
  </>
);

const Bracket = ({ flip }: { flip?: boolean }) => (
  <g transform={flip ? 'rotate(180 332 143)' : undefined}><path d="M282 108Q332 74 382 108L352 134 344 126 356 112Q332 100 308 112L320 126 312 134Z" fill="#d3c39a" stroke="#8f8160" />{[[288, 109], [376, 109], [313, 128], [351, 128]].map(([x, y]) => <circle key={x} cx={x} cy={y} r="3" fill="#4b4637" stroke="#f0e6c8" />)}</g>
);

function Back() {
  return (
    <>
      <Defs />
      <path d={BODY} fill="#2c2f2c" transform={`translate(${W} 0) scale(-1 1)`} />
      {/* drive bay */}
      <path d="M200 8H490V282H206Z" fill="#6a6a59" opacity=".75" /><path d="M208 40Q250 60 268 30M470 40Q420 60 408 30M214 190Q250 260 300 276M470 190Q430 262 380 276" stroke="#2c2d26" strokeWidth="7" fill="none" opacity=".55" />
      {[[222, 40], [462, 40], [226, 252], [452, 252], [232, 96], [462, 150]].map(([x, y]) => <g key={`${x}${y}`}><circle cx={x} cy={y} r="12" fill="#45463b" /><circle cx={x} cy={y} r="6" fill="#75765f" /></g>)}
      <path d="M210 88h30v26h-30zM440 96h34v40h-34z" fill="#3b3c33" /><path d="M202 22V280" stroke="#111" strokeWidth="5" /><path d="M208 14V280" stroke="#8f9187" strokeOpacity=".7" />
      {/* right side: circuit board, flex, chips */}
      <path d="M494 12H574Q584 12 590 22 640 30 660 80 676 140 660 206 640 256 596 262L580 276H494Z" fill="#33372f" /><path d="M500 60H650M500 100H664M500 172H666M500 210H650" stroke="#15170f" strokeWidth="5" opacity=".7" /><g fill="#c2a663" opacity=".85">{Array.from({ length: 60 }, (_, i) => <rect key={i} x={570 + (i % 5) * 5} y={72 + Math.floor(i / 5) * 4.300} width="3" height="2" />)}</g><path d="M528 82v72M534 82v72M540 82v72M546 86v66M560 70v100M600 80v90" stroke="#a48a49" strokeWidth="2" opacity=".75" /><circle cx="565" cy="178" r="16" fill="#20221d" stroke="#4c4f45" /><circle cx="608" cy="180" r="16" fill="#20221d" stroke="#4c4f45" /><path d="M524 238h32v9h-32z" fill="#d2ab3f" />
      <path d="M494 10L500 276" stroke="#0e0f0d" strokeWidth="7" /><path d="M501 14L506 274" stroke="#7e8178" strokeOpacity=".7" strokeWidth="1.500" />
      {/* battery door */}
      <path d="M198 10H106Q96 10 92 20 46 26 26 62 4 100 4 144T26 226Q44 256 90 262L104 278H200Z" fill="#17191a" /><path d="M150 14Q60 40 34 120L70 60Z" fill="#fff" opacity=".12" /><path d="M40 70Q22 140 60 238" fill="none" stroke="#cfd3cd" strokeOpacity=".55" strokeWidth="2.500" />
      <g fill="#a9a48f"><T x={122} y={118} s={25} a="middle">3.6v</T><T x={122} y={150} s={20} a="middle">1600mAh</T><T x={118} y={204} s={16} a="middle">BATTERY PACK</T></g>
      <T x={448} y={26} s={11} a="middle" fill="#f0f2f1">UMD</T>
      <Phillips x={640} y={40} r={5} /><Phillips x={650} y={222} r={5} c="#9b9e98" /><Phillips x={42} y={176} r={5} c="#6b6d68" />
      <path d={BODY} fill="none" stroke="#9aa29d" strokeOpacity=".5" strokeWidth="1.500" transform={`translate(${W} 0) scale(-1 1)`} />
    </>
  );
}

/** The disc behind the clear door, then the door's blue ring and bracket. */
const Drive = () => (
  <>
    <div className="psp-disc mat" style={{ left: 246, top: 57, width: 172, height: 172, transform: 'translateZ(1.200px)' }}><i /></div>
    <Layer z={4} x={200} y={8} w={300} h={274}>
      <circle cx="332" cy="143" r="84" fill="#4b4a3c" opacity=".28" /><circle cx="332" cy="143" r="44" fill="none" stroke="#b9ae8a" strokeWidth="16" strokeOpacity=".28" />
      <path d="M288 104L250 70M376 182L410 216M290 184L262 214" stroke="#a99e80" strokeWidth="9" opacity=".65" /><Bracket /><Bracket flip />
      <Logo x={271} y={136} k={1.340} w={1.500} c="#e6ecf4" />
      <circle cx="332" cy="143" r="101" fill="none" stroke="#0d3f72" strokeWidth="13" /><circle cx="332" cy="143" r="101" fill="none" stroke="#1f86dc" strokeWidth="10.500" /><circle cx="332" cy="143" r="104.500" fill="none" stroke="#7cc4ff" strokeWidth="1.500" opacity=".8" />
      <path d="M212 194L226 208Q262 262 300 274M452 194L438 208Q402 262 364 274" fill="none" stroke="#17180f" strokeWidth="2" />
    </Layer>
  </>
);

const band = (x: number, w: number) => <><rect x={x} y="24" width={w} height="26" fill="#c3c7c9" /><path d={`M${x} 24.500h${w}`} stroke="#fff" /><path d={`M${x} 49.500h${w}`} stroke="#777c7f" /></>;
const clear = (d: string, label: string, x: number) => <g><path d={d} fill="#dfe3df" fillOpacity=".85" stroke="#fff" strokeOpacity=".8" /><T x={x} y={42} s={14} a="middle" fill="#9aa09b">{label}</T></g>;

const cuts = ([[0, 12, '#1a1c1b'], [6, 5, '#262927'], [13, 1, '#303431'], [22, 0, '#262927'], [24, 0, '#a4a9ab'], [32, 0, '#c0c4c6'], [41, 0, '#c0c4c6'], [49, 0, '#a9aeb0'], [51, 0, '#1f2221'], [58, 1, '#333835'], [65, 4, '#2a2e2c'], [70, 8, '#3a403d']] as const)
  .map(([z, by, fill]) => ({ z, art: inset(BODY, W, H, by, fill) }));

export const psp: Device = {
  id: 'psp', name: 'PSP', w: W, h: H, d: D, outline: BODY, cuts,
  front: <g transform="translate(6 4) scale(.9823 .972)"><Front /></g>,
  raised: <><Screen device="psp" x={SCREEN.x + 1} y={SCREEN.y} z={D + 1} w={SCREEN.w - 4} h={SCREEN.h - 3} pw={960} ph={544} draw={(g, t) => { g.scale(2, 2); menu(g, t); }} /><Controls /></>,
  back: <Back />, rim: 11,
  raisedBack: <Drive />,
  edges: {
    top: (
      <g>
        {band(124, 426)}<path d="M232 24v26M412 24v26M124 24v26M550 24v26" stroke="#8a8f92" />
        {clear('M64 22H122V52H64Q50 40 64 22Z', 'L', 92)}{clear('M552 22H612Q626 40 612 52H552Z', 'R', 584)}
        <path d="M176 28h48v17q0 5-5 5h-43Z" fill="#6f7477" /><rect x="182" y="30" width="38" height="17" rx="3" fill="#dfe2e3" stroke="#8a8f92" /><T x={202} y={39} s={7} a="middle" fill="#7e8386">WLAN</T><g fill="#fff" stroke="#8a8f92" strokeWidth=".5">{[0, 1, 2, 3, 4, 5].map((i) => <circle key={i} cx={188 + i * 5.500} cy="43" r="1.700" />)}</g>
        <Hole x={277} y={37} r={7} /><Hole x={445} y={37} r={7} /><Phillips x={304} y={30} r={5} c="#c9cdcf" /><Phillips x={416} y={30} r={5} c="#c9cdcf" />
        <path d="M342 28h36v9l-4 10h-28l-4-10Z" fill="#101112" stroke="#e8eaeb" /><rect x="348" y="35" width="24" height="5" fill="#4b4e51" /><rect x="333" y="31" width="6" height="12" rx="1.500" fill="#17181a" /><rect x="381" y="31" width="6" height="12" rx="1.500" fill="#17181a" />
        <path d="M316 31v12M313 35l3-4 3 4M313 40h6" stroke="#6d7275" fill="none" />
      </g>
    ),
    bottom: (
      <g>
        {band(100, 480)}<path d="M350 24v26" stroke="#5f6467" strokeWidth="2" /><Hole x={352} y={42} r={5} />
        <path d="M94 24h66v4q-4 14-14 16H94Z" fill="#0d0e0e" transform="translate(0 6)" /><Hole x={109} y={46} r={10} /><rect x="122" y="40" width="34" height="12" rx="1" fill="#050505" stroke="#444" />
        <T x={108} y={35} s={8} a="middle" fill="#5f6467" r={0}>Ω</T>
        <circle cx="604" cy="42" r="13" fill="#0b0c0c" /><circle cx="604" cy="42" r="10.500" fill="none" stroke="#e0b52c" strokeWidth="3" /><circle cx="604" cy="42" r="2.500" fill="#d8dcdc" /><T x={584} y={33} s={7} a="end" fill="#5f6467">DC IN 5V</T>
      </g>
    ),
    left: <g><rect x="24" y="100" width="26" height="92" fill="#c3c7c9" /><path d="M24 158H50" stroke="#4e5356" strokeWidth="2" /><T x={41} y={155} s={5.500} r={-90} fill="#7e8386">MEMORY STICK Duo</T><path d="M24.500 100V192" stroke="#fff" /></g>,
    right: <g><rect x="24" y="100" width="26" height="92" fill="#c3c7c9" /><path d="M24 168H42Q50 168 50 176V222Q50 230 42 230H24Z" fill="#6f7477" /><rect x="27" y="178" width="18" height="42" rx="4" fill="#d9dcdd" stroke="#8a8f92" /><path d="M36 184v10M33 188l3-4 3 4" stroke="#6d7275" strokeWidth="1.600" fill="none" /><circle cx="36" cy="202" r="1.600" fill="#6d7275" /><circle cx="36" cy="208" r="1.600" fill="#6d7275" /></g>,
  },
  views: { front: 'front', back: 'disc', top: 'top', bottom: 'bottom', left: 'left', right: 'right' },
};
