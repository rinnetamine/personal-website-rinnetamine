import { Digits, Face, Key, Prism, Screw } from './solid';

export const PRINTER = { w: 640, h: 600, slot: 446 };

/** Everything is drawn at reading size and scaled down on the desk, so it stays sharp up close. */
export default function Printer({ printing, onPrint }: { printing: boolean; onPrint: () => void }) {
  return (
    <>
      <Prism x={26} y={26} w={588} h={488} r={16} z0={0} z1={6} fill="#33373a" />
      {/* roll in its bay, under a tinted lid */}
      <Face x={44} y={40} w={552} h={144} z={34}>
        <defs><linearGradient id="p-roll" x1="0" y1="0" x2="0" y2="1"><stop stopColor="#878d90" /><stop offset=".3" stopColor="#fff" /><stop offset=".62" stopColor="#eceeee" /><stop offset="1" stopColor="#7d8386" /></linearGradient></defs>
        <rect width="552" height="144" fill="#2a2e30" />
        <rect x="22" y="14" width="508" height="116" rx="4" fill="url(#p-roll)" />
        <path d="M22 88H530" stroke="#b9bec0" strokeWidth="1.5" />
        <rect x="4" y="54" width="20" height="36" rx="4" fill="#7b8285" /><rect x="528" y="54" width="20" height="36" rx="4" fill="#7b8285" />
      </Face>
      <Prism x={44} y={40} w={552} h={144} r={12} z0={34} z1={74} fill="#c4c8ca" inside />
      <Prism x={0} y={0} w={640} h={540} r={30} z0={6} z1={74} fill="#f0f1f1" />
      <Face w={640} h={540} z={74}>
        <defs>
          <linearGradient id="p-case" x1="0" y1="0" x2="1" y2="1"><stop stopColor="#fbfbfa" /><stop offset="1" stopColor="#e4e6e7" /></linearGradient>
          <linearGradient id="p-bar" x1="0" y1="0" x2="0" y2="1"><stop stopColor="#eef0f1" /><stop offset=".5" stopColor="#9ea5a9" /><stop offset="1" stopColor="#c9ced1" /></linearGradient>
        </defs>
        {/* The bay is a hole: the roll is painted first and shows through. */}
        <path fillRule="evenodd" fill="url(#p-case)" d="M30 0H610A30 30 0 0 1 640 30V510A30 30 0 0 1 610 540H30A30 30 0 0 1 0 510V30A30 30 0 0 1 30 0ZM56 40A12 12 0 0 0 44 52V172A12 12 0 0 0 56 184H584A12 12 0 0 0 596 172V52A12 12 0 0 0 584 40Z" />
        <path d="M30 1.5H610A28.5 28.5 0 0 1 638.5 30V510A28.5 28.5 0 0 1 610 538.5H30A28.5 28.5 0 0 1 1.5 510V30A28.5 28.5 0 0 1 30 1.5Z" fill="none" stroke="#fff" strokeWidth="3" />
        <path d="M0 212H640M0 214H640" stroke="#b9bec1" strokeWidth="1" />
        <Screw x={24} y={24} turn={10} /><Screw x={616} y={24} turn={48} /><Screw x={24} y={516} turn={33} /><Screw x={616} y={516} turn={5} />
        <circle cx="156" cy="322" r="100" fill="#d3d7d9" /><circle cx="156" cy="322" r="96" fill="#8f9699" />
        <text x="282" y="256" className="t-name">tally</text>
        <text x="282" y="277" className="t-small">receipt printer, 80 mm</text>
        <rect x="280" y="292" width="222" height="96" rx="9" fill="#17191a" />
        <g fill="#24282a">{Array.from({ length: 7 }, (_, i) => <rect key={i} x={530 + i * 12} y="292" width="5" height="96" rx="2.5" />)}</g>
        <text x="530" y="410" className="t-tiny">sp1</text>
        <circle cx="600" cy="250" r="8" fill="#c9cdcf" /><text x="582" y="254" className="t-tiny" textAnchor="end">ready</text>
        {/* paper path */}
        <rect x="20" y="430" width="600" height="86" rx="8" fill="#d9dcde" />
        <rect x="28" y="438" width="584" height="12" rx="3" fill="#0d0e0f" />
        <rect x="28" y="424" width="584" height="13" rx="2" fill="url(#p-bar)" />
        <path d={`M28 437${Array.from({ length: 73 }, () => 'l4 5l4 -5').join('')}Z`} fill="#8a9194" />
        <text x="40" y="508" className="t-tiny">j2</text>
      </Face>
      <Face x={38} y={34} w={564} h={156} z={82}>
        <rect width="564" height="156" rx="16" fill="#2f7a68" opacity=".5" />
        <rect x="1.5" y="1.5" width="561" height="153" rx="15" fill="none" stroke="#bfe3d8" strokeWidth="2" opacity=".75" />
        <path d="M60 0H190L110 156H0V130Z M220 0H248L168 156H140Z" fill="#fff" opacity=".13" />
        <rect x="236" y="132" width="92" height="14" rx="7" fill="#123b31" opacity=".55" />
        <text x="16" y="26" className="t-tiny" style={{ fill: '#eaf7f2' }}>paper</text>
      </Face>
      {/* display */}
      <Face x={288} y={300} w={206} h={80} z={70.5} glow>
        <rect width="206" height="80" rx="4" fill="#b7c9b6" />
        <text x="12" y="24" className="seg-text on">ready</text><text x="12" y="44" className={`seg-text ${printing ? 'on' : ''}`}>printing</text><text x="12" y="64" className="seg-text on">pages</text>
        <Digits x={128} y={14} size={52} places={2} value={2} />
      </Face>
      <Face x={592} y={242} w={16} h={16} z={75} glow><circle cx="8" cy="8" r="5.5" fill="#ff5a1f" /><circle cx="6.5" cy="6" r="1.8" fill="#ffd9c8" /></Face>
      <Key x={64} y={230} w={184} h={184} r={92} z0={62} z1={104} fill="#f4551b" facets={10} label="Print my full CV" onClick={onPrint}>
        <defs><radialGradient id="p-key" cx=".5" cy=".5" r=".5"><stop stopColor="#f04f14" /><stop offset=".8" stopColor="#ff6227" /><stop offset=".93" stopColor="#ff7a45" /><stop offset="1" stopColor="#f2571d" /></radialGradient></defs>
        <circle cx="92" cy="92" r="92" fill="url(#p-key)" />
        <text x="92" y="88" textAnchor="middle" className="t-key">print</text><text x="92" y="116" textAnchor="middle" className="t-key">full cv</text>
      </Key>
      {/* the bit of paper already sticking out */}
      <Face x={60} y={447} w={520} h={146} z={78} className="stub">
        <defs><linearGradient id="p-stub" x1="0" y1="0" x2="0" y2="1"><stop stopColor="#c2c5c6" /><stop offset=".18" stopColor="#fdfdfc" /><stop offset=".62" stopColor="#f4f4f2" /><stop offset="1" stopColor="#dfe1e1" /></linearGradient></defs>
        <path d={`M0 0H520V138${Array.from({ length: 65 }, () => 'l-4 5l-4 -5').join('')}Z`} fill="url(#p-stub)" />
        <text x="260" y="66" textAnchor="middle" className="t-paper">artjoms dvils</text>
        <text x="260" y="94" textAnchor="middle" className="t-paper2">curriculum vitae</text>
      </Face>
    </>
  );
}
