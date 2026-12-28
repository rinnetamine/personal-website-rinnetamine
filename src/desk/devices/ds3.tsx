import { Bin, Ce, Hole, Phillips, Screen, T } from '../art';
import { Layer, useDesk } from '../parts';
import { inset, type Device } from '../solidbody';

const W = 536, H = 560, D = 50;
const HINGE = 266, LID = 264, LID_D = 32;
const round = (x: number, y: number, w: number, h: number, r: number) => `M${x + r} ${y}H${x + w - r}Q${x + w} ${y} ${x + w} ${y + r}V${y + h - r}Q${x + w} ${y + h} ${x + w - r} ${y + h}H${x + r}Q${x} ${y + h} ${x} ${y + h - r}V${y + r}Q${x} ${y} ${x + r} ${y}Z`;
const BASE = round(2, 270, 532, 290, 26);
const LID_SHAPE = 'M30 0H506Q534 2 534 30V264H2V30Q2 2 30 0Z';
const PRINT = '#d9d6d1';

const Base = () => (
  <>
    <defs><linearGradient id="ds-face" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#373233" /><stop offset="1" stopColor="#262223" /></linearGradient><linearGradient id="ds-bar" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#6d7174" /><stop offset=".35" stopColor="#d3d7d9" /><stop offset=".6" stopColor="#8d9295" /><stop offset="1" stopColor="#4c5053" /></linearGradient></defs>
    <path d={round(6, 292, 524, 264, 24)} fill="url(#ds-face)" stroke="#5a5354" />
    {/* touch panel set in a gloss frame, three flat keys below */}
    <rect x="130" y="293" width="280" height="258" rx="4" fill="#141213" stroke="#4a4445" /><rect x="142" y="304" width="252" height="192" fill="#050506" stroke="#3a3637" /><path d="M134 516H408V548H134Z" fill="#1c191a" stroke="#3f3a3b" />
    <T x={188} y={537} s={11.500} a="middle" fill={PRINT}>SELECT</T><T x={284} y={537} s={11.500} a="middle" fill={PRINT}>HOME</T><path d="M243 532l6.500-6.500 6.500 6.500v6.500h-4.500v-4h-4v4H243Z" fill={PRINT} /><T x={358} y={537} s={11.500} a="middle" fill={PRINT}>START</T>
    <circle cx="67" cy="364" r="42" fill="#1a1718" stroke="#4b4546" strokeWidth="2" /><circle cx="67" cy="364" r="36" fill="#0c0b0b" />
    <path d="M56 437h22v24h24v22H78v24H56v-24H32v-22h24Z" fill="#0b0a0a" />
    {[[466, 339], [436, 371], [498, 371], [470, 402]].map(([x, y]) => <circle key={x} cx={x} cy={y} r="16" fill="#0b0a0a" />)}
    <rect x="431" y="506" width="19" height="19" rx="4" fill="#0f0d0e" stroke="#5a5354" /><T x={456} y={520} s={11} fill={PRINT}>POWER</T>
  </>
);

const BaseControls = () => (
  <>
    {[3, 6].map((z) => (
      <Layer key={z} z={D + z} y={280} w={W} h={280}>
        <circle cx="67" cy="364" r="27" fill={z === 6 ? '#c9c7be' : '#8a887f'} />
        <path d="M58 439h18v24h24v18H76v24H58v-24H34v-18h24Z" fill={z === 6 ? '#231f20' : '#0b0a0a'} stroke={z === 6 ? '#625b5c' : 'none'} />
        {z === 6 && <path d="M67 445v12M67 487v12M40 472h12M82 472h12" stroke="#8b8586" strokeWidth="2" />}
        {([[466, 339, 'X'], [436, 371, 'Y'], [498, 371, 'A'], [470, 402, 'B']] as const).map(([x, y, name]) => <g key={name}><circle cx={x} cy={y} r="14.500" fill={z === 6 ? '#1e1a1b' : '#0b0a0a'} stroke={z === 6 ? '#6b6465' : 'none'} />{z === 6 && <><path d={`M${x - 9} ${y - 7}a12 12 0 0 1 16-1`} stroke="#fff" strokeOpacity=".35" fill="none" strokeWidth="1.500" /><T x={x} y={y + 6} s={17} a="middle" fill="#cfccc6">{name}</T></>}</g>)}
        {z === 6 && <path d="M437 512a5 5 0 1 0 7 0M440.500 509.500v6" fill="none" stroke={PRINT} strokeWidth="1.500" />}
      </Layer>
    ))}
    <Layer z={D + 9} x={38} y={334} w={58} h={58}><circle cx="67" cy="364" r="28" fill="#dedcd3" /><circle cx="67" cy="364" r="23.500" fill="#d3d1c7" stroke="#b8b5ab" /><path d="M46 352a24 24 0 0 1 32-10" stroke="#fff" strokeOpacity=".7" fill="none" strokeWidth="2" /></Layer>
  </>
);

/** Upper screen: a paper boat on a slow sea, with depth layers. */
function sea(g: CanvasRenderingContext2D, t: number) {
  const sky = g.createLinearGradient(0, 0, 0, 240); sky.addColorStop(0, '#1d3b6b'); sky.addColorStop(0.7, '#e39a78'); sky.addColorStop(1, '#f3c58f'); g.fillStyle = sky; g.fillRect(0, 0, 400, 240);
  g.fillStyle = '#ffe9bd'; g.beginPath(); g.arc(292, 128, 24, 0, 7); g.fill();
  ['#6f7fa8', '#46618f', '#27426e', '#152a4b'].forEach((c, k) => {
    if (k === 2) { const y = 148 + Math.sin(t) * 3; g.save(); g.translate(150, y); g.rotate(Math.sin(t * 1.1) * 0.06); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(-46, 0); g.lineTo(46, 0); g.lineTo(28, 24); g.lineTo(-28, 24); g.fill(); g.fillStyle = '#d9dfe8'; g.beginPath(); g.moveTo(0, -46); g.lineTo(24, 0); g.lineTo(-24, 0); g.fill(); g.fillStyle = '#f4f6f9'; g.beginPath(); g.moveTo(0, -46); g.lineTo(0, 0); g.lineTo(-24, 0); g.fill(); g.restore(); }
    g.fillStyle = c; g.beginPath(); g.moveTo(0, 240); for (let x = 0; x <= 400; x += 8) g.lineTo(x, 146 + k * 18 + Math.sin(x / (34 + k * 9) + t * (0.500 + k * 0.300)) * (3 + k * 1.500)); g.lineTo(400, 240); g.fill();
  });
  g.fillStyle = 'rgba(0,0,0,.4)'; g.fillRect(0, 0, 400, 20); g.fillStyle = '#fff'; g.font = '600 12px Inter, sans-serif'; g.textBaseline = 'middle';
  const now = new Date(); g.textAlign = 'right'; g.fillText(`${now.getDate()}/${now.getMonth() + 1}  ${now.getHours()}:${String(now.getMinutes()).padStart(2, '0')}`, 362, 11); g.strokeStyle = '#fff'; g.strokeRect(370.500, 5.500, 20, 10); g.fillRect(373, 8, 11, 5);
  g.fillStyle = '#fff'; g.textAlign = 'left'; for (let i = 0; i < 3; i++) g.fillRect(8 + i * 5, 14 - i * 4, 3, 2 + i * 4);
}
const ICONS = ['#e86b5a', '#f0b24b', '#59b39c', '#5a86cf', '#a274c4', '#d67aa2', '#7a8791', '#e8e4da', '#4b5a86', '#c9783f', '#6fae57', '#3f8fa8'];
function grid(g: CanvasRenderingContext2D, t: number) {
  g.fillStyle = '#e9ebee'; g.fillRect(0, 0, 320, 240); g.fillStyle = '#d7dbe0'; for (let y = 0; y < 240; y += 6) g.fillRect(0, y, 320, 1);
  ICONS.forEach((c, i) => {
    const x = 22 + (i % 4) * 72, y = 28 + Math.floor(i / 4) * 62;
    g.fillStyle = '#fff'; g.beginPath(); g.roundRect(x, y, 58, 52, 9); g.fill(); g.strokeStyle = '#b9bfc7'; g.lineWidth = 1; g.stroke(); g.fillStyle = c; g.beginPath(); g.roundRect(x + 8, y + 5, 42, 42, 7); g.fill();
    g.fillStyle = 'rgba(255,255,255,.88)'; g.beginPath(); if (i % 4 === 0) g.arc(x + 29, y + 26, 11, 0, 7); else if (i % 4 === 1) g.rect(x + 19, y + 17, 20, 18); else if (i % 4 === 2) { g.moveTo(x + 29, y + 13); g.lineTo(x + 41, y + 37); g.lineTo(x + 17, y + 37); } else { g.rect(x + 17, y + 23, 24, 6); g.rect(x + 26, y + 14, 6, 24); } g.fill();
  });
  g.strokeStyle = '#2aa7c9'; g.lineWidth = 3 + Math.sin(t * 5); g.beginPath(); g.roundRect(19, 25, 64, 58, 11); g.stroke();
  g.fillStyle = '#3b4149'; g.fillRect(0, 216, 320, 24); g.fillStyle = '#fff'; g.font = '600 13px Inter, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('open', 160, 229); g.fillStyle = '#3b4149'; g.fillRect(0, 0, 320, 18);
  g.fillStyle = '#8f97a1'; for (let i = 0; i < 4; i++) g.fillRect(12 + i * 16, 5, 9, 8);
}

/** The lid leans on the hinge, a little short of flat. On the desk and magnified it lies level: Chrome loses parts of a slanted sheet that hangs off the screen. */
function Lid() {
  const held = useDesk((s) => s.held === '3ds');
  const leans = useDesk((s) => s.held === '3ds' && s.zoom === 1);
  return (
    <div className="ds-lid" style={{ transformOrigin: `0 ${HINGE}px 30px`, transform: leans ? 'rotateX(-16deg)' : undefined }}>
      {(held ? [0, 4, 8, 12, 16, 20, 24, 28] : [0, 12, 24]).map((z) => <Layer key={z} z={12 + z} w={W} h={LID}><g transform={z === 0 ? 'translate(5 4) scale(.981 .984)' : undefined}><path d={LID_SHAPE} fill={z > 11 && z < 14 ? '#544d4e' : '#171516'} /></g></Layer>)}
      <Layer z={12 + LID_D} w={W} h={LID}>
        <path d={LID_SHAPE} fill="#0e0d0e" stroke="#4d4748" /><path d="M14 250V40Q14 12 40 12H496Q522 12 522 40V250" fill="none" stroke="#2f2b2c" strokeWidth="1.500" /><path d="M330 12H496Q522 12 522 40V150Z" fill="#fff" opacity=".04" />
        <circle cx="258" cy="27" r="9" fill="#3a3637" /><circle cx="258" cy="27" r="6" fill="#0a0a0c" stroke="#6b6566" /><circle cx="257" cy="26" r="2" fill="#4d5a78" />
        <g fill="#000" stroke="#3f3a3b" strokeWidth=".6">{[51, 476].map((x) => [[0, 0], [-13, 0], [13, 0], [0, -13], [0, 13]].map(([a, b]) => <circle key={`${x}${a}${b}`} cx={x + a} cy={132 + b} r="2.600" />))}</g>
        <path d="M516 162l7 0-2 30h-4Z" fill="#e4e1da" /><T x={512} y={196} s={10} a="end" fill={PRINT}>OFF</T><rect x="110" y="48" width="312" height="190" fill="#050506" />
      </Layer>
      <Screen device="3ds" x={114} y={51} z={13 + LID_D} w={304} h={183} pw={800} ph={480} draw={drawSea} />
      {held && (
        <div className="side" style={{ transform: `translate3d(${W}px, 0, 11.400px) rotateY(180deg)`, transformOrigin: '0 0' }}>
          <Layer z={0} w={W} h={LID}>
            <defs><linearGradient id="ds-lid" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#4a4849" /><stop offset=".45" stopColor="#2e2b2c" /><stop offset="1" stopColor="#453b38" /></linearGradient></defs>
            <path d={LID_SHAPE} fill="#1a1718" /><path d={round(20, 14, 496, 236, 10)} fill="url(#ds-lid)" stroke="#6b6465" strokeOpacity=".5" />
            <path d="M160 16q-10 2-10 9t10 8l34 7a16 16 0 1 0 0-32Z" fill="#161415" stroke="#6b6465" />{[198, 328].map((x) => <g key={x}><circle cx={x} cy="24" r="16" fill="#1c191a" stroke="#7a7374" /><circle cx={x} cy="24" r="10" fill="#0b0b0d" stroke="#3b3738" /><circle cx={x} cy="24" r="4" fill="#5d5b63" /></g>)}
          </Layer>
        </div>
      )}
    </div>
  );
}
const drawSea = (g: CanvasRenderingContext2D, t: number) => { g.scale(2, 2); sea(g, t); };
const drawGrid = (g: CanvasRenderingContext2D, t: number) => { g.scale(2, 2); grid(g, t); };

function Back() {
  const line = (y: number, text: string) => <T x={122} y={y} s={7.300} fill={PRINT}>{text}</T>;
  return (
    <>
      <path d={BASE} fill="#1c191a" /><path d={round(18, 292, 500, 256, 8)} fill="#393433" stroke="#5e5655" strokeOpacity=".6" />
      <rect x="66" y="258" width="400" height="28" fill="#a7a5a0" /><rect x="66" y="258" width="400" height="6" fill="#e0ded9" /><path d="M6 262h60v24H6ZM466 262h64v24h-64Z" fill="#2b2727" stroke="#544d4c" />
      <path d="M194 256H350V272Q330 272 316 281Q270 298 226 281Q212 272 194 272Z" fill="#807e79" stroke="#ddd9d3" /><path d="M206 262H338V270Q318 270 306 277Q270 288 236 277Q224 270 206 270Z" fill="#0d0c0c" /><Phillips x={270} y={266} r={4} c="#96938d" />
      <path d="M358 258h22v20a11 11 0 0 1-22 0Z" fill="#8d8b86" stroke="#ddd9d3" /><rect x="360" y="260" width="17" height="15" fill="#0d0c0c" />
      {[[50, 298], [122, 298], [402, 300], [478, 302]].map(([x, y]) => <Phillips key={x} x={x} y={y} r={5} />)}
      <path d="M267 304h12v11h-3v2h-6v-2h-3ZM270 320h6l-3 4Z" fill="none" stroke={PRINT} strokeWidth="1.200" />
      <T x={205} y={357} s={12.500} sx={1.030} fill={PRINT}>NINTENDO</T><path d="M274 345h7v5h-7ZM274 354h7v7h-7Z" fill="none" stroke={PRINT} strokeWidth="1.300" /><T x={283} y={364} s={24} sx={1.060} fill={PRINT}>3DS</T>
      {line(385, 'Patents issued and pending, see Operations Manual. RATING: 4.6V 4.1W, POWER SUPPLY INPUT:')}{line(394, '4.6V 900mA. USE WAP-002 AC ADAPTER ONLY. Brevets émis et en cours, voir mode d’emploi.')}{line(403, 'PUISSANCE : 4,6V 4,1W, ALIMENTATION : 4,6V 900 mA. UTILISER UNIQUEMENT AVEC WAP-002.')}{line(412, '2010 2011 Nintendo PAT.PEND.   CTR-001(EUR)   MADE IN CHINA   CTR-S-EUR-C1')}
      <g fill="none" stroke={PRINT} strokeWidth="1.300"><rect x="122" y="419" width="83" height="38" rx="7" /><path d="M159 419v38" /><circle cx="140" cy="438" r="14" /><path d="M140 429l7 13h-14Z" /></g><T x={182} y={452} s={28} a="middle" fill={PRINT}>GS</T>
      <Ce x={222} y={424} k={1.450} c={PRINT} /><T x={266} y={444} s={24} sx={0.900} fill={PRINT}>0197</T><T x={222} y={457} s={8} fill={PRINT}>D-63760 Großostheim</T>
      <g fill="none" stroke={PRINT} strokeWidth="1.200"><path d="M340 427h20v11h-20ZM346 427l4-5 4 5" /><circle cx="345" cy="441" r="2.500" /><circle cx="355" cy="441" r="2.500" /></g><circle cx="327" cy="454" r="6" fill={PRINT} /><path d="M323.500 453l3 4 5-7" stroke="#393433" strokeWidth="1.800" fill="none" /><T x={336} y={457} s={6.500} fill={PRINT}>ACN 060 566 083</T><Bin x={400} y={424} k={1.500} c={PRINT} bar />
      <rect x="247" y="474" width="51" height="13" rx="6.500" fill="none" stroke={PRINT} strokeWidth="1.500" /><T x={272.500} y={484.300} s={9.800} a="middle" fill={PRINT}>Nintendo</T>
      <rect x="194" y="502" width="158" height="29" rx="2" fill="#332e2d" stroke="#544d4c" /><circle cx="211" cy="517" r="6" fill="#d5d1ca" /><circle cx="333" cy="519" r="6" fill="#d5d1ca" />
    </>
  );
}

const cuts = ([[0, 7, '#1a1718'], [5, 2, '#211d1e'], [11, 0, '#262223'], [18, 0, '#262223'], [25, 0, '#262223'], [31, 0, '#3f393a'], [34, 0, '#1b1819'], [41, 0, '#1f1b1c'], [46, 2, '#2b2627']] as const)
  .map(([z, by, fill]) => ({ z, art: <><g transform="translate(0 270)">{inset(round(2, 0, 532, 290, 26), W, 290, by, fill)}</g><rect x="50" y={262 + Math.abs(z - 25) * 0.200} width="434" height={24} fill="#7e8285" /></> }));

export const ds3: Device = {
  id: '3ds', name: 'Nintendo 3DS', w: W, h: H, d: D, cuts,
  outline: `${LID_SHAPE} ${BASE}`,
  front: <Base />,
  raised: (
    <>
      {[4, 8].map((z) => <Layer key={z} z={D + z} y={256} w={W} h={36}><path d="M4 258h48v28H4ZM484 258h48v28h-48Z" fill="#1d1a1b" stroke="#4b4546" /><rect x="50" y="259" width="434" height="27" fill="url(#ds-bar)" /></Layer>)}
      <Screen device="3ds" x={146} y={307} z={D + 1} w={244} h={184} pw={640} ph={480} draw={drawGrid} /><BaseControls /><Lid />
    </>
  ),
  back: <Back />,
  edges: {
    bottom: (
      <g>
        <rect x="30" y="4" width="476" height="42" fill="#262223" /><path d="M30 18H506" stroke="#0e0c0d" strokeWidth="1.500" /><path d="M30 5H506" stroke="#6b6465" strokeOpacity=".6" />
        <circle cx="268" cy="30" r="12" fill="#3a3536" stroke="#6b6465" /><circle cx="268" cy="30" r="7.500" fill="#050505" /><path d="M296 34a5.500 5.500 0 1 1 11 0M296 32v5M307 32v5" fill="none" stroke="#a5a09b" strokeWidth="1.300" />
        <rect x="470" y="25" width="16" height="5" rx="2.500" fill="#e5a13a" /><rect x="438" y="25" width="16" height="5" rx="2.500" fill="#5db7f0" /><path d="M442.500 38a4 4 0 1 0 6 0M445.500 35v4M476 42l3-6 0 4 3 0-3 6" fill="none" stroke="#a5a09b" strokeWidth="1.200" /><rect x="60" y="22" width="26" height="14" rx="2" fill="#1a1718" stroke="#544d4c" />
      </g>
    ),
    left: (
      <g>
        <rect x="4" y="300" width="42" height="232" fill="#262223" /><path d="M32 300V532" stroke="#0e0c0d" strokeWidth="1.500" /><path d="M8 318h20v88q0 6-6 6H8Z" fill="#1f1b1c" stroke="#5e5655" /><T x={14} y={378} s={8} r={90} a="middle" fill="#8f8985">SD CARD</T>
        <rect x="12" y="430" width="14" height="66" rx="6" fill="#0f0d0e" stroke="#544d4c" /><rect x="13.500" y="446" width="11" height="20" rx="4" fill="#5d5657" /><path d="M36 440v8M36 482v4M39 440v8" stroke="#a5a09b" strokeWidth="1.200" />
      </g>
    ),
    right: (
      <g>
        <rect x="4" y="300" width="42" height="232" fill="#262223" /><path d="M18 300V532" stroke="#0e0c0d" strokeWidth="1.500" /><rect x="26" y="420" width="14" height="44" rx="6" fill="#0f0d0e" stroke="#544d4c" /><rect x="27.500" y="426" width="11" height="17" rx="4" fill="#5d5657" /><circle cx="33" cy="482" r="3" fill="#e5b23a" /><T x={30} y={400} s={7} r={-90} a="middle" fill="#8f8985">WIRELESS</T><Hole x={33} y={510} r={3} />
      </g>
    ),
  },
  views: { front: 'front', back: 'back', top: 'lid', bottom: 'headphones', left: 'left', right: 'right' },
};
