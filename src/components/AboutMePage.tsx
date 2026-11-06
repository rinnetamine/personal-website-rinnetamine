import { useCallback, useState } from 'react';
import { CHARACTER_PROFILE, D20_QUIPS } from '../data/character';
import { CharacterPortrait } from './CharacterPortrait';

interface ShieldStat {
  key: string;
  label: string;
  value: string;
  mod: number;
  desc: string;
}

const ABILITY_SHIELDS: ShieldStat[] = [
  {
    key: 'STR',
    label: 'STR',
    value: '17',
    mod: 3,
    desc: 'Hardware deployment, workstation engineering & heavy-duty infrastructure.',
  },
  {
    key: 'DEX',
    label: 'DEX',
    value: '15',
    mod: 2,
    desc: 'Rapid ticket triage, handheld console modding & precision videography.',
  },
  {
    key: 'CON',
    label: 'CON',
    value: '16',
    mod: 3,
    desc: 'High-uptime resilience balancing enterprise IT at Swedbank with B.Sc. Computer Science.',
  },
  {
    key: 'INT',
    label: 'INT',
    value: '20',
    mod: 5,
    desc: 'Full-stack architecture, C#, Laravel, WebGL, AI prototyping & optical network Digital Twins.',
  },
  {
    key: 'WIS',
    label: 'WIS',
    value: '11',
    mod: 0,
    desc: 'Root-cause diagnostics, schematic verification & independent problem-solving.',
  },
  {
    key: 'CHA',
    label: 'CHA',
    value: '10',
    mod: 0,
    desc: 'Trilingual guild communication (Russian, English C1, Latvian B2) & team collaboration.',
  },
];

const ATTACKS_SPELLS = [
  {
    name: 'TypeScript',
    detail: 'Strict type-safe architecture for interactive 3D WebGL & React applications (+8 Spell Attack).',
  },
  {
    name: 'React',
    detail: 'Component state machines, custom hooks & reactive UI engineering (+8 Spell Attack).',
  },
  {
    name: 'WebGL',
    detail: 'Three.js / R3F procedural 3D geometry, PBR shaders & interactive hardware simulations (+7 Spell Attack).',
  },
  {
    name: 'C#',
    detail: 'Engineered, debugged & defended C# desktop/backend applications at OFFSEQ & RVT (+7 Spell Attack).',
  },
  {
    name: 'Laravel',
    detail: 'Full-lifecycle PHP/Laravel web systems built during AVBALTIC internship & Timerr platform (+7 Spell Attack).',
  },
  {
    name: 'Node.js',
    detail: 'Full-stack tooling, REST APIs & open-data integrations for hackathon prototypes (+6 Spell Attack).',
  },
];

const QUEST_BANNER_ITEMS = [
  {
    id: 'swedbank',
    title: 'Swedbank',
    subtitle: 'IT Support Trainee',
    period: '08/2026 – Present · Riga, Latvia',
    details:
      'First-line End User IT Support Trainee resolving hardware, software, Active Directory, and network incidents via ticketing & phone.',
    link: 'https://www.swedbank.com/',
    linkLabel: 'swedbank.com',
  },
  {
    id: 'lmt',
    title: 'LMT Optical',
    subtitle: 'Digital Twin Intern',
    period: '07/2026 – 08/2026 · Paid Internship',
    details:
      'Constructed and verified a digital twin of LMT’s optical network from engineering schematics inside the Network IS. Endorsed by Senior Engineer Valdemārs Grimms.',
    link: 'https://www.lmt.lv/',
    linkLabel: 'lmt.lv',
  },
  {
    id: 'varam',
    title: 'VARAM',
    subtitle: 'Hackathon Winner\n“My VSAA”',
    period: '10/2026 · Team “BornDigital”',
    details:
      'Award-winning Open Data & AI Hackathon prototype unifying VSAA social services on latvija.lv.',
    link: 'https://github.com/rinnetamine/varam-and-lata-hackathon',
    linkLabel: 'GitHub Repo',
  },
  {
    id: 'tsi',
    title: 'TSI',
    subtitle: 'Computer Science',
    period: '09/2026 – Present · EQF Level 6',
    details:
      'Bachelor’s studies in Computer Science at Transport and Telecommunication Institute, following Programming Technician diploma at RVT.',
    link: 'https://tsi.lv/',
    linkLabel: 'tsi.lv',
  },
];

export function AboutMePage() {
  const [pose, setPose] = useState<'profile' | 'front'>('profile');
  const [toast, setToast] = useState<{ title: string; text: string; link?: string; linkLabel?: string } | null>(null);

  const rollCheck = useCallback((label: string, mod: number, context: string) => {
    const raw = Math.floor(Math.random() * 20) + 1;
    const total = raw + mod;
    const modSign = mod >= 0 ? `+${mod}` : `${mod}`;
    const quip = D20_QUIPS[raw] ?? context;
    setToast({
      title: `🎲 ${label} Roll: ${raw} (${modSign}) = ${total}`,
      text: quip,
    });
  }, []);

  return (
    <main id="content" className="tavern" aria-label="About Artjoms Dvils — D&D Character Sheet">
      {/* Dark-Oak Wooden Tavern Table Surface & Flickering Candlelight */}
      <div className="tavern__surface" aria-hidden="true" />
      <div className="tavern__candlelight tavern__candlelight--left" aria-hidden="true" />
      <div className="tavern__candlelight tavern__candlelight--right" aria-hidden="true" />

      {/* Surrounding Tavern Table Props (Candles & Polyhedral Dice on Left & Right Margins) */}
      <div className="tavern__props" aria-hidden="true">
        {/* Top-Left & Top-Right Pillar Wax Candles */}
        <div className="tavern-pillar-candle tavern-pillar-candle--left">
          <div className="tavern-pillar-candle__body" />
          <div className="tavern-pillar-candle__flame" />
        </div>
        <div className="tavern-pillar-candle tavern-pillar-candle--right">
          <div className="tavern-pillar-candle__body" />
          <div className="tavern-pillar-candle__flame" />
        </div>

        {/* Top Header Flanking Dice */}
        <button
          type="button"
          className="table-die table-die--top-left"
          onClick={() => rollCheck('Perception', 3, 'Spotted a hidden Easter egg on the tavern table!')}
          title="Roll d20"
        >
          <span>20</span>
        </button>
        <button
          type="button"
          className="table-die table-die--top-right"
          onClick={() => rollCheck('Arcana', 5, 'Deciphered ancient network schematics on the first pass!')}
          title="Roll d20"
        >
          <span>20</span>
        </button>

        {/* Left Margin Polyhedral Dice */}
        <button
          type="button"
          className="table-die table-die--left-1"
          onClick={() => rollCheck('Strength', 3, 'Workstation rack deployed with effortless precision.')}
          title="Roll d20"
        >
          <span>20</span>
        </button>
        <button
          type="button"
          className="table-die table-die--left-2"
          onClick={() => rollCheck('Dexterity', 2, 'Handheld console shell swapped in record time!')}
          title="Roll d20"
        >
          <span>20</span>
        </button>
        <button
          type="button"
          className="table-die table-die--left-3"
          onClick={() => rollCheck('Intelligence', 5, 'Compiled C# & TypeScript modules with zero warnings.')}
          title="Roll d12"
        >
          <span>12</span>
        </button>
        <button
          type="button"
          className="table-die table-die--left-4"
          onClick={() => rollCheck('Initiative', 3, 'Arrived 10 minutes early — reliable & punctual.')}
          title="Roll d8"
        >
          <span>8</span>
        </button>

        {/* Right Margin Polyhedral Dice */}
        <button
          type="button"
          className="table-die table-die--right-1"
          onClick={() => rollCheck('Constitution', 3, 'Powered by fresh espresso and rare niche fragrances.')}
          title="Roll d10"
        >
          <span>6</span>
        </button>
        <button
          type="button"
          className="table-die table-die--right-2"
          onClick={() => rollCheck('Wisdom', 0, 'LMT Optical Digital Twin verified with 100% accuracy.')}
          title="Roll d6"
        >
          <span>5</span>
        </button>
        <button
          type="button"
          className="table-die table-die--right-3"
          onClick={() => rollCheck('Charisma', 0, 'Switched seamlessly between Russian, English C1, and Latvian B2.')}
          title="Roll d20"
        >
          <span>12</span>
        </button>
        <button
          type="button"
          className="table-die table-die--right-4"
          onClick={() => rollCheck('Luck', 4, 'Award-winning "My VSAA" prototype dazzles the hackathon jury!')}
          title="Roll d20"
        >
          <span>20</span>
        </button>
      </div>

      {/* Interactive Roll / Quest Inspection Toast */}
      {toast && (
        <div className="dnd-toast" role="status" aria-live="polite">
          <div className="dnd-toast__body">
            <strong>{toast.title}</strong>
            <span>{toast.text}</span>
            {toast.link && (
              <a href={toast.link} target="_blank" rel="noreferrer" className="dnd-toast__link">
                ↗ Open {toast.linkLabel ?? 'Link'}
              </a>
            )}
          </div>
          <button
            type="button"
            className="dnd-toast__close"
            onClick={() => setToast(null)}
            aria-label="Close notification"
          >
            ✕
          </button>
        </div>
      )}

      {/* =====================================================================
          LANDSCAPE WEATHERED PARCHMENT D&D CHARACTER SHEET
         ===================================================================== */}
      <article className="sheet">
        {/* Ornate Filigree Inner Border Frame */}
        <div className="sheet__filigree" aria-hidden="true">
          <span className="filigree-corner filigree-corner--tl" />
          <span className="filigree-corner filigree-corner--tr" />
          <span className="filigree-corner filigree-corner--bl" />
          <span className="filigree-corner filigree-corner--br" />
        </div>

        <div className="sheet__layout">
          {/* =================================================================
              LEFT ZONE: ARCHED RIBBON + BEADED MEDALLION HERO + LANGUAGES SCROLL
             ================================================================= */}
          <section className="sheet__hero-zone" aria-label="Character Identity and Portrait">
            {/* Arched Double-Ribbon Banner Overlapping Top of Medallion */}
            <header className="hero-banner">
              <svg className="hero-banner__svg" viewBox="0 0 460 120" role="presentation">
                <defs>
                  <linearGradient id="ribbon-grad" x1="0%" y1="0%" x2="100%" y2="0%">
                    <stop offset="0%" stopColor="#c6a97e" />
                    <stop offset="20%" stopColor="#e8d5b5" />
                    <stop offset="50%" stopColor="#f5e8ce" />
                    <stop offset="80%" stopColor="#e8d5b5" />
                    <stop offset="100%" stopColor="#c6a97e" />
                  </linearGradient>
                  <path id="curve-name" d="M 78,56 Q 230,18 382,56" />
                  <path id="curve-sub" d="M 88,78 Q 230,44 372,78" />
                  <path id="curve-align" d="M 132,107 Q 230,86 328,107" />
                </defs>

                {/* Left Ribbon Tail */}
                <path
                  d="M 82,42 L 26,64 L 46,80 L 32,102 L 94,82 Z"
                  fill="#b8986c"
                  stroke="#23170d"
                  strokeWidth="2.2"
                  strokeLinejoin="round"
                />
                <path d="M 82,74 L 66,90 L 92,82 Z" fill="#6e5232" stroke="#23170d" strokeWidth="1.8" />

                {/* Right Ribbon Tail */}
                <path
                  d="M 378,42 L 434,64 L 414,80 L 428,102 L 366,82 Z"
                  fill="#b8986c"
                  stroke="#23170d"
                  strokeWidth="2.2"
                  strokeLinejoin="round"
                />
                <path d="M 378,74 L 394,90 L 368,82 Z" fill="#6e5232" stroke="#23170d" strokeWidth="1.8" />

                {/* Lower Arched Sub-Ribbon ("Chaotic Builder") */}
                <path
                  d="M 118,86 Q 230,62 342,86 L 332,115 Q 230,93 128,115 Z"
                  fill="url(#ribbon-grad)"
                  stroke="#23170d"
                  strokeWidth="2.2"
                />

                {/* Main Arched Top Ribbon ("ARTJOMS DVILS / Techno-Artificer Lvl 28") */}
                <path
                  d="M 66,34 Q 230,-4 394,34 L 382,88 Q 230,52 78,88 Z"
                  fill="url(#ribbon-grad)"
                  stroke="#23170d"
                  strokeWidth="2.5"
                />
                {/* Inner ink stitch line */}
                <path
                  d="M 72,38 Q 230,2 388,38 M 82,83 Q 230,47 378,83"
                  fill="none"
                  stroke="rgba(50, 32, 14, 0.45)"
                  strokeWidth="1.2"
                />

                {/* Curved Text on Ribbons */}
                <text className="hero-banner__name" fill="#1e130a">
                  <textPath href="#curve-name" startOffset="50%" textAnchor="middle">
                    ARTJOMS DVILS
                  </textPath>
                </text>
                <text className="hero-banner__role" fill="#2c1d10">
                  <textPath href="#curve-sub" startOffset="50%" textAnchor="middle">
                    Techno-Artificer Lvl 28
                  </textPath>
                </text>
                <text className="hero-banner__align" fill="#23170d">
                  <textPath href="#curve-align" startOffset="50%" textAnchor="middle">
                    Chaotic Builder
                  </textPath>
                </text>
              </svg>
            </header>

            {/* Beaded Circular Medallion + Full-Body Scythe Character */}
            <div
              className="hero-medallion"
              onClick={() => {
                setPose((p) => (p === 'profile' ? 'front' : 'profile'));
                rollCheck(
                  'Dragon-Bone Scythe',
                  8,
                  'Artjoms swings the Dragon-Bone Scythe — critical hit on technical debt! (Clicked portrait to switch stance)',
                );
              }}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  setPose((p) => (p === 'profile' ? 'front' : 'profile'));
                  rollCheck(
                    'Dragon-Bone Scythe',
                    8,
                    'Artjoms swings the Dragon-Bone Scythe — critical hit on technical debt! (Switched stance)',
                  );
                }
              }}
              title="Click to switch character stance & roll a signature Scythe attack!"
            >
              <CharacterPortrait variant={pose} />
            </div>

            {/* Bottom-Left Hanging Scroll Pennant: Languages */}
            <div className="lang-pennant" aria-label="Spoken Languages">
              <div className="scroll-rod scroll-rod--sm" aria-hidden="true" />
              <div className="lang-pennant__body">
                <h2 className="lang-pennant__title">Languages</h2>
                <ul className="lang-pennant__list">
                  <li>Russian</li>
                  <li>English C1</li>
                  <li>Latvian B2</li>
                </ul>
              </div>
            </div>
          </section>

          {/* =================================================================
              CENTER ZONE: 3x3 HERALDIC STAT SHIELDS + ATTACKS & SPELLS
             ================================================================= */}
          <section className="sheet__center-zone" aria-label="Ability Scores, Combat Stats, and Spells">
            {/* 6 Ability Score Shields (Rows 1 & 2) + 3 Combat Badges (Row 3) */}
            <div className="shield-grid">
              {ABILITY_SHIELDS.map((stat) => (
                <button
                  key={stat.key}
                  type="button"
                  className="stat-shield"
                  onClick={() => rollCheck(stat.key, stat.mod, stat.desc)}
                  title={`${stat.desc} (Click to roll d20)`}
                >
                  <svg className="stat-shield__bg" viewBox="0 0 96 112" aria-hidden="true">
                    <path
                      d="M 8,10 Q 48,16 88,10 L 88,54 Q 88,92 48,106 Q 8,92 8,54 Z"
                      fill="#d7c29d"
                      stroke="#23170d"
                      strokeWidth="3"
                    />
                    <path
                      d="M 14,16 Q 48,21 82,16 L 82,53 Q 82,86 48,99 Q 14,86 14,53 Z"
                      fill="none"
                      stroke="#4a3520"
                      strokeWidth="1.5"
                    />
                  </svg>
                  <span className="stat-shield__label">{stat.label}</span>
                  <strong className="stat-shield__val">{stat.value}</strong>
                  <span className="stat-shield__dots" aria-hidden="true">
                    •••
                  </span>
                </button>
              ))}

              {/* Row 3, Col 1: AC 18 Shield */}
              <button
                type="button"
                className="stat-shield stat-shield--combat"
                onClick={() =>
                  rollCheck('Armor Class', 4, 'Active Directory & Ticketing Shield deflects incoming system outages!')
                }
                title="Armor Class 18 — Click to test defense"
              >
                <svg className="stat-shield__bg" viewBox="0 0 96 112" aria-hidden="true">
                  <path
                    d="M 8,10 Q 48,16 88,10 L 88,54 Q 88,92 48,106 Q 8,92 8,54 Z"
                    fill="#d7c29d"
                    stroke="#23170d"
                    strokeWidth="3"
                  />
                  <path
                    d="M 14,16 Q 48,21 82,16 L 82,53 Q 82,86 48,99 Q 14,86 14,53 Z"
                    fill="none"
                    stroke="#4a3520"
                    strokeWidth="1.5"
                  />
                </svg>
                <span className="stat-shield__label">AC</span>
                <strong className="stat-shield__val">18</strong>
              </button>

              {/* Row 3, Col 2: Initiative +3 Shield */}
              <button
                type="button"
                className="stat-shield stat-shield--combat"
                onClick={() =>
                  rollCheck(
                    'Initiative',
                    3,
                    'Fast Learner & Punctual — independently masters new systems in record time (LMT Senior Engineer endorsed)!',
                  )
                }
                title="Initiative +3 — Click to roll initiative"
              >
                <svg className="stat-shield__bg" viewBox="0 0 96 112" aria-hidden="true">
                  <path
                    d="M 8,10 Q 48,16 88,10 L 88,54 Q 88,92 48,106 Q 8,92 8,54 Z"
                    fill="#d7c29d"
                    stroke="#23170d"
                    strokeWidth="3"
                  />
                  <path
                    d="M 14,16 Q 48,21 82,16 L 82,53 Q 82,86 48,99 Q 14,86 14,53 Z"
                    fill="none"
                    stroke="#4a3520"
                    strokeWidth="1.5"
                  />
                </svg>
                <span className="stat-shield__label stat-shield__label--sm">Initiative</span>
                <strong className="stat-shield__val">+3</strong>
              </button>

              {/* Row 3, Col 3: Golden Circular HP 100 Medallion */}
              <button
                type="button"
                className="hp-medallion"
                onClick={() =>
                  rollCheck('Vitality (HP)', 5, 'Full 100/100 HP — powered by espresso, tabletop D&D, and rare perfumes!')
                }
                title="HP 100 — Click to roll vitality check"
              >
                <span className="hp-medallion__label">HP</span>
                <strong className="hp-medallion__val">100</strong>
              </button>
            </div>

            {/* Attacks & Spells (2x3 Grid of Beveled Parchment Plaques) */}
            <div className="attacks-spells">
              <h2 className="attacks-spells__title">Attacks &amp; Spells</h2>
              <div className="attacks-spells__grid">
                {ATTACKS_SPELLS.map((spell) => (
                  <button
                    key={spell.name}
                    type="button"
                    className="spell-plaque"
                    onClick={() => rollCheck(spell.name, 7, spell.detail)}
                    title={spell.detail}
                  >
                    {spell.name}
                  </button>
                ))}
              </div>
            </div>
          </section>

          {/* =================================================================
              RIGHT ZONE: TALL HANGING SCROLL BANNER ("Quest Log & Features")
             ================================================================= */}
          <section className="sheet__quest-zone" aria-label="Quest Log and Features">
            <div className="quest-banner">
              {/* Top Turned Wooden/Brass Scroll Rod */}
              <div className="scroll-rod scroll-rod--lg" aria-hidden="true" />

              <div className="quest-banner__body">
                <h2 className="quest-banner__heading">
                  Quest Log
                  <br />
                  &amp; Features
                </h2>

                <ul className="quest-banner__list">
                  {QUEST_BANNER_ITEMS.map((q) => (
                    <li key={q.id} className="quest-banner__item">
                      <button
                        type="button"
                        className="quest-banner__btn"
                        onClick={() =>
                          setToast({
                            title: `📜 ${q.title} — ${q.subtitle.replace('\n', ' ')} (${q.period})`,
                            text: q.details,
                            link: q.link,
                            linkLabel: q.linkLabel,
                          })
                        }
                      >
                        <strong className="quest-banner__org">{q.title}</strong>
                        <span className="quest-banner__role">{q.subtitle}</span>
                      </button>
                    </li>
                  ))}
                </ul>

                {/* Subtle Social Links tucked at the tip of the scroll */}
                <div className="quest-banner__socials">
                  <a
                    href={CHARACTER_PROFILE.github}
                    target="_blank"
                    rel="noreferrer"
                    title="GitHub: @rinnetamine"
                  >
                    GitHub ↗
                  </a>
                  <span>·</span>
                  <a
                    href={CHARACTER_PROFILE.linkedin}
                    target="_blank"
                    rel="noreferrer"
                    title="LinkedIn: Artjoms Dvils"
                  >
                    LinkedIn ↗
                  </a>
                </div>
              </div>
            </div>
          </section>
        </div>
      </article>
    </main>
  );
}
