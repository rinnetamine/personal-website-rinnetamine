import { useState } from 'react';
import { Bin, Ce, Hole, Phillips, Screen, Sony, T } from '../art';
import { Layer, useDesk } from '../parts';
import { Edge, type Device } from '../solidbody';

// Lens up, battery down, seen from the camera's top. The screen swings out to the left.
const W = 584, H = 612, D = 264;
const AXIS = { x: 420, z: 132 };
const PLUM = '#2a1c24', BLACK = '#17141a';
const L = 320, R = 520, END = 571;

/** Fisheye, its neck and the filter ring: distance from the front glass, radius. */
const LENS: [number, number][] = [[0, 124], [5, 132], [20, 132], [26, 126], [40, 104], [56, 88], [68, 76], [96, 76], [98, 80], [122, 80], [124, 74], [146, 74]];
const lensCut = (z: number) => {
  const half = (r: number) => Math.sqrt(Math.max(0, r * r - (z - AXIS.z) ** 2));
  const inside = LENS.filter(([, r]) => half(r) > 0);
  if (!inside.length) return null;
  const side = (s: 1 | -1) => inside.map(([y, r]) => `${AXIS.x + s * half(r)} ${y}`);
  return <path d={`M${side(-1).join('L')}L${side(1).reverse().join('L')}Z`} fill="#1a1a1d" stroke="#2c2c31" strokeWidth=".8" />;
};
/** Left and right wall of the body at height z: flat sides, rounded shoulders. */
const walls = (z: number): [number, number] => {
  const top = Math.max(0, z - 176) / 88, low = Math.max(0, 12 - z);
  return [L + 26 * top ** 2.200 + low, R - 40 * top ** 1.900 - low];
};
const bodyCut = (z: number, fill: string) => {
  const [l, r] = walls(z);
  return <path d={`M${l + 14} 138H${r - 14}Q${r} 142 ${r} 164V${END - 12}Q${r} ${END} ${r - 12} ${END}H${l + 8}Q${l} ${END} ${l} ${END - 8}V160Q${l} 142 ${l + 14} 138Z`} fill={fill} stroke="#fff" strokeOpacity=".05" />;
};
const tone = (z: number) => (z > 236 ? '#4c3742' : z > 200 ? '#3c2b34' : z > 160 ? '#31222e' : z < 20 ? '#1b171b' : PLUM);

const cuts = Array.from({ length: 27 }, (_, i) => {
  const z = i * 9.900;
  return {
    z,
    art: (
      <>
        {lensCut(z)}
        {z > 28 && z < 148 && <path d="M516 196C566 214 580 260 580 318S566 424 516 446V424Q548 402 550 318T516 220Z" fill={z < 48 || z > 128 ? '#2b2a2c' : '#8f8d8a'} />}
        {bodyCut(z, tone(z))}
        {z > 2 && z < 206 && <path d={`M352 ${END - 4}H484V600Q484 612 472 612H364Q352 612 352 600Z`} fill="#2b2d33" stroke="#3f424a" strokeWidth=".8" />}
      </>
    ),
  };
});

function Front() {
  const [l, r] = walls(D);
  return (
    <>
      <defs>
        <linearGradient id="cam-top" x1="0" x2="1"><stop offset="0" stopColor="#2b1d25" /><stop offset=".3" stopColor="#4e3945" /><stop offset=".62" stopColor="#644d59" /><stop offset="1" stopColor="#31222b" /></linearGradient>
        <linearGradient id="cam-chrome" x1="0" x2="1"><stop offset="0" stopColor="#55565a" /><stop offset=".4" stopColor="#f1f2f3" /><stop offset=".6" stopColor="#a9abaf" /><stop offset="1" stopColor="#4a4b4f" /></linearGradient>
        <radialGradient id="cam-dish" cx=".5" cy=".3" r=".8"><stop offset="0" stopColor="#e9eaec" /><stop offset=".35" stopColor="#5a5b60" /><stop offset="1" stopColor="#141317" /></radialGradient>
      </defs>
      <path d={`M${l + 8} 140H${r - 8}Q${r} 144 ${r} 164V${END - 12}Q${r} ${END} ${r - 12} ${END}H${l + 8}Q${l} ${END} ${l} ${END - 8}V160Q${l} 144 ${l + 8} 140Z`} fill="url(#cam-top)" />
      <rect x={l} y="139" width={r - l} height="12" fill="url(#cam-chrome)" />
      <rect x="368" y="160" width="96" height="102" rx="4" fill="#412f39" stroke="#1e1419" strokeWidth="2" /><path d="M402 161h28l-3 5h-22Z" fill="#1e151b" />
      {/* flash mark */}
      <path d="M424 196l-14 18h9l-6 16 15-20h-9Z" fill="none" stroke="#cbbcc4" strokeWidth="1.600" />
      <path d={`M${l} 272H${r}M${l} 278H${r}`} stroke="#1d1419" strokeWidth="2.500" />
      <T x={420} y={292} s={9.600} a="middle" fill="#e6dce1">5.1ch SURROUND MIC</T>
      <T x={430} y={352} s={17} a="middle" fill="#e6dce1">GPS</T><g fill="none" stroke="#e6dce1" strokeWidth="1.500"><path d="M394 340l5 5 4-4-5-5ZM386 348l5 5 4-4-5-5ZM402 356l5 5 4-4-5-5Z" /></g>
      <T x={l + 7} y={160} s={12.500} r={90} sx={1.160} fill="#e6dce1">Exmor R</T><T x={l + 7} y={290} s={10.500} r={90} fill="#e6dce1">Optical SteadyShot</T>
      <path d="M382 372H456Q466 372 466 382V566H372V382Q372 372 382 372Z" fill={BLACK} /><path d="M384 376H454V414Q419 452 384 414Z" fill="url(#cam-dish)" />
      <T x={381} y={512} s={12} a="middle" fill="#e6dce1">W</T><T x={458} y={512} s={12} a="middle" fill="#e6dce1">T</T>
      <rect x="392" y="518" width="56" height="13" rx="6" fill="#2e2a30" stroke="#8f8a90" /><T x={420} y={543} s={9.500} a="middle" fill="#e6dce1">PHOTO</T><rect x="392" y="547" width="56" height="10" rx="4" fill="#2e2a30" stroke="#8f8a90" /><T x={420} y={566} s={7.500} a="middle" fill="#e6dce1">MODE</T>
    </>
  );
}

const Lever = () => (
  <>
    {[4, 9].map((z) => <Layer key={z} z={D + z} x={390} y={448} w={60} h={54}><rect x="393" y="451" width="54" height="48" rx="6" fill="#3a383d" /></Layer>)}
    <Layer z={D + 14} x={390} y={448} w={60} h={54}><rect x="393" y="451" width="54" height="48" rx="6" fill="url(#cam-chrome)" /><path d="M402 454v42M408 454v42M414 454v42M420 454v42M426 454v42M432 454v42M438 454v42" stroke="#6b6c71" strokeWidth="2.400" /></Layer>
  </>
);

/** Standby picture through the fisheye: the desk, bent into a circle. */
function standby(g: CanvasRenderingContext2D, t: number) {
  g.fillStyle = '#000'; g.fillRect(0, 0, 480, 270);
  const sway = Math.sin(t * 0.7) * 3;
  g.save(); g.beginPath(); g.arc(240, 135, 150, 0, 7); g.clip();
  const room = g.createRadialGradient(170 + sway, 60, 6, 240, 135, 170); room.addColorStop(0, '#fff6dd'); room.addColorStop(0.25, '#c9d3d2'); room.addColorStop(0.75, '#6d8490'); room.addColorStop(1, '#131a20'); g.fillStyle = room; g.fillRect(80, 0, 320, 270);
  g.strokeStyle = 'rgba(20,30,40,.25)'; g.lineWidth = 2; for (let i = -3; i < 4; i++) { g.beginPath(); g.moveTo(240 + i * 34 + sway, -10); g.quadraticCurveTo(240 + i * 62 + sway, 135, 240 + i * 34 + sway, 280); g.stroke(); }
  g.fillStyle = '#1f2328'; g.save(); g.translate(282 + sway, 140); g.rotate(0.2); g.beginPath(); g.roundRect(-24, -52, 48, 104, 10); g.fill(); g.fillStyle = '#aeb9a8'; g.fillRect(-17, -28, 34, 18); g.fillStyle = '#f0833a'; g.fillRect(-17, -2, 8, 8); g.fillStyle = '#eee'; for (let i = 0; i < 12; i++) g.fillRect(-17 + (i % 4) * 9, 10 + (i >> 2) * 11, 6, 6); g.restore();
  g.fillStyle = '#e8686a'; g.save(); g.translate(180 + sway, 196); g.rotate(-0.15); g.beginPath(); g.roundRect(-58, -22, 116, 44, 18); g.fill(); g.fillStyle = '#231a1c'; g.fillRect(-34, -16, 68, 32); g.restore();
  g.fillStyle = '#24282c'; g.beginPath(); g.ellipse(168 + sway, 58, 34, 26, -0.4, 0, 7); g.fill();
  g.restore();
  g.strokeStyle = 'rgba(255,255,255,.7)'; g.lineWidth = 1; g.beginPath(); for (const x of [160, 320]) { g.moveTo(x, 0); g.lineTo(x, 270); } for (const y of [90, 180]) { g.moveTo(0, y); g.lineTo(480, y); } g.stroke();
  const tag = (x: number, y: number, w: number, h: number) => { g.fillStyle = 'rgba(20,24,34,.75)'; g.strokeStyle = 'rgba(255,255,255,.7)'; g.beginPath(); g.roundRect(x, y, w, h, 4); g.fill(); g.stroke(); };
  g.font = '600 15px Inter, sans-serif'; g.textBaseline = 'middle'; g.textAlign = 'left';
  tag(8, 8, 58, 28); g.fillStyle = '#fff'; g.fillText('MENU', 14, 23); tag(8, 234, 34, 28); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(20, 241); g.lineTo(32, 248); g.lineTo(20, 255); g.fill();
  tag(220, 119, 40, 32); g.strokeStyle = '#fff'; g.lineWidth = 2; g.strokeRect(230, 126, 20, 18); g.fillStyle = '#fff'; for (let i = 0; i < 4; i++) { g.fillRect(225, 125 + i * 5.500, 3, 3); g.fillRect(252, 125 + i * 5.500, 3, 3); }
  g.fillText('STBY', 218, 20); g.textAlign = 'right'; g.fillText('119 min', 440, 20); g.lineWidth = 1.500; g.strokeRect(448, 13, 21, 11); g.fillRect(450, 15, 14, 7); g.fillText('5.1ch', 470, 224); g.fillText('HD FX', 470, 248);
}
const drawStandby = (g: CanvasRenderingContext2D, t: number) => { g.scale(2, 2); standby(g, t); };

const PANEL = 'M6 0H300Q310 2 310 12V208Q310 218 300 220H6Q-6 110 6 0Z';
const POSES = {
  up: 'translate3d(8px, 150px, 118px)',
  out: 'matrix3d(1,0,0,0, 0,0,-1,0, 0,1,0,0, 8,150,240,1)',
  shut: 'matrix3d(0,-1,0,0, 0,0,-1,0, 1,0,0,0, 283,462,240,1)',
};
/** Folds against the body when the camera's left side is shown, so both faces can be seen. */
function Lcd() {
  const held = useDesk((s) => s.held === 'camcorder');
  const side = useDesk((s) => s.held === 'camcorder' && s.view === 'left');
  const [open, setOpen] = useState(false);
  return (
    <div className="cam-lcd" style={{ transform: side ? POSES[open ? 'out' : 'shut'] : POSES.up }}>
      {(held ? [0, 5, 10, 15, 20, 25, 29, 33] : [0, 11, 22, 33]).map((z) => <Layer key={z} z={z} w={310} h={220}><path d={PANEL} fill={z === 0 ? PLUM : '#1c181c'} stroke="#4a3a44" strokeWidth=".8" /></Layer>)}
      <Layer z={34} w={310} h={220}><path d={PANEL} fill="#151216" stroke="#37303a" /><rect x="21" y="25" width="262" height="162" fill="#040405" /><g fill="#2f2932">{Array.from({ length: 22 }, (_, i) => <circle key={i} cx={36 + (i >> 1) * 8} cy={204 + (i % 2) * 6} r="1.600" />)}</g></Layer>
      <Screen device="camcorder" x={24} y={31} z={35} w={256} h={150} pw={960} ph={540} draw={drawStandby} />
      {held && <Edge w={34} h={220} at="translate3d(-2px, 0, 0) rotateY(-90deg)"><path d="M0 2H34V218H0Z" fill="#2a1d25" /><path d="M24 2V218" stroke="#0f0b0e" strokeWidth="2" /></Edge>}
      {held && (
        <svg className="layer mat" width="310" height="220" viewBox="0 0 310 220" style={{ transform: 'translate3d(310px, 0, -.6px) rotateY(180deg)', transformOrigin: '0 0' }} aria-hidden="true">
          <defs><linearGradient id="cam-lid" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#1f151b" /><stop offset=".55" stopColor="#41303a" /><stop offset="1" stopColor="#2a1d24" /></linearGradient></defs>
          <path d="M10 0H304Q316 110 304 220H10Q0 218 0 208V12Q0 2 10 0Z" fill="url(#cam-lid)" /><path d="M10 214H304" stroke="#8b7080" strokeOpacity=".6" />
          <Sony x={196} y={24} s={23} fill="#f1eef0" />
          <g stroke="#cfc6cb" strokeWidth="2.600" fill="none"><path d="M16 60v28M36 60v28M16 74h20M46 60h12q10 0 10 14t-10 14H46Z" /></g><T x={18} y={106} s={11} fill="#d9d0d5">AVCHD</T>
          <g transform="translate(168 148)" fill="none" stroke="#d6cfd3" strokeWidth="2.200"><path d="M2 14L6 0M16 14L20 0M4 7H18M22 14L32 0 34 14M26 9H34M40 14L44 0 56 14 60 0M64 0H74Q82 0 80 7T70 14H60M84 0L88 8 98 0M88 8L86 14M96 0L100 14 112 0M126 0H114Q109 0 108 7T113 14H123M126 14L136 0 138 14M130 9H138M142 14L146 0 152 8 162 0 158 14" transform="scale(.82 1)" /></g>
          <T x={112} y={193} s={11} fill="#e6dfe3">HDR-CX360</T><T x={186} y={194} s={20} fill="#f1eef0">7.1</T><T x={217} y={186} s={10} sx={1.050} fill="#f1eef0">MEGA PIXELS</T><T x={217} y={195} s={6.600} fill="#d6cfd3">STILL IMAGE RECORDING</T>
        </svg>
      )}
      {side && <button type="button" className="cam-fold" aria-pressed={open} aria-label={open ? 'close the screen' : 'swing the screen out'} onClick={() => setOpen(!open)} />}
    </div>
  );
}

/** Side faces are drawn as the camera stands: its top is up, u runs along the body from the lens. */
const LeftFace = () => (
  <g transform="matrix(0 1 -1 0 264 0)">
    <path d={`M146 40H${END}V250H146Z`} fill="#1f1b1f" /><path d={`M146 40H${END}`} stroke="#5e4452" strokeWidth="3" /><circle cx="226" cy="132" r="84" fill="none" stroke="#38313a" strokeWidth="2" /><circle cx="226" cy="132" r="76" fill="none" stroke="#121013" strokeWidth="2" />
    <rect x="150" y="60" width="28" height="22" rx="4" fill="#2b262c" /><T x={164} y={78} s={17} f="slab" a="middle" fill="#d9d4d8">G</T>
    <g fill="#d9d4d8"><rect x="318" y="54" width="84" height="74" fill="#2a252b" stroke="#48404a" /><T x={330} y={68} s={9}>POWER</T><circle cx="342" cy="80" r="7" fill="#121013" stroke="#5a525c" /><rect x="372" y="60" width="14" height="10" rx="2" fill="none" stroke="#d9d4d8" /><path d="M377 62v6l5-3Z" /><rect x="368" y="75" width="22" height="11" rx="5" fill="#121013" stroke="#5a525c" /><T x={362} y={104} s={9}>LIGHT</T><circle cx="374" cy="115" r="7" fill="#121013" stroke="#5a525c" /></g>
    <g fill="#8e868e"><T x={320} y={164} s={11}>DOLBY</T><path d="M308 156h9v8h-9Z" /><T x={320} y={174} s={6}>DIGITAL 5.1 CREATOR</T><T x={314} y={200} s={12}>S-master</T></g>
    <rect x="408" y="62" width="112" height="166" rx="4" fill="#161316" stroke="#38313a" />{/* ports */}
    <circle cx="448" cy="88" r="12" fill="#1c9455" /><circle cx="448" cy="88" r="8" fill="#050505" /><path d="M424 91a5 5 0 1 1 10 0M424 89v5M434 89v5" fill="none" stroke="#a59da5" strokeWidth="1.300" />
    <circle cx="448" cy="128" r="12" fill="#cf3a3a" /><circle cx="448" cy="128" r="8" fill="#050505" /><T x={467} y={125} s={6.500} fill="#a59da5">MIC</T><T x={467} y={133} s={5} fill="#a59da5">PLUG IN POWER</T>
    <path d="M438 150h18l3 5v24l-3 5h-18Z" fill="#070707" stroke="#c9c6bb" strokeWidth="1.800" /><T x={467} y={170} s={6.500} fill="#a59da5">HDMI OUT</T><path d="M438 196h16l5 5v12l-5 5h-16Z" fill="#070707" stroke="#c9c6bb" strokeWidth="1.800" /><path d="M446 201v12" stroke="#c9c6bb" strokeWidth="3" /><T x={467} y={210} s={6.500} fill="#a59da5">USB</T>
    <T x={530} y={92} s={7} fill="#a59da5">RESET</T><Hole x={526} y={90} r={2.500} /><Phillips x={546} y={112} r={7} c="#8d8a90" /><circle cx="540" cy="150" r="9" fill="none" stroke="#38313a" /><Phillips x={540} y={206} r={7} c="#8d8a90" />
  </g>
);
const RightFace = () => (
  <g transform="matrix(0 -1 1 0 0 612)">
    <defs><linearGradient id="cam-right" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#4d3842" /><stop offset=".3" stopColor="#2d1e27" /><stop offset="1" stopColor="#1e1419" /></linearGradient></defs>
    <path d="M41 66H466V252H41Z" fill="url(#cam-right)" /><path d="M41 74H466" stroke="#1d1419" strokeWidth="2" /><path d="M338 66V74M345 66V74" stroke="#d7d8da" strokeWidth="2" />
    <T x={92} y={86} s={11} a="end" fill="#ece5e9">START/</T><T x={92} y={97} s={11} a="end" fill="#ece5e9">STOP</T><rect x="46" y="101" width="50" height="50" rx="5" fill="#1a1418" /><rect x="50" y="105" width="38" height="42" rx="4" fill="url(#cam-chrome)" /><rect x="51" y="106" width="36" height="40" rx="4" fill="#8d7b80" />
    <rect x="132" y="80" width="54" height="74" rx="3" fill="#30212a" stroke="#1a1217" strokeWidth="2" /><T x={138} y={106} s={11.500} fill="#ece5e9">DC IN</T><path d="M140 114l7 5-7 5" stroke="#1a1217" fill="none" strokeWidth="2" /><T x={138} y={146} s={11.500} fill="#ece5e9">A/V R</T>
    <T x={330} y={118} s={17} a="middle" fill="#8a7680">SD</T><T x={330} y={126} s={6} a="middle" fill="#8a7680">SDHC SDXC</T><g fill="none" stroke="#8a7680" strokeWidth="2"><ellipse cx="382" cy="114" rx="22" ry="9" /><path d="M364 118l10-10 8 9 8-9 10 10" /></g>
    <rect x="410" y="82" width="54" height="56" rx="8" fill="#120d11" /><T x={437} y={109} s={22} a="middle" fill="#ece5e9">17x</T><T x={437} y={120} s={8} a="middle" fill="#ece5e9">EXTENDED</T><T x={437} y={129} s={8} a="middle" fill="#ece5e9">ZOOM</T>
  </g>
);
const Strap = () => (
  <g transform="matrix(0 -1 1 0 42 612)">
    <defs><pattern id="cam-felt" width="5" height="4" patternUnits="userSpaceOnUse"><rect width="5" height="4" fill="#8f8d8a" /><path d="M0 1h3M2 3h3" stroke="#b3b1ad" strokeWidth="1" /><path d="M3 .5h2M0 2.500h2" stroke="#6b6967" strokeWidth=".9" /></pattern></defs>
    <path d="M166 92L214 82Q300 72 374 82L416 94V180L382 192Q300 204 208 192L166 184Z" fill="#232225" /><path d="M178 100Q300 82 404 100L402 176Q300 194 180 178Z" fill="url(#cam-felt)" /><path d="M186 106Q300 89 397 106L395 171Q300 187 188 172Z" fill="none" stroke="#5a5856" strokeDasharray="4 3" />
  </g>
);

/** The lens from the side. It closes the gaps between the cuts through it. */
const Barrel = () => (
  <g>
    <defs><linearGradient id="cam-barrel" x1="0" x2="1"><stop offset="0" stopColor="#060607" /><stop offset=".3" stopColor="#3c3c42" /><stop offset=".45" stopColor="#1b1b1e" /><stop offset="1" stopColor="#0a0a0b" /></linearGradient></defs>
    <path d={`M${LENS.map(([y, r]) => `${AXIS.z - r} ${y}`).join('L')}L${[...LENS].reverse().map(([y, r]) => `${AXIS.z + r} ${y}`).join('L')}Z`} fill="url(#cam-barrel)" />
    <path d={`M${AXIS.z - 131} 13H${AXIS.z + 131}M${AXIS.z - 132} 20H${AXIS.z + 132}M${AXIS.z - 76} 82H${AXIS.z + 76}M${AXIS.z - 80} 98H${AXIS.z + 80}M${AXIS.z - 80} 110H${AXIS.z + 80}M${AXIS.z - 80} 122H${AXIS.z + 80}`} stroke="#4c4c53" strokeWidth="1.500" />
    <T x={AXIS.z} y={94} s={8} a="middle" fill="#d9d9dc">NANO-C Series  UV  HMC  37mm</T>
  </g>
);

/** Seen from behind: the body's end with the mode keys, then the battery that stands out from it. */
const BackFace = () => (
  <g>
    <path d="M322 256V70Q324 36 346 14Q352 6 366 4H468Q486 8 508 46Q520 66 520 96V244Q518 258 506 260H330Q322 260 322 256Z" fill="#271a22" /><path d="M322 74V256" stroke="#120d10" strokeWidth="2" />
    <path d="M380 4H452L448 40Q447 46 440 46H392Q385 46 384 40Z" fill="#131116" /><rect x="396" y="24" width="12" height="11" fill="none" stroke="#dcd8dc" strokeWidth="1.600" /><path d="M393 24v11M411 24v11" stroke="#dcd8dc" strokeWidth="2" strokeDasharray="1.800 1.500" /><path d="M424 26h4l2-3h5l2 3h4v10h-17Z" fill="#dcd8dc" /><circle cx="432.500" cy="30.500" r="2.800" fill="#131116" />
    <rect x="462" y="30" width="10" height="6" rx="1" fill="#e2b13c" /><T x={466} y={49} s={11} fill="#ece5e9">/CHG</T><path d="M463 39l-5 6h4l-3 6 6-7h-4Z" fill="#ece5e9" />
    <path d="M486 62H519M486 168H519" stroke="#120d10" strokeWidth="2" /><rect x="503" y="106" width="16" height="50" rx="4" fill="#150f13" stroke="#6d5a64" /><circle cx="511" cy="116" r="4" fill="#e2432f" />
  </g>
);
const Battery = () => (
  <g>
    <defs><linearGradient id="cam-cell" x1="0" x2="1"><stop offset="0" stopColor="#1f2126" /><stop offset=".12" stopColor="#363941" /><stop offset=".85" stopColor="#2b2d34" /><stop offset="1" stopColor="#1a1b20" /></linearGradient></defs>
    <rect x="352" y="60" width="132" height="201" rx="8" fill="url(#cam-cell)" /><path d="M358 62H478" stroke="#7d7f86" strokeOpacity=".7" />
    <T x={384} y={136} s={18} r={90} fill="#c3c2c4">ActiFORCE</T><rect x="404" y="90" width="30" height="140" rx="4" fill="#212329" stroke="#4a4d55" /><path d="M419 104l6 11h-12Z" fill="#c3c2c4" /><rect x="412" y="126" width="15" height="15" rx="5" fill="none" stroke="#c3c2c4" strokeWidth="1.800" /><T x={415} y={146} s={10.500} r={90} fill="#c3c2c4">InfoLITHIUM</T><rect x="410" y="209" width="18" height="17" rx="5" fill="#c3c2c4" /><T x={419} y={222.500} s={13} a="middle" fill="#212329">V</T>
  </g>
);
const Glass = () => (
  <g>
    <defs><radialGradient id="cam-glass" cx=".45" cy=".62" r=".62"><stop offset="0" stopColor="#3d4a55" /><stop offset=".25" stopColor="#1c2836" /><stop offset=".7" stopColor="#0d1524" /><stop offset="1" stopColor="#05080f" /></radialGradient></defs>
    <circle cx={AXIS.x} cy={AXIS.z} r="131" fill="#241f22" /><circle cx={AXIS.x} cy={AXIS.z} r="124" fill="none" stroke="#3d363a" strokeWidth="2" /><circle cx={AXIS.x} cy={AXIS.z} r="112" fill="url(#cam-glass)" stroke="#0a0a0c" strokeWidth="3" />
    <ellipse cx={AXIS.x - 18} cy={AXIS.z + 46} rx="52" ry="30" fill="#8fb0c4" opacity=".10" /><circle cx={AXIS.x + 6} cy={AXIS.z - 8} r="22" fill="#6f8b9d" opacity=".16" /><circle cx={AXIS.x + 8} cy={AXIS.z - 12} r="4" fill="#e8dcc4" opacity=".7" /><path d={`M${AXIS.x - 88} ${AXIS.z + 42}a98 98 0 0 0 72 54`} stroke="#b7cfe0" strokeOpacity=".22" strokeWidth="6" fill="none" />
  </g>
);

const Bottom = () => (
  <g transform="matrix(0 1 -1 0 264 0)">
    <path d={`M140 6H${END}V194H140Z`} fill="#1d191d" /><path d={`M160 0H${END}V28H160ZM160 158H${END}V198H160Z`} fill="#2d1e27" /><path d="M140 6H184V150L170 194H140Z" fill="#232025" /><g fill="#0c0b0d">{Array.from({ length: 60 }, (_, i) => <circle key={i} cx={146 + (i % 4) * 7 + (Math.floor(i / 4) % 2) * 3} cy={22 + Math.floor(i / 4) * 10} r="2.400" />)}</g>
    <rect x="222" y="54" width="92" height="84" fill="#322e33" /><g fill="#ddd8dc"><Sony x={228} y={67} s={11} fill="#ddd8dc" /><T x={228} y={77} s={6.500}>MODEL NO. HDR-CX360VE</T><T x={228} y={84} s={4.800}>DIGITAL HD VIDEO CAMERA RECORDER</T><T x={228} y={90} s={4.800}>7.2V PAL  MADE IN CHINA</T><T x={228} y={96} s={4.800}>SONY CORPORATION</T></g><Ce x={228} y={108} k={1.250} c="#ddd8dc" /><Bin x={276} y={104} k={1.350} c="#ddd8dc" bar />
    <Hole x={334} y={92} r={12} /><circle cx="386" cy="92" r="16" fill="url(#steel)" /><circle cx="386" cy="92" r="11" fill="#070707" />{[[188, 46], [394, 52], [386, 120], [430, 98], [188, 166], [394, 150]].map(([x, y]) => <Phillips key={`${x}${y}`} x={x} y={y} r={6} c="#77747a" />)}
    <rect x="444" y="60" width="66" height="100" rx="3" fill="#201c21" stroke="#433b44" strokeWidth="2" /><path d="M470 82h16M470 78v8M474 132h12v10h-12Z" stroke="#5a505b" strokeWidth="2" fill="none" /><rect x="480" y="30" width="22" height="16" rx="2" fill="#2f2a30" /><path d={`M${END - 2} 42H612V166H${END - 2}Z`} fill="#33363d" />
  </g>
);

function Sides() {
  return (
    <>
      <Edge w={D} h={H} at={`translate3d(${L - 2}px, 0, 0) rotateY(-90deg)`}><LeftFace /></Edge>
      <Edge w={D} h={H} at={`translate3d(${R + 2}px, 0, ${D}px) rotateY(90deg)`}><RightFace /></Edge>
      <Edge w={W} h={D} at={`translate3d(0, ${END + 2}px, ${D}px) rotateX(-90deg)`}><BackFace /></Edge>
      <Edge w={W} h={D} at={`translate3d(0, ${H + 2}px, ${D}px) rotateX(-90deg)`}><Battery /></Edge>
      <Edge w={W} h={D} at="translate3d(0, -2px, 0) rotateX(90deg)"><Glass /></Edge>
      <Edge side="left" w={D} h={H} at={`translate3d(${AXIS.x}px, 0, 0) rotateY(-90deg)`}><Barrel /></Edge>
      <Edge side="right" w={D} h={H} at={`translate3d(${AXIS.x}px, 0, ${D}px) rotateY(90deg)`}><Barrel /></Edge>
    </>
  );
}

export const camcorder: Device = {
  id: 'camcorder', name: 'camcorder', w: W, h: H, d: D, cuts,
  outline: `M288 0H552V24L496 70V140H508Q520 142 520 164V200C566 214 580 260 580 318S566 424 520 446V${END}H484V612H352V${END}H320V370H8V150H320V142H344V70L288 24Z`,
  front: <Front />, raised: <><Lever /><Lcd /></>, back: <Bottom />,
  faces: <Sides />, edges: { right: <Strap /> },
  views: { front: 'top', back: 'bottom', top: 'lens', bottom: 'battery', left: 'screen side', right: 'strap side' },
  rolls: { back: -90, top: 180, left: -90, right: 90 },
};
