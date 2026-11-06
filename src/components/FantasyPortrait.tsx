import { useId } from 'react';
import type { CharacterClass, Race } from '../data/characterSheet';

export function FantasyPortrait({ race, characterClass }: { race: Race; characterClass: CharacterClass }) {
  const id = useId().replace(/:/g, '');
  const skin = race === 'Tiefling' ? '#ba7662' : '#d6b18b';
  const cloak = { Artificer: '#52675d', Wizard: '#536482', Bard: '#8b4951', Paladin: '#87958c', Rogue: '#45464b' }[characterClass];
  return (
    <svg viewBox="0 0 320 340" role="img" aria-label={`Fantasy avatar of Artjoms: ${race} ${characterClass}`}>
      <defs>
        <radialGradient id={`${id}-wash`}><stop stopColor="#f2e5c5"/><stop offset="1" stopColor="#b49c6c"/></radialGradient>
        <linearGradient id={`${id}-cloth`} x2="1" y2="1"><stop stopColor={cloak}/><stop offset="1" stopColor="#252d2b"/></linearGradient>
        <pattern id={`${id}-hatch`} width="7" height="7" patternUnits="userSpaceOnUse"><path d="M0 7L7 0" stroke="#493a2c" strokeWidth=".5" opacity=".3"/></pattern>
      </defs>
      <rect x="18" y="14" width="284" height="312" rx="110" fill={`url(#${id}-wash)`}/>
      <g fill="none" stroke="#6b583a" opacity=".4">
        <circle cx="160" cy="150" r="108"/><circle cx="160" cy="150" r="99"/>
        <path d="M160 29V51M160 247V269M40 150H62M258 150H280M75 65L90 80M230 220L245 235M75 235L90 220M230 80L245 65"/>
        <path d="M160 48L250 202H70Z M160 252L70 98H250Z"/>
      </g>
      <g key={`${race}-${characterClass}`} className="avatar-ink" stroke="#3a3027" strokeWidth="1.8" strokeLinejoin="round">
        {race === 'Elf' && <path d="M67 200Q27 127 82 75M254 205Q292 130 248 80" fill="none" stroke="#8b9b79" strokeWidth="5" opacity=".45"/>}
        <path d="M59 319L70 242Q84 210 123 202L139 189H182L198 204Q241 213 252 245L266 319Z" fill={`url(#${id}-cloth)`}/>
        <path d="M123 202L160 254L198 204L179 280L199 320H121L140 279Z" fill="#b7a17c"/>
        <path d="M124 199L105 225L135 241L120 252L147 286L160 254ZM197 199L216 225L187 242L199 252L175 286L160 254Z" fill={cloak}/>
        <path d="M142 177L138 204Q160 222 183 202L177 174" fill={skin}/>
        <path d="M115 119Q113 76 157 73Q204 70 208 120L198 165Q184 196 160 200Q131 191 121 164Z" fill={skin}/>
        <path d="M118 119L107 115Q99 131 116 144M204 116L214 113Q222 133 202 144" fill={skin}/>
        {(race === 'Elf' || race === 'Gnome') && <path d="M117 122L84 100L105 145L121 150M203 121L236 100L216 146L201 150" fill={skin}/>}
        <path d="M112 122Q93 72 140 60Q198 42 216 102L206 131L198 95Q171 111 145 88L127 110L121 140Z" fill="#514439"/>
        <path d="M117 104Q124 74 146 72M134 91Q163 66 191 78M175 88L202 101" fill="none" stroke="#9d886b"/>
        {race === 'Tiefling' && <><path d="M127 76Q90 48 113 21Q110 53 141 64M184 68Q219 45 208 20Q239 51 198 80" fill="#806653"/><path d="M128 129L148 129M176 129L196 127" stroke="#ffdb7b" strokeWidth="5"/></>}
        <path d="M128 122L147 119M174 119L195 121" strokeWidth="3"/>
        <path d="M129 132Q140 126 149 132M173 132Q184 126 194 131" fill="none"/>
        <circle cx="140" cy="131" r="2.6" fill="#46534b"/><circle cx="182" cy="131" r="2.6" fill="#46534b"/>
        <path d="M160 130L155 153L165 155M147 170Q160 176 177 168M132 145L137 152M187 145L183 153" fill="none" strokeWidth="1.2"/>
        {race === 'Dwarf' && <><path d="M121 146Q135 166 160 160Q186 165 199 145L195 197L180 231L159 247L139 228L124 196Z" fill="#77604a"/><path d="M140 177L174 219M177 177L143 219M144 191L174 233M174 191L145 233M160 168V240" fill="none" stroke="#baa07b"/><rect x="149" y="226" width="23" height="8" fill="#ae8a42"/></>}
        {race === 'Gnome' && <><circle cx="139" cy="131" r="15" fill="none" stroke="#89703d" strokeWidth="3"/><circle cx="183" cy="131" r="15" fill="none" stroke="#89703d" strokeWidth="3"/><path d="M154 130H168"/></>}
        {characterClass === 'Artificer' && <><path d="M118 93Q159 82 202 94" stroke="#6f4c2b" strokeWidth="12"/><circle cx="140" cy="88" r="15" fill="#9d824a"/><circle cx="181" cy="88" r="15" fill="#9d824a"/><circle cx="140" cy="88" r="10" fill="#a5b7a6"/><circle cx="181" cy="88" r="10" fill="#a5b7a6"/><path d="M80 254L100 235L132 303L111 317Z" fill="#825f3e"/><circle cx="196" cy="269" r="33" fill="#aa873e" strokeWidth="4"/><path d="M196 231V245M196 294V309M158 269H172M221 269H235M170 243L180 253M213 286L223 296M170 295L180 285M213 252L223 242" strokeWidth="5"/><circle cx="196" cy="269" r="20" fill="#aec4ab"/><path d="M187 269L196 253L205 269L196 285Z" fill="#ebdeb5"/></>}
        {characterClass === 'Wizard' && <><path d="M111 84L155 21L205 88Q162 75 111 84Z" fill={cloak}/><path d="M92 252Q125 239 159 257Q194 238 229 251L218 315Q184 303 159 323Q130 305 101 316Z" fill="#dfce9d"/><path d="M159 257V323M108 264L145 270M108 277L145 284M180 270L212 263M178 285L209 278" fill="none"/><path d="M172 234Q209 215 188 199Q173 187 197 173" fill="none" stroke="#8ca698" strokeWidth="4"/></>}
        {characterClass === 'Rogue' && <><path d="M103 156Q85 82 159 47Q229 83 218 155L200 112L174 83L153 99L125 103Z" fill={cloak}/><path d="M88 293L130 230L134 257L102 307ZM223 298L189 232L185 261L208 311Z" fill="#c4c9bc"/><path d="M90 286L112 301M203 299L224 286" stroke="#b19053" strokeWidth="6"/></>}
        {characterClass === 'Paladin' && <><path d="M70 245L91 211L123 216L106 255ZM197 217L230 211L252 244L217 255Z" fill="#aab3a5"/><path d="M119 238L160 253L202 238L194 304L160 324L126 304Z" fill="#919e93"/><path d="M160 264L166 281L183 285L169 295L171 312L160 303L148 312L151 295L136 285L154 281Z" fill="#d2b461"/></>}
        {characterClass === 'Bard' && <><path d="M114 97Q100 61 153 59L200 84Z" fill="#804853"/><path d="M181 75Q203 23 224 29Q223 56 181 75Z" fill="#bba47a"/><ellipse cx="183" cy="281" rx="31" ry="41" transform="rotate(25 183 281)" fill="#b68a4c"/><path d="M186 270L222 205L232 209L199 277" fill="#7a5734"/><circle cx="185" cy="279" r="10" fill="#473426"/><path d="M176 305L226 209M180 307L230 211M169 304L193 315" stroke="#e2c897" strokeWidth="1"/></>}
        <path d="M74 319L87 272M96 318L104 287M238 319L230 282" fill="none" stroke="#b9ac83" opacity=".6"/>
        <path d="M59 319L70 242Q84 210 123 202L139 189H182L198 204Q241 213 252 245L266 319Z" fill={`url(#${id}-hatch)`} stroke="none"/>
      </g>
      <g fill="none" stroke="#59452d"><path d="M23 85V20H91M229 20H297V85M23 255V322H91M229 322H297V255" strokeWidth="2"/><path d="M28 79V25H85M235 25H292V79M28 261V317H85M235 317H292V261"/><path d="M10 32L23 14L36 32L23 45ZM284 32L297 14L310 32L297 45ZM10 309L23 291L36 309L23 327ZM284 309L297 291L310 309L297 327Z" fill="#c3aa77"/></g>
    </svg>
  );
}
