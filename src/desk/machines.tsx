/** The small machine sunk into each board tile. All original drawings, 148 x 98. */
import type { ReactNode } from 'react';
import type { JobId, SchoolId } from './cv';
import { Layer, Screw } from './parts';

export const WELL = { w: 148, h: 98 };
const L = ({ z, glow, children }: { z: number; glow?: boolean; children: ReactNode }) => <Layer z={z} glow={glow} {...WELL}>{children}</Layer>;

function gear(cx: number, cy: number, r: number, teeth: number, depth = 5, turn = 0) {
  const pts: string[] = [];
  for (let i = 0; i < teeth; i++) {
    for (const [o, rad] of [[-0.28, r - depth], [-0.17, r], [0.17, r], [0.28, r - depth]]) {
      const a = ((i + o) / teeth) * Math.PI * 2 + turn;
      pts.push(`${(cx + Math.cos(a) * rad).toFixed(2)},${(cy + Math.sin(a) * rad).toFixed(2)}`);
    }
  }
  return `M${pts.join('L')}Z`;
}

const xs = [18, 40, 62, 84, 106, 128];
function PatchBay() {
  const cables = [['M18,34C18,74 62,20 62,74', '#f1f3f4'], ['M84,34C84,70 40,40 40,74', '#7f97ff'], ['M128,34C132,70 100,44 106,74', '#8b949b']];
  return (
    <>
      <L z={6}><rect x="4" y="16" width="140" height="74" rx="4" fill="url(#steel)" />
        {[34, 74].flatMap((y) => xs.map((x) => <g key={`${x}${y}`}><circle cx={x} cy={y} r="8" fill="#59626a" /><circle cx={x} cy={y} r="6.2" fill="#dfe4e7" /><circle cx={x} cy={y} r="4" fill="#0b0d0f" /></g>))}
      </L>
      <L z={6.5} glow>{xs.map((x, i) => <circle key={x} cx={x} cy="21" r="2.1" fill={[0, 3, 5].includes(i) ? '#ff5a1f' : '#6f777d'} />)}</L>
      <L z={7}><g transform="translate(-3 4)" fill="none" stroke="#0005" strokeWidth="5">{cables.map(([d]) => <path key={d} d={d} />)}</g></L>
      <L z={14}>{cables.map(([d, c]) => <g key={d} fill="none" strokeLinecap="round"><path d={d} stroke="#0006" strokeWidth="6" /><path d={d} stroke={c} strokeWidth="4.6" /><path d={d} stroke="#fff8" strokeWidth="1" transform="translate(-1 -1)" /></g>)}
        {[[18, 34], [84, 34], [128, 34], [62, 74], [40, 74], [106, 74]].map(([x, y]) => <circle key={`${x}${y}`} cx={x} cy={y} r="5.4" fill="#22272b" stroke="#5b646b" />)}
      </L>
    </>
  );
}

const nodes = [[16, 76], [40, 28], [66, 60], [92, 22], [104, 78], [134, 44]];
const lines = ['M16,76C24,50 26,36 40,28', 'M40,28C54,30 54,56 66,60', 'M66,60C76,60 78,26 92,22', 'M66,60C78,72 90,80 104,78', 'M92,22C112,20 116,44 134,44', 'M104,78C122,76 124,52 134,44'];
function FibreMap() {
  return (
    <>
      <L z={4}><g stroke="#ffffff14" strokeWidth=".7">{[...Array(9)].map((_, i) => <path key={i} d={`M${10 + i * 16},0V98`} />)}{[...Array(6)].map((_, i) => <path key={i} d={`M0,${9 + i * 16}H148`} />)}</g></L>
      <L z={7} glow><g fill="none" strokeLinecap="round">{lines.map((d) => <g key={d}><path d={d} stroke="#5f7dff" strokeOpacity=".45" strokeWidth="5" /><path d={d} stroke="#cfd9ff" strokeWidth="1.5" /></g>)}</g></L>
      <L z={11}>{nodes.map(([x, y], i) => <g key={x}><circle cx={x} cy={y} r={i === 2 ? 11 : 8} fill="url(#steel)" stroke="#5c656c" strokeWidth=".7" /><circle cx={x} cy={y} r={i === 2 ? 7 : 4.6} fill="#0d1220" /></g>)}</L>
      <L z={11.5} glow>{nodes.map(([x, y], i) => <circle key={x} cx={x} cy={y} r={i === 2 ? 3.6 : 2.2} fill="#eef2ff" />)}</L>
    </>
  );
}

function HourGear() {
  return (
    <>
      <L z={5}><path d={gear(108, 58, 31, 16, 6, 0.1)} fill="url(#gold)" stroke="#6b4a12" strokeWidth=".7" /><circle cx="108" cy="58" r="17" fill="none" stroke="#6b4a1299" /></L>
      <L z={9}><path d={gear(50, 48, 42, 22, 6)} fill="url(#steel)" stroke="#5c656c" strokeWidth=".7" /><circle cx="50" cy="48" r="31" fill="#f7f8f8" stroke="#8b949b" />
        {[...Array(12)].map((_, i) => <path key={i} d={i % 3 ? 'M50,20.5v4' : 'M50,20v7'} stroke="#15181a" strokeWidth={i % 3 ? 1.2 : 2.2} transform={`rotate(${i * 30} 50 48)`} />)}</L>
      <L z={13}><path d="M50,48V26" stroke="#15181a" strokeWidth="3" strokeLinecap="round" /><path d="M50,48L64,56" stroke="#15181a" strokeWidth="3.6" strokeLinecap="round" /><circle cx="50" cy="48" r="4" fill="url(#steel)" stroke="#555" strokeWidth=".6" />
        <circle cx="108" cy="58" r="13" fill="url(#gold)" stroke="#6b4a12" strokeWidth=".8" /><text x="108" y="64" textAnchor="middle" fontSize="17" fontWeight="700" fill="#4b3208">1</text></L>
    </>
  );
}

function Tray() {
  return (
    <>
      <L z={5}><rect x="6" y="7" width="136" height="84" rx="12" fill="#2f3438" stroke="#59626a" /><rect x="11" y="12" width="126" height="74" rx="8" fill="#23272a" /></L>
      <L z={8}><circle cx="47" cy="52" r="32" fill="#0006" /><circle cx="110" cy="37" r="17" fill="#0006" /></L>
      <L z={11}><circle cx="49" cy="49" r="32" fill="#fbfcfc" stroke="#b5bcc1" /><circle cx="49" cy="49" r="23" fill="#eef0f1" stroke="#ccd2d6" />
        <path d="M31,49a18,18 0 0 1 18,-18" stroke="#fff" strokeWidth="3" fill="none" strokeLinecap="round" />
        {[[41, 42, -20], [59, 46, 40], [45, 60, 10]].map(([x, y, r]) => <g key={x} transform={`translate(${x} ${y}) rotate(${r})`}><path d="M-10,4Q-9,-8 0,-8T10,4Q0,9 -10,4Z" fill="#e8cf9f" stroke="#a5814a" strokeWidth=".8" /><path d="M-6,-3L-4.5,2M-2,-5L-1.4,1M2,-5L1.4,1M6,-3L4.5,2" stroke="#a5814a" strokeWidth=".9" /></g>)}</L>
      <L z={15}><circle cx="112" cy="35" r="17" fill="#fbfcfc" stroke="#b5bcc1" /><circle cx="112" cy="35" r="13" fill="#6d3f22" /><path d="M103,31a11,11 0 0 1 9,-6" stroke="#b98058" strokeWidth="2" fill="none" strokeLinecap="round" />
        <g strokeLinecap="round" strokeWidth="3.4"><path d="M86,72L138,63" stroke="#d8dde0" /><path d="M87,80L138,74" stroke="#aeb6bc" /></g></L>
    </>
  );
}

const code = ['111110000000', '001111111000', '000011110000', '000022222200', '000011100000', '001111000000', '110000000000'];
function CodeMatrix() {
  const dots = code.flatMap((row, y) => [...row].map((c, x) => ({ c, x: 14 + x * 10.9, y: 16 + y * 11 })));
  return (
    <>
      <L z={5}><rect x="4" y="5" width="140" height="88" rx="4" fill="#101315" stroke="#3a4147" /></L>
      <L z={7}>{dots.map((d) => <circle key={`${d.x}${d.y}`} cx={d.x} cy={d.y} r="3.7" fill="#292e33" />)}</L>
      <L z={7.5} glow>{dots.filter((d) => d.c !== '0').map((d) => <circle key={`${d.x}${d.y}`} cx={d.x} cy={d.y} r="3.7" fill={d.c === '2' ? '#ff5a1f' : '#e9eefc'} />)}</L>
      <L z={13}><rect x="4" y="5" width="140" height="88" rx="4" fill="url(#glass)" /></L>
    </>
  );
}

function Rail({ d }: { d: string }) {
  return <g fill="none"><path d={d} stroke="#59626a" strokeWidth="19" strokeDasharray="4 5" /><path d={d} stroke="#dfe4e7" strokeWidth="12" /><path d={d} stroke="#23272b" strokeWidth="8.4" /></g>;
}
function Junction() {
  return (
    <>
      <L z={5}><Rail d="M0,72H50C82,72 88,24 122,24H148" /><Rail d="M0,72H148" /></L>
      <L z={9}><circle cx="30" cy="26" r="15" fill="url(#steel)" stroke="#5c656c" /><path d="M30,26L42,18" stroke="#15181a" strokeWidth="4" strokeLinecap="round" /><circle cx="30" cy="26" r="4" fill="#15181a" /></L>
      <L z={9}><rect x="84" y="65" width="46" height="19" rx="5" fill="#0007" /></L>
      <L z={15}><rect x="86" y="62" width="46" height="19" rx="6" fill="#fbfcfc" stroke="#8b949b" /><rect x="92" y="66" width="34" height="11" rx="2.5" fill="#2c3237" />{[100.5, 109, 117.5].map((x) => <path key={x} d={`M${x},66v11`} stroke="#fbfcfc" strokeWidth="2" />)}</L>
    </>
  );
}

function Drafting() {
  return (
    <>
      <L z={5}><rect x="5" y="6" width="138" height="86" rx="3" fill="#f2f4f5" /><g stroke="#4467e833" strokeWidth=".7">{[...Array(13)].map((_, i) => <path key={i} d={`M${15 + i * 10},6V92`} />)}{[...Array(8)].map((_, i) => <path key={i} d={`M5,${16 + i * 10}H143`} />)}</g>
        <g fill="none" stroke="#1f47c8" strokeWidth="1.3"><circle cx="100" cy="42" r="25" /><circle cx="100" cy="42" r="9" /><path d={gear(100, 42, 25, 12, 6)} strokeWidth=".9" /><path d="M68,42H134M100,12V72" strokeDasharray="7 2 1.5 2" strokeWidth=".8" /></g></L>
      <L z={9}><path d="M12,78V20L66,78ZM22,69H46L22,43Z" fill="#7f97ff" fillOpacity=".72" stroke="#3553c4" strokeWidth=".8" fillRule="evenodd" /></L>
      <L z={13}><rect x="8" y="76" width="132" height="14" rx="2" fill="url(#steel)" stroke="#6d757c" strokeWidth=".6" />{[...Array(31)].map((_, i) => <path key={i} d={`M${14 + i * 4},76v${i % 5 ? 4 : 7}`} stroke="#23282c" strokeWidth=".8" />)}<Screw x={134} y={84} r={3} /></L>
    </>
  );
}

export const machines: Record<JobId | SchoolId, () => JSX.Element> = {
  swedbank: PatchBay, lmt: FibreMap, avbaltic: HourGear, gongu: Tray, offseq: CodeMatrix, tsi: Junction, rvt: Drafting,
};
