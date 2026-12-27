import { Digits, Face } from './solid';
import { limitAt, signAt, TRIP, type Fault, type Trip } from './drive';

const DEPTHS = 7;
/** Places on the road, 0 at the horizon and 6 beside the car. The artwork never moves, segments only switch. */
const depth = Array.from({ length: DEPTHS }, (_, i) => { const k = ((i + 1) / DEPTHS) ** 1.9; return { y: 82 + k * 132, half: 9 + k * 118, k }; });
const SIGNS = [{ x: 180, y: 78, r: 6 }, { x: 199, y: 88, r: 9 }, { x: 226, y: 104, r: 14 }, { x: 266, y: 134, r: 24 }];
const FAULTS: [Fault, string][] = [['brake', 'hard brake'], ['accel', 'hard start'], ['fast', 'too fast'], ['slow', 'too slow']];

export type Mode = 'empty' | 'test' | 'ready' | 'drive' | 'done';

export default function Lcd({ trip, mode }: { trip: Trip; mode: Mode }) {
  const all = mode === 'test';
  const on = mode === 'drive' || mode === 'done';
  const live = mode === 'drive';
  const seg = (lit: boolean) => (all || lit ? 'seg on' : 'seg');
  const step = Math.floor(trip.distance / 14);
  const sign = live ? signAt(trip.t) : null;
  const signPlace = sign ? Math.min(3, Math.floor(sign.near * 4)) : -1;
  const braking = live && trip.faults.includes('brake');
  const value = (n: number, places: number) => (all ? Number('8'.repeat(places)) : on ? n : null);
  return (
    <Face x={24} y={176} w={312} h={240} z={21} glow className="lcd">
      <defs>
        <radialGradient id="lcd-bg" cx=".5" cy=".45" r=".8"><stop stopColor="#c6d3c4" /><stop offset="1" stopColor="#aebdae" /></radialGradient>
        <linearGradient id="lcd-in" x1="0" y1="0" x2="0" y2="1"><stop stopOpacity=".34" /><stop offset=".07" stopOpacity="0" /></linearGradient>
      </defs>
      <rect width="312" height="240" fill="url(#lcd-bg)" />
      {/* printed on the glass, always there */}
      <g className="ink">
        <path d="M0 80H34V72H46V80H62V66L70 58L78 66V80H104V74H118V80H312" fill="none" strokeWidth="1.6" />
        <path d="M147 81L30 226M165 81L282 226" fill="none" strokeWidth="1.6" />
        <text x="14" y="18">score</text><text x="122" y="18">km/h</text><text x="253" y="18">limit</text>
      </g>
      <Digits x={14} y={23} size={34} places={3} value={value(trip.score, 3)} />
      <Digits x={122} y={23} size={34} places={2} value={value(trip.speed, 2)} />
      <circle cx="274" cy="42" r="19" className={`${seg(on)} ring`} />
      <Digits x={262.5} y={32} size={20} places={2} value={value(limitAt(trip.t), 2)} />
      {FAULTS.map(([id, word], i) => <text key={id} x="8" y={104 + i * 17} className={`${seg(live && trip.faults.includes(id))} seg-word`}>{word}</text>)}
      {depth.map(({ y, half, k }, i) => {
        const lit = on && (i - step) % 3 === 0;
        return (
          <g key={i}>
            <path className={seg(lit)} d={`M${156 - half - 3 - 5 * k} ${y}v${-5 - 26 * k}h${2 + 5 * k}v${5 + 26 * k}Z`} />
            <path className={seg(lit)} d={`M${156 + half + 3} ${y}v${-5 - 26 * k}h${2 + 5 * k}v${5 + 26 * k}Z`} />
            {i < 5 && <path className={seg(lit && live)} d={`M${155 - 1.5 * k} ${y - 5 - 8 * k}h${2 + 3 * k}l${1.5 * k} ${5 + 6 * k}h${-2 - 6 * k}Z`} />}
          </g>
        );
      })}
      {SIGNS.map(({ x, y, r }, i) => (
        <g key={i}>
          <path d={`M${x - r * 0.09 - 0.5} ${y + r}h${r * 0.18 + 1}v${r * 1.3}h${-r * 0.18 - 1}Z`} className={seg(signPlace === i)} />
          <circle cx={x} cy={y} r={r} strokeWidth={r * 0.17} className={`${seg(signPlace === i)} ring`} />
          {r > 8 && <Digits x={x - r * 0.57} y={y - r * 0.5} size={r} places={2} value={all ? 88 : signPlace === i ? sign!.limit : null} />}
        </g>
      ))}
      {/* the car, from behind */}
      <g className={seg(mode !== 'empty')}>
        <path d="M128 168Q131 160 139 160H173Q181 160 184 168L190 184H122ZM134 170L130 181H182L178 170Q176 166 171 166H141Q136 166 134 170Z" fillRule="evenodd" />
        <path d="M118 187H194Q200 187 200 193V206H112V193Q112 187 118 187ZM140 193V201H172V193Z" fillRule="evenodd" />
        <path d="M116 209H132V218H116ZM180 209H196V218H180Z" />
      </g>
      <path className={seg(braking)} d="M100 190h8v8h-8ZM204 190h8v8h-8ZM92 186l-8 -4v3l8 4ZM92 201l-8 4v-3l8 -4ZM220 186l8 -4v3l-8 4ZM220 201l8 4v-3l-8 -4Z" />
      <path className={seg(braking)} d="M118 221h12l-2 6h-13ZM182 221h12l3 6h-13Z" />
      <path className={seg(live && trip.faults.includes('accel'))} d="M137 211h8l-3 10h-9ZM149 211h7l-1 14h-8ZM160 211h8l3 10h-9Z" />
      <text x="156" y="152" textAnchor="middle" className={`${seg(mode === 'done')} seg-word big`}>trip over</text>
      {Array.from({ length: TRIP }, (_, i) => <rect key={i} x={12 + i * 14.5} y="231" width="12.5" height="4" className={seg(on && i < TRIP - Math.floor(trip.t))} />)}
      <rect width="312" height="240" fill="url(#lcd-in)" />
    </Face>
  );
}
