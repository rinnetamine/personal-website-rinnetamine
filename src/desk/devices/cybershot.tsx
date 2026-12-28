import { Ce, Bin, Hole, Screen, Sony, T } from '../art';
import { Layer } from '../parts';
import { inset, type Device } from '../solidbody';

const W = 360, H = 226, D = 70;
const BODY = 'M8 2H334Q360 4 360 40V190Q360 222 334 224H8Q0 224 0 214V12Q0 2 8 2Z';

const Metal = () => (
  <defs>
    <linearGradient id="cy-body" x1="0" x2="1"><stop offset="0" stopColor="#b9bdc0" /><stop offset=".1" stopColor="#cdd1d3" /><stop offset=".72" stopColor="#c6cacc" /><stop offset=".9" stopColor="#f4f6f6" /><stop offset=".95" stopColor="#b4b8bb" /><stop offset="1" stopColor="#7d8285" /></linearGradient>
    <linearGradient id="cy-cover" x1="0" x2="1" y2=".25"><stop offset="0" stopColor="#b3b7ba" /><stop offset=".35" stopColor="#d9dcdd" /><stop offset=".55" stopColor="#c0c4c6" /><stop offset=".86" stopColor="#d2d5d7" /><stop offset=".94" stopColor="#fafbfb" /><stop offset="1" stopColor="#a4a9ac" /></linearGradient>
    <pattern id="cy-brush" width="90" height="7" patternUnits="userSpaceOnUse"><path d="M0 .5H60M20 2H90M0 3.500H38M50 4.500H90M10 6H80" stroke="#fff" strokeOpacity=".28" strokeWidth=".6" /><path d="M0 1.300H80M30 5.200H70M0 6.600H40" stroke="#5c6266" strokeOpacity=".22" strokeWidth=".6" /></pattern>
    <linearGradient id="cy-black" x1="0" x2="1"><stop offset="0" stopColor="#08090a" /><stop offset=".4" stopColor="#54585c" /><stop offset=".55" stopColor="#16181a" /><stop offset="1" stopColor="#050506" /></linearGradient>
  </defs>
);

const Front = () => (
  <>
    <Metal />
    <path d={BODY} fill="url(#cy-body)" /><path d="M8 2H334Q360 4 360 40" fill="none" stroke="#fff" strokeOpacity=".6" />
    <path d="M8 2H24V224H8Q0 224 0 214V12Q0 2 8 2Z" fill="url(#cy-black)" /><path d="M25 3V223" stroke="#7a7f82" />
    <path d="M26 216H336" stroke="#8c9194" strokeOpacity=".5" />
    <g fill="none" stroke="#2b2e30" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" transform="translate(44 187) scale(.98)">
      <path d="M17 2H7Q1 2 1 8T7 14H17M21 6V11Q21 14 24 14H30M31 6V15Q31 19 27 19H23M36 0V14H43Q46 14 46 11V9Q46 6 43 6H36M61 10H51M61 10V9Q61 6 58 6H54Q51 6 51 9V11Q51 14 54 14H60M66 14V9Q66 6 69 6H73M77 9H81M95 6H88Q85 6 85 8T88 10H92Q95 10 95 12T92 14H85M100 0V14M100 6H107Q110 6 110 9V14M115 9Q115 6 118 6H122Q125 6 125 9V11Q125 14 122 14H118Q115 14 115 11ZM131 1V11Q131 14 134 14H138M128 6H138" />
    </g>
  </>
);

/** The brushed cover, closed. It slides down to wake the camera. */
const Cover = () => (
  <>
    {[2, 5, 8].map((z) => <Layer key={z} z={D + z} x={26} y={2} w={328} h={132}><path d="M27 3H346Q350 3 350 9L344 128Q343 133 337 133L27 126Z" fill="#878c8f" /></Layer>)}
    <Layer z={D + 11} x={26} y={2} w={328} h={132}>
      <path d="M27 3H346Q350 3 350 9L344 128Q343 133 337 133L27 126Z" fill="url(#cy-cover)" /><path d="M27 3H346Q350 3 350 9L344 128Q343 133 337 133L27 126Z" fill="url(#cy-brush)" /><path d="M27 125L337 132" stroke="#fff" strokeOpacity=".8" />
      <Sony x={232.600} y={76.700} s={18} fill="#8d9295" /><Sony x={232} y={76} s={18} fill="#e9ebec" />
    </Layer>
  </>
);

function album(g: CanvasRenderingContext2D) {
  // Playback after switching off with the cover shut: a photo of the desk under the lamp.
  g.fillStyle = '#6d7f8a'; g.fillRect(0, 0, 320, 180);
  const light = g.createRadialGradient(90, 40, 8, 90, 40, 230);
  light.addColorStop(0, '#fff4dc'); light.addColorStop(0.35, '#b6bfc0'); light.addColorStop(1, '#2f3a44');
  g.fillStyle = light; g.fillRect(0, 0, 320, 180);
  g.fillStyle = '#1c2328'; g.beginPath(); g.ellipse(88, 34, 46, 38, 0, 0, 7); g.fill();
  g.fillStyle = '#12161a'; g.fillRect(150, 62, 58, 100); g.fillStyle = '#7e8a78'; g.fillRect(157, 80, 44, 20);
  g.fillStyle = '#e9e6de'; for (let i = 0; i < 16; i++) g.fillRect(157 + (i % 4) * 11, 110 + (i >> 2) * 12, 7, 7);
  g.fillStyle = '#e8686a'; g.fillRect(228, 100, 84, 40); g.fillStyle = '#20191a'; g.fillRect(243, 105, 54, 30);
  // its touch keys
  g.font = '600 10px Inter, sans-serif'; g.textBaseline = 'middle';
  const key = (x: number, y: number, w: number, text: string) => { g.fillStyle = 'rgba(20,24,28,.62)'; g.beginPath(); g.roundRect(x, y, w, 20, 5); g.fill(); g.strokeStyle = 'rgba(255,255,255,.55)'; g.stroke(); g.fillStyle = '#fff'; g.textAlign = 'center'; g.fillText(text, x + w / 2, y + 10.5); };
  key(5, 5, 42, 'HOME'); key(5, 155, 42, 'MENU'); key(271, 155, 44, 'SLIDE');
  g.fillStyle = '#fff'; g.textAlign = 'right'; g.fillText('8M  1/1', 314, 14); g.textAlign = 'center'; g.fillText('101-0001', 160, 166);
  g.beginPath(); g.moveTo(12, 84); g.lineTo(5, 90); g.lineTo(12, 96); g.moveTo(308, 84); g.lineTo(315, 90); g.lineTo(308, 96); g.fill();
}

const Back = () => (
  <>
    <Metal />
    <path d={BODY} fill="#c3c7c9" transform={`translate(${W} 0) scale(-1 1)`} />
    <path d="M12 26H296Q302 26 304 32V196L288 224" fill="none" stroke="#9ba0a3" /><path d="M0 200H292L304 186V20H360V200Q356 224 334 224H20Q2 220 0 206Z" fill="#aeb3b6" opacity=".55" /><path d="M304 16V188" stroke="#fff" strokeOpacity=".7" />
    <Sony x={36} y={15} s={10} fill="#4b5053" /><T x={196} y={14} s={6.400} fill="#565b5e">Super SteadyShot  DSC-T70</T>
    <rect x="13" y="25" width="283" height="166" rx="5" fill="#e4e6e7" /><rect x="15" y="27" width="279" height="162" rx="3" fill="#0b0b0d" />
    {/* thumb rest */}
    <rect x="316" y="36" width="35" height="98" rx="9" fill="#dfe2e3" stroke="#8e9396" /><g fill="#9ba0a3">{Array.from({ length: 18 }, (_, i) => <circle key={i} cx={334 + (i % 2) * 8} cy={48 + (i >> 1) * 6} r="1.500" />)}</g><rect x="333" y="107" width="10" height="20" rx="5" fill="#16181a" stroke="#fff" strokeOpacity=".7" />
  </>
);

const Top = () => (
  <g>
    <rect x="26" y="0" width="306" height={D} fill="#c6cacc" /><rect x="26" y="0" width="306" height="20" fill="#aeb3b6" /><path d="M26 20.500H332M26 52H332" stroke="#8b9093" /><rect x="26" y="52" width="306" height="18" fill="#d5d8da" />
    <rect x="0" y="4" width="25" height="60" fill="#121315" />
    {/* power, play, shutter, zoom */}
    <T x={150} y={18} s={6} a="middle" fill="#44494c">ON/OFF</T><circle cx="150" cy="36" r="6.500" fill="#dfe2e3" stroke="#7b8083" /><circle cx="150" cy="36" r="2" fill="#4cc06a" />
    <rect x="178" y="30" width="22" height="12" rx="6" fill="#dfe2e3" stroke="#7b8083" /><path d="M186.500 33v6l5-3Z" fill="#3a3f42" />
    <rect x="224" y="26" width="46" height="20" rx="10" fill="#eceeef" stroke="#777c7f" /><path d="M232 30h30" stroke="#fff" strokeWidth="2" />
    <T x={287} y={18} s={6.500} a="middle" fill="#44494c">W</T><T x={313} y={18} s={6.500} a="middle" fill="#44494c">T</T><rect x="282" y="26" width="38" height="20" rx="5" fill="#a9aeb1" stroke="#777c7f" />{Array.from({ length: 7 }, (_, i) => <path key={i} d={`M${287 + i * 4.600} 29v14`} stroke="#eff1f1" strokeWidth="1.600" />)}
  </g>
);

const Bottom = () => (
  <g>
    <rect x="26" y="0" width="306" height={D} fill="#a7acaf" /><rect x="26" y="0" width="306" height="15" fill="#c9cdcf" /><path d="M26 15.500H332" stroke="#6e7376" />
    <rect x="34" y="20" width="134" height="40" rx="3" fill="#bfc3c5" stroke="#6e7376" /><rect x="142" y="22" width="24" height="36" rx="2" fill="#d6d9da" stroke="#8a8f92" /><path d="M150 40h9M156 37l3.500 3-3.500 3" stroke="#54595c" fill="none" />
    <T x={42} y={36} s={6} fill="#5c6164">MEMORY STICK DUO</T><T x={42} y={50} s={6} fill="#5c6164">NP-BD1 / FD1</T><path d="M105 44h26v7h-26zM131 46h3v3h-3" fill="none" stroke="#5c6164" />
    <rect x="172" y="18" width="34" height="44" rx="14" fill="#7f8487" /><Hole x={190} y={40} r={10} /><circle cx="190" cy="40" r="7.500" fill="none" stroke="#6b7073" strokeWidth="1.500" />
    <rect x="232" y="20" width="56" height="15" rx="2" fill="#15171a" /><path d="M236 32h48" stroke="#c9ad5e" strokeWidth="3" strokeDasharray="1.800 1.800" />
    <g fill="#4a4f52">{[222, 222].map((x, i) => <circle key={i} cx={x} cy={26 + i * 22} r="2" />)}</g>
    <Ce x={210} y={46} k={0.8} c="#565b5e" /><Bin x={244} y={45} k={0.9} c="#565b5e" bar /><g fill="#26292b">{[0, 1, 2, 3, 4].map((i) => <circle key={i} cx={296 + i * 6} cy="50" r="1.700" />)}</g>
  </g>
);

const cuts = ([[0, 8, '#8f9497'], [4, 3, '#a1a6a9'], [9, 0, '#abb0b3'], [18, 0, '#a6abae'], [27, 0, '#a6abae'], [36, 0, '#7f8487'], [38, 0, '#b3b8ba'], [47, 0, '#b3b8ba'], [56, 0, '#b8bdbf'], [63, 1, '#c0c4c6'], [67, 4, '#cbcfd1']] as const)
  .map(([z, by, fill]) => ({ z, art: <>{inset(BODY, W, H, by, fill)}{z > 6 && z < 66 && <path d="M8 2H24V224H8Q0 224 0 214V12Q0 2 8 2Z" fill="#101113" />}</> }));

export const cybershot: Device = {
  id: 'cybershot', name: 'Cyber-shot', w: W, h: H, d: D, outline: BODY, cuts,
  front: <g transform="translate(2 2) scale(.989 .983)"><Front /></g>,
  raised: <Cover />,
  back: <Back />, rim: 7,
  raisedBack: <Screen device="cybershot" x={21} y={31} z={1.400} w={267} h={154} pw={640} ph={360} draw={scaled(album, 2)} />,
  edges: {
    top: <Top />, bottom: <Bottom />,
    left: <g><rect y="2" width={D} height="221" fill="url(#cy-black)" /><path d="M20 2V223M50 2V223" stroke="#000" strokeOpacity=".6" /></g>,
    right: <g><rect y="42" width={D} height="146" fill="#b4b9bb" /><path d="M34 42V188" stroke="#7d8285" /><rect x="54" y="40" width="12" height="94" rx="4" fill="#dfe2e3" stroke="#8e9396" /></g>,
  },
  views: { front: 'front', back: 'screen', top: 'top', bottom: 'bottom', left: 'left', right: 'right' },
};

/** Lets a screen be drawn in simple units and shown sharper. */
function scaled(draw: (g: CanvasRenderingContext2D, t: number) => void, k: number) {
  return (g: CanvasRenderingContext2D, t: number) => { g.scale(k, k); draw(g, t); };
}
