import { Bin, Ce, Eac, Hole, Phillips, Screen, T, UsbC } from '../art';
import { Layer } from '../parts';
import { inset, type Device } from '../solidbody';

const W = 832, H = 364, D = 56;
const CORAL = '#f77072', EDGE = '#e85b60', SHADE = '#d24a50', CREAM = '#f3f1ea';
const BODY = 'M84 0H748Q832 2 832 88V276Q830 362 746 364H86Q2 362 0 276V88Q0 2 84 0Z';

const Front = () => (
  <>
    <path d={BODY} fill={CORAL} /><path d="M4 90Q6 6 84 3H748Q826 6 828 90" fill="none" stroke="#fff" strokeOpacity=".35" strokeWidth="2" />
    <rect x="120" y="20" width="574" height="332" rx="12" fill="#f88e8c" stroke="#d9565b" strokeWidth="1.500" /><rect x="122" y="22" width="570" height="328" rx="10" fill="none" stroke="#fff" strokeOpacity=".3" />
    <rect x="160" y="42" width="500" height="280" fill="#0d0b0c" />
    <path d="M94 40h24v7H94Z" fill={CREAM} /><path d="M708 33h8v8h8v8h-8v8h-8v-8h-8v-8h8Z" fill={CREAM} />
    <g fill="#26191b"><circle cx="66" cy="107" r="33" /><circle cx="757" cy="229" r="33" /></g><g fill="none" stroke="#c44248"><circle cx="66" cy="107" r="34" /><circle cx="757" cy="229" r="34" /></g>
    {[[752, 78], [719, 108], [784, 108], [752, 140]].map(([x, y]) => <circle key={`${x}${y}`} cx={x} cy={y} r="17.500" fill="#b93f45" />)}
    <path d="M48 176h28v28h28v28H76v28H48v-28H20v-28h28Z" fill="#b93f45" />
    <rect x="82" y="289" width="25" height="25" rx="3" fill={CREAM} stroke="#c94a50" /><circle cx="94.500" cy="301.500" r="7.500" fill="none" stroke="#c9c5bb" strokeWidth="1.500" />
    <circle cx="714" cy="312" r="17" fill="#d6cfca" /><circle cx="714" cy="312" r="14" fill={CREAM} /><path d="M705 313l9-8 9 8M708 311v8h12v-8" fill="none" stroke="#b5b0a6" strokeWidth="1.500" />
  </>
);

const Stick = ({ x, y }: { x: number; y: number }) => (
  <>
    {[4, 10].map((z) => <Layer key={z} z={D + z} x={x - 20} y={y - 20} w={40} h={40}><circle cx={x} cy={y} r={z === 4 ? 18 : 11} fill="#161314" /></Layer>)}
    {[17, 21].map((z) => <Layer key={z} z={D + z} x={x - 34} y={y - 34} w={68} h={68}><circle cx={x} cy={y} r="31" fill="#cfcbc1" /></Layer>)}
    <Layer z={D + 25} x={x - 34} y={y - 34} w={68} h={68}>
      <circle cx={x} cy={y} r="31.500" fill={CREAM} stroke="#fff" /><circle cx={x} cy={y} r="25.500" fill="url(#sw-cap)" stroke="#d3cfc5" strokeWidth="2" /><path d={`M${x} ${y - 31}v6M${x} ${y + 25}v6M${x - 31} ${y}h6M${x + 25} ${y}h6`} stroke="#bdb8ad" strokeWidth="1.500" />
    </Layer>
  </>
);

const FACES: [number, number, string][] = [[752, 78, 'X'], [719, 108, 'Y'], [784, 108, 'A'], [752, 140, 'B']];
const Controls = () => (
  <>
    {[4, 8].map((z) => (
      <Layer key={z} z={D + z} w={W} h={H}>
        <defs><radialGradient id="sw-cap" cx=".55" cy=".6" r=".7"><stop offset="0" stopColor="#fbfaf6" /><stop offset="1" stopColor="#e2dfd6" /></radialGradient></defs>
        <path d="M49 177h26v28h28v26H75v28H49v-28H21v-26h28Z" fill={z === 8 ? CREAM : '#cfcbc1'} stroke={z === 8 ? '#fff' : 'none'} />
        {z === 8 && <path d="M62 184l6 9H56ZM62 252l6-9H56ZM28 218l9-6v12ZM96 218l-9-6v12Z" fill="none" stroke="#c4c0b5" strokeWidth="1.500" />}
        {FACES.map(([x, y, name]) => <g key={name}><circle cx={x} cy={y} r="16" fill={z === 8 ? CREAM : '#cfcbc1'} stroke={z === 8 ? '#fff' : 'none'} />{z === 8 && <T x={x} y={y + 7} s={19} a="middle" fill="#bdb8ad">{name}</T>}</g>)}
      </Layer>
    ))}
    <Stick x={62} y={105} /><Stick x={753} y={227} />
  </>
);

/** Home screen idea of my own: five tiles, a status line, a row of round tools. */
function home(g: CanvasRenderingContext2D, t: number) {
  g.fillStyle = '#ececee'; g.fillRect(0, 0, 640, 360);
  const now = new Date();
  g.fillStyle = '#34363a'; g.font = '600 15px Inter, sans-serif'; g.textAlign = 'right'; g.textBaseline = 'middle';
  g.fillText(`${now.getHours()}:${String(now.getMinutes()).padStart(2, '0')}`, 548, 32);
  g.strokeStyle = '#34363a'; g.lineWidth = 2; g.strokeRect(592, 25, 24, 13); g.fillRect(617, 29, 3, 5); g.fillRect(595, 28, 15, 7);
  for (let i = 0; i < 3; i++) { g.beginPath(); g.arc(571, 39, 4 + i * 5, -2.350, -0.8); g.stroke(); }
  g.beginPath(); g.arc(42, 32, 16, 0, 7); g.fillStyle = '#f77072'; g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(42, 27, 5.5, 0, 7); g.fill(); g.beginPath(); g.arc(42, 43, 9.500, Math.PI, 0); g.fill();
  const tile = (i: number, paint: (s: number) => void) => { const x = 46 + i * 148, y = 104; g.save(); g.beginPath(); g.rect(x, y, 138, 138); g.clip(); g.translate(x, y); paint(138); g.restore(); };
  tile(0, () => { // hills and a kite
    g.fillStyle = '#7cc6d6'; g.fillRect(0, 0, 138, 138); g.fillStyle = '#f7e08a'; g.beginPath(); g.arc(106, 32, 15, 0, 7); g.fill();
    g.fillStyle = '#4f9d69'; g.beginPath(); g.ellipse(34, 140, 80, 50, 0, 0, 7); g.fill(); g.fillStyle = '#357a52'; g.beginPath(); g.ellipse(120, 146, 70, 42, 0, 0, 7); g.fill();
    const y = 50 + Math.sin(t * 1.5) * 5; g.fillStyle = '#ef5d60'; g.beginPath(); g.moveTo(50, y - 20); g.lineTo(65, y); g.lineTo(50, y + 24); g.lineTo(35, y); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(50, y + 24); g.quadraticCurveTo(70, 100, 60, 138); g.stroke();
  });
  tile(1, () => { g.fillStyle = '#2b2d5b'; g.fillRect(0, 0, 138, 138); ['#ffd35c', '#ef5d60', '#5fc6b4', '#f3f1ea'].forEach((c, i) => { g.fillStyle = c; for (let j = 0; j < 4; j++) if ((i * 3 + j * 5) % 7 < 4) g.fillRect(17 + j * 27, 17 + i * 27, 24, 24); }); });
  tile(2, () => { g.fillStyle = '#f1b24a'; g.fillRect(0, 0, 138, 138); g.strokeStyle = '#5a2a1c'; g.lineWidth = 9; g.beginPath(); g.moveTo(20, 118); g.bezierCurveTo(24, 20, 70, 130, 118, 24); g.stroke(); g.fillStyle = '#5a2a1c'; g.beginPath(); g.arc(118, 24, 11, 0, 7); g.fill(); });
  tile(3, () => { g.fillStyle = '#d8dadd'; g.fillRect(0, 0, 138, 138); g.strokeStyle = '#c4c7cb'; g.lineWidth = 3; g.strokeRect(20, 20, 98, 98); });
  g.strokeStyle = `rgba(35,170,190,${0.65 + 0.35 * Math.sin(t * 4)})`; g.lineWidth = 5; g.strokeRect(41, 99, 148, 148);
  g.fillStyle = '#178a9c'; g.font = '600 18px Inter, sans-serif'; g.textAlign = 'left'; g.fillText('kite weather', 46, 82);
  ['#ef5d60', '#f1b24a', '#5fc6b4', '#5b7fd1', '#8b8f95', '#8b8f95'].forEach((c, i) => {
    const x = 170 + i * 60; g.fillStyle = '#fff'; g.beginPath(); g.arc(x, 288, 21, 0, 7); g.fill(); g.strokeStyle = c; g.lineWidth = 3; g.beginPath();
    if (i === 0) { g.rect(x - 8, 280, 16, 12); g.moveTo(x - 4, 297); g.lineTo(x + 4, 297); } else if (i === 1) { g.moveTo(x - 9, 283); g.lineTo(x + 9, 283); g.lineTo(x + 6, 297); g.lineTo(x - 6, 297); g.closePath(); }
    else if (i === 2) { g.rect(x - 9, 281, 18, 14); g.moveTo(x - 7, 293); g.lineTo(x, 286); g.lineTo(x + 7, 293); } else if (i === 3) { g.roundRect(x - 11, 282, 22, 12, 6); } else if (i === 4) { g.arc(x, 288, 6, 0, 7); g.moveTo(x, 278); g.lineTo(x, 282); g.moveTo(x, 294); g.lineTo(x, 298); g.moveTo(x - 10, 288); g.lineTo(x - 6, 288); g.moveTo(x + 6, 288); g.lineTo(x + 10, 288); } else { g.arc(x, 289, 8, -0.900, 4); g.moveTo(x, 278); g.lineTo(x, 288); }
    g.stroke();
  });
  g.strokeStyle = '#c9cbcf'; g.lineWidth = 1; g.beginPath(); g.moveTo(24, 326); g.lineTo(616, 326); g.stroke();
  g.fillStyle = '#34363a'; g.font = '600 13px Inter, sans-serif'; g.textAlign = 'right'; g.fillText('start', 612, 343); g.beginPath(); g.arc(566, 343, 8, 0, 7); g.fill(); g.fillStyle = '#ececee'; g.textAlign = 'center'; g.font = '600 10px Inter, sans-serif'; g.fillText('A', 566, 343.5);
}

function Back() {
  const ink = '#f6d3cf';
  return (
    <>
      <path d={BODY} fill="#ee6266" /><path d="M20 130Q26 64 120 36Q150 30 160 60" fill="none" stroke="#c9444b" strokeOpacity=".35" strokeWidth="14" />
      <path d="M812 130Q806 64 712 36Q682 30 672 60" fill="none" stroke="#c9444b" strokeOpacity=".35" strokeWidth="14" />
      <path d="M152 4h96v10q0 8-8 8h-80q-8 0-8-8Z" fill="none" stroke="#cf4a50" strokeWidth="1.500" />
      {/* two controllers, printed */}
      <g fill={ink}><path fillRule="evenodd" d="M393 84h16v103h-16a32 32 0 0 1-32-32v-39a32 32 0 0 1 32-32Zm0 8a24 24 0 0 0-24 24v39a24 24 0 0 0 24 24h8V92ZM420 84h13a32 32 0 0 1 32 32v39a32 32 0 0 1-32 32h-13Zm20 46a10.500 10.500 0 1 0 .010 0Z" /><circle cx="386" cy="116" r="9.500" /></g>
      <T x={406} y={219} s={17.500} a="middle" ls={5.400} fill={ink}>NINTENDO</T><T x={405} y={249} s={36.500} a="middle" ls={0.6} sx={1.020} fill={ink}>SWITCH</T>
      <rect x="215" y="288" width="65" height="17" rx="8.500" fill="none" stroke={ink} strokeWidth="2" /><T x={247.500} y={301} s={12.500} a="middle" fill={ink}>Nintendo</T><path d="M290 283v28" stroke={ink} />
      <T x={298} y={296} s={6.300} fill={ink}>MOD. HDH-001  INPUT / ENTRÉE : 15 V 2.6 A  FCC ID: BKEHDH001</T><T x={298} y={306} s={6.300} fill={ink}>MADE IN CHINA  HDH-S-JXE-C0  Kyoto, 601-8501 Japan</T>
      <Ce x={496} y={290} k={1.250} c={ink} /><Eac x={541} y={290} k={1.250} c={ink} /><Bin x={578} y={290} k={1.150} c={ink} bar />
      <rect x="229" y="320" width="139" height="9" rx="4.500" fill="#1d1213" /><rect x="430" y="322" width="140" height="9" rx="4.500" fill="#1d1213" /><path d="M382 364v-37q0-5 5-5h24q5 0 5 5v37" fill="#df5359" stroke="#c23f46" strokeWidth="1.500" />
      <path d="M74 364v-19q0-6 6-6h54q6 0 6 6v19" fill="none" stroke="#cf4a50" strokeWidth="1.500" /><path d="M104 345v10M104 345l5 3v5" fill="none" stroke="#cf4a50" strokeWidth="1.500" />
      <Phillips x={24} y={82} r={4.500} /><Phillips x={808} y={82} r={4.500} /><Phillips x={9} y={288} r={4.500} /><Phillips x={804} y={296} r={4.500} />
    </>
  );
}
const Triggers = () => (
  <>
    {[4, 9, 14, 19, 24].map((z, i) => (
      <Layer key={z} z={z} w={W} h={90}>
        {[undefined, `translate(${W} 0) scale(-1 1)`].map((flip) => (
          <g key={flip ?? 'l'} transform={flip}><path d={`M22 ${78 - i * 2}Q28 ${26 + i} 86 6H116V${30 - i}Q90 34 72 ${42 - i}Q50 50 32 ${82 - i * 2}Z`} fill={i === 4 ? '#eeebe2' : '#d6d2c7'} stroke={i === 4 ? '#fff' : 'none'} strokeOpacity=".7" /></g>
        ))}
      </Layer>
    ))}
  </>
);

const engraved = (x: number, y: number, s: number, text: string) => <><T x={x} y={y + 0.8} s={s} a="middle" fill="#ff9a98">{text}</T><T x={x} y={y} s={s} a="middle" fill="#b83c43">{text}</T></>;
// Edge views show the front side at the bottom for "top", and at the top for "bottom".
export const switchlite: Device = {
  id: 'switch', name: 'Switch Lite', w: W, h: H, d: D, outline: BODY,
  cuts: ([[0, 12, '#c9444b'], [4, 6, SHADE], [9, 2, SHADE], [15, 0, EDGE], [22, 0, EDGE], [29, 0, EDGE], [36, 0, EDGE], [42, 0, '#c9444b'], [44, 0, EDGE], [50, 2, '#f0686b']] as const).map(([z, by, fill]) => ({
    z, art: <>{inset(BODY, W, H, by, fill)}{z > 20 && z < 40 && <><path d="M16 60Q30 3 100 1V20Q50 22 30 66Z" fill="#e4e0d6" /><path d="M816 60Q802 3 732 1V20Q782 22 802 66Z" fill="#e4e0d6" /></>}</>,
  })),
  front: <g transform="translate(5 5) scale(.988 .973)"><Front /></g>,
  raised: <><Layer z={D + 0.600} x={160} y={42} w={500} h={280}><rect x="163" y="45" width="490" height="276" fill="#0d0b0c" /></Layer><Screen device="switch" x={170} y={48} z={D + 1} w={476} h={268} pw={960} ph={540} draw={(g, t) => { g.scale(1.500, 1.500); home(g, t); }} /><Controls /></>,
  back: <Back />, rim: 11, raisedBack: <Triggers />,
  edges: {
    top: (
      <g>
        <rect x="110" y="12" width="612" height="32" fill={EDGE} /><path d="M110 42.500H722" stroke="#c9444b" />
        <rect x="32" y="24" width="78" height="16" rx="3" fill={CREAM} /><rect x="722" y="24" width="78" height="16" rx="3" fill={CREAM} /><T x={62} y={14} s={9} a="middle" fill="#c4c0b5">ZL</T><T x={770} y={14} s={9} a="middle" fill="#c4c0b5">ZR</T>
        <Hole x={127} y={30} r={4} /><circle cx="158" cy="30" r="9.500" fill={CORAL} stroke="#c23f46" strokeWidth="1.500" /><rect x="184" y="20" width="64" height="19" rx="9" fill={CORAL} stroke="#c23f46" strokeWidth="1.500" /><path d="M206 21v17M224 21v17" stroke="#c23f46" />{engraved(216, 16, 8, 'VOLUME')}
        {Array.from({ length: 9 }, (_, i) => <rect key={i} x={371 + i * 18.200} y="14" width="8" height="22" rx="3" fill="#1d1213" />)}
        <path d="M546 34a6 6 0 1 1 12 0M546 33v5M558 33v5" fill="none" stroke="#c23f46" strokeWidth="1.600" /><circle cx="572" cy="28" r="13" fill="#262122" /><circle cx="572" cy="28" r="8" fill="#6e6a68" /><circle cx="572" cy="28" r="6.500" fill="#050505" />
        <path d="M608 10h100v20q0 8-8 8h-84q-8 0-8-8Z" fill={CORAL} stroke="#c23f46" strokeWidth="1.500" />{engraved(658, 28, 9, 'GAME CARD')}<Hole x={730 - 14} y={28} r={4} />
      </g>
    ),
    bottom: (
      <g>
        <rect x="80" y="8" width="672" height="34" fill={EDGE} /><path d="M80 11H752" stroke="#c23f46" /><path d="M56 11h88l-4 6H60ZM684 11h96l-4 6H688Z" fill="#1d1213" />
        <Hole x={355} y={29} r={5} /><Hole x={472} y={29} r={5} /><UsbC x={413} y={29} w={38} h={13} /><rect x="394" y="46" width="36" height="10" fill="#c23f46" opacity=".55" />
        <path d="M694 48V28q0-6 6-6h64q6 0 6 6v20" fill="#e2545a" stroke="#b83c43" strokeWidth="1.500" />
      </g>
    ),
    left: <g><rect x="12" y="90" width="32" height="186" fill={EDGE} /><path d="M42.500 90V276" stroke="#c9444b" /></g>,
    right: <g><rect x="12" y="90" width="32" height="186" fill={EDGE} /><path d="M13.500 90V276" stroke="#c9444b" /></g>,
  },
  views: { front: 'front', back: 'back', top: 'top', bottom: 'bottom', left: 'left', right: 'right' },
};
