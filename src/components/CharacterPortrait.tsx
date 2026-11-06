/**
 * Full-body ink, crosshatch & watercolor illustration of Artjoms Dvils as the
 * "Techno-Artificer" (horned, winged warrior in VSAA steel pauldron & red boots,
 * wielding a twin-bladed holographic dragon-skull scythe that breaks outside the
 * beaded circular medallion frame).
 */
export function CharacterPortrait() {
  // 36 beads around the circular medallion frame (cx=230, cy=235, r=168)
  const beads = Array.from({ length: 36 }, (_, i) => {
    const angle = (i / 36) * Math.PI * 2;
    return {
      cx: 230 + Math.cos(angle) * 168,
      cy: 235 + Math.sin(angle) * 168,
    };
  });

  return (
    <svg
      className="hero-medallion-svg"
      viewBox="0 0 460 450"
      role="img"
      aria-label="Artjoms Dvils — Techno-Artificer wielding a twin-bladed holographic dragon-skull scythe"
    >
      <defs>
        {/* Holographic rainbow/iridescent blade gradient */}
        <linearGradient id="holo-blade-top" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="18%" stopColor="#67e8f9" />
          <stop offset="38%" stopColor="#f472b6" />
          <stop offset="58%" stopColor="#c084fc" />
          <stop offset="78%" stopColor="#fde047" />
          <stop offset="94%" stopColor="#4ade80" />
          <stop offset="100%" stopColor="#38bdf8" />
        </linearGradient>

        <linearGradient id="holo-blade-bot" x1="100%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="20%" stopColor="#f472b6" />
          <stop offset="42%" stopColor="#a855f7" />
          <stop offset="64%" stopColor="#38bdf8" />
          <stop offset="84%" stopColor="#4ade80" />
          <stop offset="100%" stopColor="#fde047" />
        </linearGradient>

        {/* Aged parchment interior wash */}
        <radialGradient id="medallion-bg" cx="50%" cy="48%" r="52%">
          <stop offset="0%" stopColor="#efe4ce" />
          <stop offset="65%" stopColor="#d8c6a8" />
          <stop offset="100%" stopColor="#b59d79" />
        </radialGradient>

        {/* Metallic dark iron rim gradient */}
        <linearGradient id="iron-rim" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#8c7b65" />
          <stop offset="50%" stopColor="#4f4335" />
          <stop offset="100%" stopColor="#2b231b" />
        </linearGradient>

        {/* Crimson leather boots gradient */}
        <linearGradient id="crimson-boot" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#dc2626" />
          <stop offset="55%" stopColor="#991b1b" />
          <stop offset="100%" stopColor="#450a0a" />
        </linearGradient>

        {/* Steel armor gradient */}
        <linearGradient id="steel-plate" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#e2e8f0" />
          <stop offset="50%" stopColor="#94a3b8" />
          <stop offset="100%" stopColor="#334155" />
        </linearGradient>
      </defs>

      {/* =================================================================
          1. BEADED CIRCULAR MEDALLION FRAME
         ================================================================= */}
      <g className="medallion-ring">
        {/* Outer drop shadow */}
        <circle cx="230" cy="239" r="181" fill="rgba(28, 16, 6, 0.38)" />
        {/* Outer iron ring */}
        <circle cx="230" cy="235" r="180" fill="url(#iron-rim)" stroke="#23170d" strokeWidth="2.5" />
        <circle cx="230" cy="235" r="156" fill="url(#medallion-bg)" stroke="#23170d" strokeWidth="2.5" />

        {/* Sculpted beads around the ring */}
        {beads.map((b, idx) => (
          <g key={idx}>
            <circle cx={b.cx} cy={b.cy} r="7.5" fill="#9c8b74" stroke="#23170d" strokeWidth="1.6" />
            <circle cx={b.cx - 2} cy={b.cy - 2} r="2.3" fill="#e7dac6" />
          </g>
        ))}

        {/* Watercolor smoke clouds & ground ink crosshatching inside medallion */}
        <path
          d="M110 290 Q95 250 135 235 Q155 200 195 220 Q255 190 295 230 Q345 240 335 290 Z"
          fill="rgba(160, 142, 118, 0.25)"
        />
        <ellipse cx="235" cy="348" rx="108" ry="20" fill="rgba(45, 30, 15, 0.35)" />
        <path
          d="M135 348 L335 348 M155 356 L315 356 M180 363 L295 363"
          stroke="#3b2816"
          strokeWidth="1.8"
          strokeLinecap="round"
        />
      </g>

      {/* =================================================================
          2. DRACONIC BAT WING (RIGHT BACK)
         ================================================================= */}
      <g className="warrior-wing">
        {/* Wing arm bone */}
        <path
          d="M250 185 L312 118 L392 152 L422 215"
          fill="none"
          stroke="#23170d"
          strokeWidth="5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {/* Wing thumb claw at bend */}
        <path d="M312 118 L302 102 L320 112 Z" fill="#1e1510" />
        {/* Leathery wing membrane */}
        <path
          d="M250 185 L312 118 L392 152 L418 228 Q384 202 365 238 Q342 198 318 230 Q294 195 262 215 Z"
          fill="#5c4742"
          stroke="#1e130c"
          strokeWidth="2.4"
          strokeLinejoin="round"
        />
        {/* Inner wing ribs */}
        <path
          d="M312 118 L365 238 M312 118 L318 230"
          stroke="#2a1b14"
          strokeWidth="2.2"
        />
      </g>

      {/* =================================================================
          3. DANGLING BELT CHAINS (2x D20 DICE + GOLD MEDALLION)
         ================================================================= */}
      <g className="belt-chains">
        {/* Chain 1 -> Small White d20 */}
        <path d="M276 254 Q282 280 272 302" fill="none" stroke="#23170d" strokeWidth="2.5" strokeDasharray="3 3" />
        <polygon
          points="272,298 282,304 282,315 272,321 262,315 262,304"
          fill="#e2e8f0"
          stroke="#1e130c"
          strokeWidth="1.8"
        />
        <path d="M262 304 L282 304 L272 316 Z" fill="none" stroke="#1e130c" strokeWidth="1" />

        {/* Chain 2 -> Larger Silver d20 */}
        <path d="M286 248 Q304 268 308 284" fill="none" stroke="#23170d" strokeWidth="2.5" strokeDasharray="3 3" />
        <polygon
          points="310,278 325,286 325,302 310,310 295,302 295,286"
          fill="#cbd5e1"
          stroke="#1e130c"
          strokeWidth="2"
        />
        <path d="M295 286 L325 286 L310 303 Z M310 278 L310 310" fill="none" stroke="#1e130c" strokeWidth="1.1" />

        {/* Chain 3 -> Gold Medallion Coin */}
        <path d="M282 254 Q292 292 296 322" fill="none" stroke="#23170d" strokeWidth="2.5" strokeDasharray="3 3" />
        <circle cx="297" cy="332" r="13" fill="#eab308" stroke="#1e130c" strokeWidth="2" />
        <circle cx="297" cy="332" r="9" fill="none" stroke="#78350f" strokeWidth="1.2" strokeDasharray="2 2" />
      </g>

      {/* =================================================================
          4. CROUCHING WARRIOR BODY, ARMOR, HEAD & RED BOOTS
         ================================================================= */}
      <g className="warrior-body">
        {/* Crouching Legs / Charcoal Trousers */}
        <path
          d="M214 244 Q158 238 152 268 Q150 292 178 304 L208 294 Q196 274 228 268 Z"
          fill="#3f3a36"
          stroke="#1a120b"
          strokeWidth="2.5"
        />
        <path
          d="M242 246 Q284 252 284 288 Q284 312 260 322 L232 304 Q244 278 226 266 Z"
          fill="#332e2a"
          stroke="#1a120b"
          strokeWidth="2.5"
        />

        {/* Left Crimson Combat Boot */}
        <g>
          <path
            d="M174 292 L208 286 L214 328 Q214 344 190 346 L154 344 Q140 340 144 322 Q148 308 172 310 Z"
            fill="url(#crimson-boot)"
            stroke="#1a0d08"
            strokeWidth="2.6"
          />
          {/* Boot sole & straps */}
          <path d="M143 336 Q175 348 214 336 L214 345 Q175 356 143 343 Z" fill="#29150e" stroke="#1a0d08" strokeWidth="2" />
          <path d="M174 300 L206 296 M172 310 L208 306" stroke="#450a0a" strokeWidth="2.6" />
          <ellipse cx="164" cy="324" rx="12" ry="7" fill="rgba(255,255,255,0.22)" />
        </g>

        {/* Right Crimson Combat Boot */}
        <g>
          <path
            d="M238 308 L272 308 L276 356 Q278 378 254 380 L232 378 Q218 372 222 354 Q226 340 238 336 Z"
            fill="url(#crimson-boot)"
            stroke="#1a0d08"
            strokeWidth="2.6"
          />
          <path d="M221 366 Q248 378 277 366 L276 377 Q248 388 221 375 Z" fill="#29150e" stroke="#1a0d08" strokeWidth="2" />
          <path d="M238 320 L272 320 M238 332 L272 332" stroke="#450a0a" strokeWidth="2.6" />
          <ellipse cx="246" cy="354" rx="13" ry="8" fill="rgba(255,255,255,0.22)" />
        </g>

        {/* Armored Torso & Chainmail */}
        <path
          d="M196 176 L266 176 L278 248 L210 248 Z"
          fill="url(#steel-plate)"
          stroke="#1a120b"
          strokeWidth="2.5"
        />
        {/* Leather Chest Strap & Gold Medallion on Necklace */}
        <path d="M204 178 L264 244" stroke="#452712" strokeWidth="6" />
        <path d="M206 176 L195 232 L222 182" fill="none" stroke="#ca8a04" strokeWidth="2.2" />

        {/* Left Shoulder Pauldron */}
        <path
          d="M168 172 Q178 150 205 162 L198 196 Q172 192 168 172 Z"
          fill="url(#steel-plate)"
          stroke="#1a120b"
          strokeWidth="2.4"
        />

        {/* Right Shoulder Pauldron with Engraved "VSAA" Badge */}
        <path
          d="M254 166 Q284 156 298 186 Q302 212 276 218 L252 196 Z"
          fill="url(#steel-plate)"
          stroke="#1a120b"
          strokeWidth="2.5"
        />
        <ellipse cx="277" cy="192" rx="14" ry="10" transform="rotate(-18 277 192)" fill="#cbd5e1" stroke="#334155" strokeWidth="1.6" />
        <text
          x="277"
          y="195"
          textAnchor="middle"
          fill="#1e293b"
          fontSize="7.5"
          fontWeight="900"
          transform="rotate(-18 277 192)"
        >
          VSAA
        </text>

        {/* Right Forearm & Gauntlet (gripping lower scythe shaft) */}
        <path
          d="M272 208 L292 228 L256 248 L244 232 Z"
          fill="#64748b"
          stroke="#1a120b"
          strokeWidth="2.4"
        />

        {/* Left Arm & Extended Hand (gripping upper scythe shaft) */}
        <path
          d="M192 186 L154 198 L142 182 L182 168 Z"
          fill="#64748b"
          stroke="#1a120b"
          strokeWidth="2.4"
        />

        {/* Head, Pointed Ears, Spiky Dark Hair & Ridged Demon Horns */}
        <g className="warrior-head">
          {/* Pointed Ears */}
          <path d="M198 150 L182 142 L194 160 Z" fill="#e5c6a8" stroke="#1a120b" strokeWidth="2" />
          <path d="M242 150 L258 140 L246 160 Z" fill="#e5c6a8" stroke="#1a120b" strokeWidth="2" />

          {/* Face contour */}
          <path
            d="M196 132 Q196 112 220 112 Q244 112 244 132 L241 158 Q236 176 220 180 Q204 176 199 158 Z"
            fill="#ebd0b5"
            stroke="#1a120b"
            strokeWidth="2.4"
          />

          {/* Glowing Fierce Eyes & Brows */}
          <path d="M203 142 L216 146 M237 142 L224 146" stroke="#1a120b" strokeWidth="2.6" strokeLinecap="round" />
          <ellipse cx="210" cy="148" rx="4.5" ry="2.6" fill="#ffffff" stroke="#1a120b" strokeWidth="1.5" />
          <ellipse cx="230" cy="148" rx="4.5" ry="2.6" fill="#ffffff" stroke="#1a120b" strokeWidth="1.5" />
          <circle cx="210" cy="148" r="1.5" fill="#1a120b" />
          <circle cx="230" cy="148" r="1.5" fill="#1a120b" />

          {/* Nose & Determined Smirk */}
          <path d="M220 146 L218 158 L223 159" fill="none" stroke="#1a120b" strokeWidth="1.8" />
          <path d="M212 166 Q220 170 229 165" fill="none" stroke="#1a120b" strokeWidth="2" strokeLinecap="round" />

          {/* Spiky Dark Anime/Fantasy Hair */}
          <path
            d="M192 142 L182 126 L198 124 L194 104 L212 114 L222 96 L232 114 L250 102 L244 122 L260 126 L246 142 Q234 122 220 124 Q204 122 192 142 Z"
            fill="#261c18"
            stroke="#120c09"
            strokeWidth="2"
          />

          {/* Curved Ridged Tiefling Horns */}
          <path
            d="M204 118 Q174 106 168 78 Q182 96 212 110 Z"
            fill="#3e2c23"
            stroke="#120c09"
            strokeWidth="2.2"
          />
          <path
            d="M236 118 Q264 104 268 76 Q254 96 228 110 Z"
            fill="#3e2c23"
            stroke="#120c09"
            strokeWidth="2.2"
          />
        </g>
      </g>

      {/* =================================================================
          5. GIANT TWIN-BLADED HOLOGRAPHIC DRAGON-SKULL SCYTHE
             (Breaks out of the top-left and bottom-right of the medallion!)
         ================================================================= */}
      <g className="dragon-scythe">
        {/* Long Diagonal Wooden/Bone Staff Shaft */}
        <path
          d="M96 154 L366 296 L360 306 L90 164 Z"
          fill="#8c6239"
          stroke="#1e1208"
          strokeWidth="2.5"
        />

        {/* Gold Medallion Hanging from Upper Shaft */}
        <circle cx="195" cy="232" r="11" fill="#eab308" stroke="#1e1208" strokeWidth="2" />
        <circle cx="195" cy="232" r="7" fill="none" stroke="#78350f" strokeWidth="1.2" />

        {/* Grip Hands Overlapping the Staff */}
        <ellipse cx="144" cy="184" rx="10" ry="8" fill="#ebd0b5" stroke="#1a120b" strokeWidth="2.2" />
        <ellipse cx="248" cy="238" rx="10" ry="8" fill="#64748b" stroke="#1a120b" strokeWidth="2.2" />

        {/* TOP-LEFT SCYTHE BLADE & DRAGON SKULL MOUNT (Breaking out left!) */}
        <g className="scythe-head-top">
          {/* Curved Iridescent Rainbow Blade */}
          <path
            d="M98 148 Q16 184 36 312 Q52 238 114 166 Z"
            fill="url(#holo-blade-top)"
            stroke="#1a120b"
            strokeWidth="2.6"
          />
          {/* Inner holographic bevel line */}
          <path
            d="M92 158 Q32 192 40 288"
            fill="none"
            stroke="rgba(255,255,255,0.8)"
            strokeWidth="2.2"
          />

          {/* Sculpted Bone Dragon Skull & Vertebrae */}
          <path
            d="M142 182 Q122 154 96 146 L78 122 L86 144 L44 176 L88 166 Q112 170 132 190 Z"
            fill="#d6c7b2"
            stroke="#1e130a"
            strokeWidth="2.3"
            strokeLinejoin="round"
          />
          {/* Dragon skull eye socket */}
          <circle cx="84" cy="152" r="3.5" fill="#1e130a" />
        </g>

        {/* BOTTOM-RIGHT SCYTHE BLADE & DRAGON SKULL MOUNT (Breaking out bottom-right!) */}
        <g className="scythe-head-bottom">
          {/* Curved Iridescent Rainbow Blade */}
          <path
            d="M362 302 Q348 398 205 426 Q315 438 382 322 Z"
            fill="url(#holo-blade-bot)"
            stroke="#1a120b"
            strokeWidth="2.6"
          />
          <path
            d="M356 312 Q338 392 228 420"
            fill="none"
            stroke="rgba(255,255,255,0.8)"
            strokeWidth="2.2"
          />

          {/* Sculpted Bone Dragon Skull Mount */}
          <path
            d="M326 274 Q354 282 372 298 L392 276 L386 306 L396 346 L372 368 L364 322 Q346 302 320 284 Z"
            fill="#d6c7b2"
            stroke="#1e130a"
            strokeWidth="2.3"
            strokeLinejoin="round"
          />
          <circle cx="374" cy="318" r="3.5" fill="#1e130a" />
        </g>
      </g>
    </svg>
  );
}
