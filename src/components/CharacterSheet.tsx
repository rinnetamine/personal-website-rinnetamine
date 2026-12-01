import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  abilities,
  career,
  classes,
  dndSkills,
  experienceLevel,
  modifier,
  races,
  signed,
  traits,
  type Ability,
} from '../data/characterSheet';
import { MedallionPortrait } from './FantasyPortrait';
import { TavernScene } from './TavernScene';

const ABILITY_NAMES: Record<Ability, string> = {
  STR: 'Strength',
  DEX: 'Dexterity',
  CON: 'Constitution',
  INT: 'Intelligence',
  WIS: 'Wisdom',
  CHA: 'Charisma',
};
const skillDescriptions: Record<string, string> = {
  Athletics: 'Strength, climbing, swimming, and pushing through physical obstacles.',
  Acrobatics: 'Balance, agility, and keeping your footing when the ground shifts.',
  'Sleight of Hand': 'Careful hand movements and precise manipulation of small objects.',
  Stealth: 'Moving quietly and avoiding unwanted attention.',
  Arcana: 'Understanding magical forces, ancient symbols, and mysterious artifacts.',
  History: 'Recalling people, places, and lessons from the past.',
  Investigation: 'Following clues, testing explanations, and discovering how things fit together.',
  Nature: 'Recognizing plants, creatures, weather, and the rhythms of the natural world.',
  Religion: 'Understanding sacred traditions, deities, rites, and religious symbols.',
  'Animal Handling': 'Reading animal behavior and calming or guiding a creature.',
  Insight: 'Listening closely and recognizing intentions, emotions, and unspoken concerns.',
  Medicine: 'Assessing injuries, offering first aid, and recognizing signs of illness.',
  Perception: 'Noticing small details, hidden movement, and changes in your surroundings.',
  Survival: 'Finding your way, tracking signs, and adapting to unfamiliar terrain.',
  Deception: 'Creating a convincing disguise or story within a fictional encounter.',
  Intimidation: 'Projecting a commanding presence during a fictional confrontation.',
  Performance: 'Holding an audience’s attention through storytelling, music, or presentation.',
  Persuasion: 'Making a clear case and finding common ground through conversation.',
};
// Hand-drawn icons in the sheet's ink style, for traits and skills.
const INK_ICONS: Record<string, JSX.Element> = {
  question: <><path d="M3 4.5Q3 2.5 5 2.5H15Q17 2.5 17 4.5V11Q17 13 15 13H8L4.5 16.5V13Q3 13 3 11Z" /><path d="M8 6.2Q8 4.6 10 4.6Q12 4.6 12 6.2Q12 7.4 10 8.2V9.4" /><circle cx="10" cy="11" r=".4" /></>,
  lens: <><circle cx="8.5" cy="8.5" r="5" /><path d="M12.2 12.2L17 17" strokeWidth="2.2" /><path d="M6 7Q6.6 5.6 8 5.4" /></>,
  flag: <><path d="M4.5 2.5V17.5" /><path d="M4.5 3.5Q9 2 11 4T17 4.5L14.5 8L17 11.5Q13 12.5 11 10.8T4.5 11" /></>,
  cup: <><path d="M6 3H14V7.5Q14 11.5 10 11.5Q6 11.5 6 7.5Z" /><path d="M6 4.5Q3 4.5 3.5 7Q4 9 6.4 9M14 4.5Q17 4.5 16.5 7Q16 9 13.6 9" /><path d="M10 11.5V14.5M6.5 17H13.5L12.5 14.5H7.5Z" /></>,
  tray: <><path d="M3.5 13Q3.5 6 10 6Q16.5 6 16.5 13Z" /><path d="M2 13H18M10 6V4.5M8.8 4.5H11.2" /><path d="M6.5 11Q6.8 8.6 9 8" /></>,
  book: <><path d="M10 5Q7 3 3 3.5V15Q7 14.5 10 16.5Q13 14.5 17 15V3.5Q13 3 10 5Z" /><path d="M10 5V16.5M5 6.5Q6.8 6.4 8.3 7.2M5 9.5Q6.8 9.4 8.3 10.2M11.7 7.2Q13.2 6.4 15 6.5" /></>,
  handheld: <><rect x="1.5" y="6" width="17" height="8.5" rx="4.2" /><rect x="6.5" y="7.6" width="7" height="5.2" rx=".6" /><path d="M3.6 10.2H5.4M4.5 9.3V11.1" /><circle cx="15.6" cy="9.4" r=".5" /><circle cx="15.6" cy="11.2" r=".5" /></>,
  d20: <><path d="M10 2L17 6V14L10 18L3 14V6Z" /><path d="M10 6L14 12.5H6Z" /><path d="M10 2V6M17 6L14 12.5M3 6L6 12.5M10 18L6 12.5M10 18L14 12.5" /></>,
  camera: <><rect x="2" y="6" width="11" height="8.5" rx="1.4" /><path d="M13 9L18 6.5V14L13 11.5" /><circle cx="5" cy="4.2" r="1.7" /><circle cx="9.5" cy="4.2" r="1.7" /></>,
  headset: <><path d="M4 11V9Q4 3.5 10 3.5Q16 3.5 16 9V11" /><rect x="2.5" y="10" width="3.2" height="5" rx="1.2" /><rect x="14.3" y="10" width="3.2" height="5" rx="1.2" /><path d="M15.9 15V16Q15.9 17.5 13 17.5H11" /><circle cx="10.2" cy="17.5" r=".8" /></>,
  schematic: <><circle cx="4" cy="4.5" r="1.8" /><circle cx="16" cy="4.5" r="1.8" /><circle cx="10" cy="10.5" r="1.8" /><circle cx="4" cy="16" r="1.8" /><circle cx="16" cy="16" r="1.8" /><path d="M5.3 5.8L8.7 9.2M14.7 5.8L11.3 9.2M10 12.3V16H5.8M14.2 16H11.5" /></>,
  code: <><path d="M6.5 5L2.5 10L6.5 15M13.5 5L17.5 10L13.5 15M11.5 3.5L8.5 16.5" /></>,
  kanban: <><rect x="2.5" y="3" width="15" height="14" rx="1.2" /><path d="M7.5 3V17M12.5 3V17" /><rect x="3.8" y="5" width="2.4" height="2.2" rx=".3" /><rect x="3.8" y="8.6" width="2.4" height="2.2" rx=".3" /><rect x="8.8" y="5" width="2.4" height="2.2" rx=".3" /><rect x="13.8" y="5" width="2.4" height="2.2" rx=".3" /></>,
  scroll: <><path d="M5 4.5H15.5V14.5Q15.5 16.5 13.5 16.5H4.5" /><path d="M5 4.5Q3 4.5 3 6.2Q3 7.5 5 7.5V14.5Q5 16.5 3.5 16.5" /><path d="M7.5 8H13M7.5 10.5H13M7.5 13H11" /></>,
  laptop: <><rect x="4" y="4" width="12" height="8.5" rx="1" /><path d="M2 15.5H18L16.5 12.5H3.5Z" /><path d="M8.8 14H11.2" /></>,
  skull: <><path d="M5 13.5Q3 11.5 3 8.5Q3 3 10 3Q17 3 17 8.5Q17 11.5 15 13.5V16H5Z" /><circle cx="7.3" cy="9" r="1.6" /><circle cx="12.7" cy="9" r="1.6" /><path d="M10 11.2L9.2 12.8H10.8ZM8 16V14.5M10 16V14.5M12 16V14.5" /></>,
  heart: <><path d="M10 16.5Q3 12 3 7.5Q3 4 6.3 4Q8.6 4 10 6.4Q11.4 4 13.7 4Q17 4 17 7.5Q17 12 10 16.5Z" /><path d="M5.6 7.2Q5.8 5.9 7 5.7" /></>,
  linkedin: <><path d="M5 8V15M5 5V5.2M9 15V8M9 11Q9 8 12 8Q15 8 15 11V15" /></>,
  github: <><path d="M7 16Q3 17 3 13M7 18V15Q7 13.5 8 13Q4 12.5 4 8.5Q4 7 5 6Q4.6 4.5 5.2 3.5Q6.5 3.5 7.6 4.4Q10 3.8 12.4 4.4Q13.5 3.5 14.8 3.5Q15.4 4.5 15 6Q16 7 16 8.5Q16 12.5 12 13Q13 13.5 13 15V18" /></>,
  team: <><circle cx="7" cy="6.5" r="2.3" /><circle cx="13.5" cy="7.5" r="1.9" /><path d="M2.5 16Q2.5 11 7 11Q11.5 11 11.5 16M12.2 11.2Q17.5 10.6 17.5 15.5" /></>,
  mail: <><rect x="2.5" y="5" width="15" height="10.5" rx="1" /><path d="M3 5.5L10 11L17 5.5" /></>,
  key: <><circle cx="6.5" cy="7.5" r="3.6" /><circle cx="6.5" cy="7.5" r="1" /><path d="M9.2 10L16 16.8M13 13.8L14.8 12M14.8 15.6L16.4 14" /></>,
};

const ARC_OFFSET: Record<Ability, number> = { STR: 0, DEX: 24, CON: 42, INT: 38, WIS: 28, CHA: 4 };

function Shield() {
  return (
    <svg className="shield-svg" viewBox="0 0 92 96" aria-hidden="true" preserveAspectRatio="none">
      <path d="M12 26C3 26 3 40 10 44C4 49 5 60 14 60M80 26C89 26 89 40 82 44C88 49 87 60 78 60" fill="#e3cc9e" stroke="#2f2113" strokeWidth="2" />
      <path d="M18 12C30 7 62 7 74 12L77 54C74 70 46 82 46 82C46 82 18 70 15 54Z" fill="#f4e4c0" stroke="#2f2113" strokeWidth="2.2" />
      <path d="M23 17C33 13 59 13 69 17L71 52C68 64 46 75 46 75C46 75 24 64 21 52Z" fill="none" stroke="#7a5a31" strokeWidth="1" />
      <path d="M5 71Q46 83 87 71L83 89Q46 98 9 89Z" fill="#e8d1a4" stroke="#2f2113" strokeWidth="1.8" />
    </svg>
  );
}

// Artificers are proficient in Constitution and Intelligence saves.
const SAVE_PROFS: Ability[] = ['CON', 'INT'];

const SPELL_LEVELS = [
  { level: 0, title: 'Cantrips, at will', slots: 0 },
  { level: 1, title: '1st level', slots: 3 },
  { level: 2, title: '2nd level', slots: 2 },
];

// A box in the style of a printed 5e sheet: double ink border, label tab on the bottom edge.
function Frame({ label, className, children }: { label: string; className?: string; children: ReactNode }) {
  return (
    <div className={`frame${className ? ` ${className}` : ''}`}>
      <div className="frame__body">{children}</div>
      <span className="frame__label">{label}</span>
    </div>
  );
}

function Corner({ className }: { className: string }) {
  return (
    <svg className={`sheet-corner ${className}`} viewBox="0 0 48 48" aria-hidden="true">
      <path d="M2 46V12Q2 2 12 2H46" fill="none" stroke="#2f2113" strokeWidth="2.4" />
      <path d="M8 46V16Q8 8 16 8H46" fill="none" stroke="#9a7430" strokeWidth="1.2" />
      <path d="M2 2L16 2L2 16Z" fill="#c9a45c" stroke="#2f2113" strokeWidth="1.4" />
      <circle cx="18" cy="18" r="3.2" fill="#9a7430" stroke="#2f2113" strokeWidth="1" />
    </svg>
  );
}

export function CharacterSheet({ active }: { active: boolean }) {
  const [spawnedCoins, setSpawnedCoins] = useState<string[]>([]);
  const [rolling, setRolling] = useState(false);
  const [result, setResult] = useState<number | null>(null);
  const [toast, setToast] = useState('');
  const [open, setOpen] = useState<string | null>(null);
  const timer = useRef<number>();
  const rollingRef = useRef(false);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const race = races.find(option => option.name === 'Tiefling')!;
  const characterClass = classes[0];
  const experience = { ...experienceLevel(), level: 19 };
  const score = (key: Ability) => Math.min(20, abilities[key].base + (race.bonuses[key] ?? 0) + (characterClass.bonuses[key] ?? 0));

  const roll = (ability?: Ability, label?: string) => {
    if (rollingRef.current) return;
    rollingRef.current = true;
    setRolling(true);
    setToast('');
    timer.current = window.setTimeout(() => {
      const raw = Math.floor(Math.random() * 20) + 1;
      const bonus = ability ? modifier(score(ability)) : 0;
      setResult(raw);
      setToast(
        `${raw === 20 ? 'NAT 20! Critical success. The tavern erupts in applause.' : raw === 1 ? 'NAT 1! It’s getting hot. You look up at the sky and a big-ass fireball is coming straight at you.' : `You rolled ${raw}. ${raw >= 15 ? 'Fortune favors the curious.' : 'Every quest begins with a little luck.'}`}${ability ? ` ${label ?? ability} check: ${raw} ${signed(bonus)} = ${raw + bonus}.` : ''}`,
      );
      setRolling(false);
      rollingRef.current = false;
    }, window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 650);
  };

  const ac = 10 + modifier(score('DEX'));
  const hp = 8 + modifier(score('CON')) + (experience.level - 1) * 5;
  const initiative = signed(modifier(score('DEX')));
  const passive = 10 + modifier(score('WIS')) + 2;
  const spellDc = 8 + 2 + modifier(score('INT'));
  const spellAttack = signed(2 + modifier(score('INT')));

  const sheet = (
    <article className="sheet-a4" aria-label="Artjoms Dvils character sheet">

      {/* ============ HEADER: ribbon + alignment + perception ============ */}
      <header className="sheet-head">
        <div className="ribbon">
          <svg className="ribbon__bg" viewBox="0 0 520 84" preserveAspectRatio="none" aria-hidden="true">
            <path d="M4 66L22 30L44 62L20 74Z M516 66L498 30L476 62L500 74Z" fill="#b99a62" stroke="#2f2113" strokeWidth="2" />
            <path d="M24 26Q96 14 168 26L164 62Q96 52 28 62Z" fill="#f2e1bc" stroke="#2f2113" strokeWidth="2.2" />
            <path d="M352 26Q424 14 496 26L492 62Q424 52 356 62Z" fill="#f2e1bc" stroke="#2f2113" strokeWidth="2.2" />
            <path d="M158 12Q260 0 362 12L358 56Q260 46 162 56Z" fill="#fbefd2" stroke="#2f2113" strokeWidth="2.4" />
          </svg>
          <div className="ribbon__cells">
            <div className="ribbon__side">
              <div className="stepper">
                <strong title="Level 19, because I’m 19">Tinkerer · Lv {experience.level}</strong>
              </div>
              <small>Class &amp; Level</small>
            </div>
            <div className="ribbon__name">
              <h1>{career.name}</h1>
              <small>{career.title}</small>
            </div>
            <div className="ribbon__side">
              <div className="stepper">
                <strong>{race.name} · Male</strong>
              </div>
              <small>Race / Gender</small>
            </div>
          </div>
        </div>

        <div className="badge badge--round" title="Alignment (homebrew)">
          <svg viewBox="0 0 80 80" aria-hidden="true">
            <circle cx="40" cy="38" r="30" fill="#f4e4c0" stroke="#2f2113" strokeWidth="2.2" />
            <circle cx="40" cy="38" r="24" fill="none" stroke="#7a5a31" strokeWidth="1.2" strokeDasharray="4 3" />
            <path d="M6 62Q40 76 74 62L70 76Q40 86 10 76Z" fill="#e8d1a4" stroke="#2f2113" strokeWidth="1.8" />
          </svg>
          <strong>CG</strong>
          <small>Alignment</small>
        </div>
        <button type="button" className="badge badge--shield" onClick={() => roll('WIS', 'Perception')} disabled={rolling} title="Passive perception. Click to roll Perception.">
          <Shield />
          <strong>{passive}</strong>
          <small>Perception</small>
        </button>
      </header>

      {/* ============ HERO: medallion + abilities ============ */}
      <section className="sheet-hero">
        <div className="medallion-zone">
          <div className="crest crest--prof" title="Proficiency bonus">
            <Shield />
            <strong>+2</strong>
            <small>Proficiency</small>
          </div>
          <div className="crown">
            <div className="crown__banner" title="Quick learner, per the LMT recommendation">
              <small>Speed</small>
              <strong>30 ft</strong>
            </div>
            <div className="crown__ac" title="Armor Class = 10 + DEX modifier">
              <svg viewBox="0 0 86 96" aria-hidden="true">
                <path d="M12 14L43 4L74 14L76 54C73 74 43 90 43 90C43 90 13 74 10 54Z" fill="#f6e7c6" stroke="#2f2113" strokeWidth="2.6" />
                <path d="M18 19L43 10L68 19L69 52C67 69 43 82 43 82C43 82 19 69 17 52Z" fill="none" stroke="#7a5a31" strokeWidth="1.2" />
              </svg>
              <small>AC</small>
              <strong>{ac}</strong>
            </div>
            <button type="button" className="crown__banner" onClick={() => roll('DEX', 'Initiative')} disabled={rolling} title="Click to roll Initiative">
              <small>Initiative</small>
              <strong>{initiative}</strong>
            </button>
          </div>

          <div className="medallion" aria-label="Character portrait">
            <MedallionPortrait race={race.name} characterClass={characterClass.name} />
          </div>

          <div className="vitals">
            <div className="vitals__row">
              <span className="vitals__icon" aria-hidden="true"><svg className="ink-icon" viewBox="0 0 20 20">{INK_ICONS.skull}</svg></span>
              <div className="hp" title="HP = 8 + CON modifier + 5 per level after first">
                <small>HP</small>
                <strong>{hp}</strong>
              </div>
              <span className="vitals__icon vitals__icon--heart" aria-hidden="true"><svg className="ink-icon" viewBox="0 0 20 20">{INK_ICONS.heart}</svg></span>
            </div>
            <div className="death">
              <i /><i /><i />
              <span>Death<br />Saves</span>
              <i /><i /><i />
            </div>
          </div>

          <div className="flag" aria-label="Languages">
            <svg viewBox="0 0 150 100" aria-hidden="true" preserveAspectRatio="none">
              <circle cx="10" cy="7" r="5" fill="#d9b87c" stroke="#2f2113" strokeWidth="2" />
              <rect x="7.5" y="11" width="5" height="88" rx="2" fill="#8b683c" stroke="#2f2113" strokeWidth="1.8" />
              <path d="M13 14C50 8 90 22 140 15L128 42L148 66C98 74 52 56 13 66Z" fill="#f5e6c5" stroke="#2f2113" strokeWidth="2" />
            </svg>
            <ul>
              {career.languages.map((l) => (
                <li key={l.name}><strong>{l.name}</strong> {l.level}</li>
              ))}
            </ul>
            <small>Languages</small>
          </div>
        </div>

        <div className="hero-side">
          <Frame label="Saving Throws" className="frame--saves">
            <ul className="saves">
              {(Object.keys(abilities) as Ability[]).map((key) => {
                const prof = SAVE_PROFS.includes(key);
                return (
                  <li key={key} className={prof ? 'is-prof' : undefined}>
                    <i aria-hidden="true" />
                    <span>{key}</span>
                    <strong>{signed(modifier(score(key)) + (prof ? 2 : 0))}</strong>
                  </li>
                );
              })}
            </ul>
          </Frame>
          <Frame label="Tools" className="frame--tools">
            <ul className="tools">
              {career.tools.map((t) => <li key={t}>{t}</li>)}
            </ul>
          </Frame>
        </div>

        <div className="abilities" aria-label="Ability scores and skills">
          {(Object.keys(abilities) as Ability[]).map((key) => (
            <div key={key} className="ability" style={{ marginInlineStart: ARC_OFFSET[key] }}>
              <button
                type="button"
                className="crest"
                onClick={() => roll(key)}
                disabled={rolling}
                title={`${abilities[key].meaning}: ${abilities[key].evidence} Click to roll ${key}.`}
              >
                <Shield />
                <strong>{score(key)}</strong>
                <em>{signed(modifier(score(key)))}</em>
                <small>{ABILITY_NAMES[key]}</small>
              </button>
              {key === 'CON' ? (
                <>
                  <button type="button" className="crest" onClick={() => roll('CON', 'Hit Dice')} disabled={rolling} title="Hit dice: one d8 per level. Reliable and punctual.">
                    <Shield />
                    <strong>{experience.level}d8</strong>
                    <em>Steady</em>
                    <small>Hit Dice</small>
                  </button>
                </>
              ) : (
                <ul className="skills" aria-label={`${ABILITY_NAMES[key]} skills`}>
                  {dndSkills[key].map((s) => (
                    <li key={s.name} title={`${skillDescriptions[s.name]}`} aria-label={`${s.name}${s.tag ? ', mastered' : ', not mastered'}`} tabIndex={0} className={s.tag ? 'is-prof' : undefined}>
                      <i aria-hidden="true" />
                      <span>{s.name}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* ============ LOWER: personality, spellcasting, features & equipment ============ */}
      <section className="sheet-lower">
        <div className="sheet-col">
          {career.personality.map((p) => (
            <Frame key={p.label} label={p.label} className="frame--note">
              <p>{p.text}</p>
            </Frame>
          ))}
        </div>

        <Frame label="Spellcasting" className="frame--spells">
          <div className="spellcast">
            <div><strong>{characterClass.name === 'Artificer' ? 'Tinkerer' : characterClass.name}</strong><small>Class</small></div>
            <div><strong>INT</strong><small>Ability</small></div>
            <div><strong>{spellDc}</strong><small>Save DC</small></div>
            <div><strong>{spellAttack}</strong><small>Attack</small></div>
          </div>
          {SPELL_LEVELS.map(({ level, title, slots }) => (
            <div key={level} className="spell-level">
              <h3>
                <span className="spell-level__n">{level === 0 ? '0' : level}</span>
                {title}
                {slots > 0 && <span className="slots" aria-label={`${slots} spell slots`}>{Array.from({ length: slots }, (_, i) => <i key={i} />)}</span>}
              </h3>
              {career.skills.filter((sk) => sk.level === level).map((sk) => (
                <div key={sk.name} className={`spell${open === sk.name ? ' is-open' : ''}`}>
                  <button type="button" onClick={() => setOpen(open === sk.name ? null : sk.name)} aria-expanded={open === sk.name}>
                    <svg className="ink-icon" viewBox="0 0 20 20" aria-hidden="true">{INK_ICONS[sk.icon]}</svg>
                    <span className="spell__name">{sk.name}</span>
                    <em>{sk.cast}</em>
                  </button>
                  {open === sk.name && <p>{sk.detail}</p>}
                </div>
              ))}
            </div>
          ))}
          <p className="spell-hint">Click a spell to read it.</p>
        </Frame>

        <div className="sheet-col">
          <Frame label="Features & Traits" className="frame--feats">
            {traits.map((t) => (
              <div key={t.title} className={`feat${open === t.title ? ' is-open' : ''}`}>
                <button type="button" onClick={() => setOpen(open === t.title ? null : t.title)} aria-expanded={open === t.title}>
                  <svg className="ink-icon" viewBox="0 0 20 20" aria-hidden="true">{INK_ICONS[t.icon]}</svg>
                  <span><strong>{t.title}</strong><em>{t.tag}</em></span>
                </button>
                {open === t.title && <p>{t.detail}</p>}
              </div>
            ))}
          </Frame>
          <Frame label="Equipment" className="frame--gear">
            <ul className="gear">
              {career.equipment.map((e) => (
                <li key={e.name} title={e.detail}>
                  <svg className="ink-icon" viewBox="0 0 20 20" aria-hidden="true">{INK_ICONS[e.icon]}</svg>
                  {e.name}
                </li>
              ))}
            </ul>
            <div className="purse" aria-label="Coins and dice">
              {[
                { k: 'CP', name: 'Copper', color: '#a85529' },
                { k: 'SP', name: 'Silver', color: '#d5e4f5' },
                { k: 'GP', name: 'Gold', color: '#e6b528' },
              ].map((c) => (
                <button type="button" onClick={() => setSpawnedCoins(v => [...v, c.color])} key={c.k} className="coin" title={`Drop a ${c.name.toLowerCase()} coin on the table`} aria-label={`${c.name} coin`}>
                  <svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="17" fill={c.color} stroke="#503c26" strokeWidth="1.6" /><circle cx="20" cy="20" r="13" fill="none" stroke="#503c26" strokeWidth=".8" strokeDasharray="1.6 2.2" /></svg>
                  <small>{c.k}</small>
                </button>
              ))}
              <button type="button" className="coin coin--die" onClick={() => roll()} disabled={rolling} title="Roll a d20">
                <svg viewBox="0 0 20 20" aria-hidden="true">{INK_ICONS.d20}</svg>
                <small>{rolling ? '…' : (result ?? 'd20')}</small>
              </button>
            </div>
          </Frame>
          <div className="seals">
            <a href={career.linkedin} target="_blank" rel="noreferrer" title="LinkedIn" aria-label="LinkedIn"><span><svg viewBox="0 0 20 20" aria-hidden="true">{INK_ICONS.linkedin}</svg></span></a>
            <a href={career.github} target="_blank" rel="noreferrer" title="GitHub" aria-label="GitHub"><span><svg viewBox="0 0 20 20" aria-hidden="true">{INK_ICONS.github}</svg></span></a>
            <a href={`mailto:${career.email}`} title="Email" aria-label="Email"><span><svg viewBox="0 0 20 20" aria-hidden="true">{INK_ICONS.mail}</svg></span></a>
            <a href={career.team} target="_blank" rel="noopener noreferrer" title="My team" aria-label="My team"><span><svg viewBox="0 0 20 20" aria-hidden="true">{INK_ICONS.team}</svg></span></a>
          </div>
        </div>
      </section>
    </article>
  );

  return (
    <main id="about-content" tabIndex={-1} className="character-table character-table--3d" aria-label="About Artjoms — fantasy character sheet">
      <TavernScene spawnedCoins={spawnedCoins} rolling={rolling} result={result} onRoll={() => roll()} active={active}>
        {sheet}
      </TavernScene>
      <div className={`roll-notice${toast ? ' is-visible' : ''}`} role="status" aria-live="polite">
        {toast && (
          <>
            <span>{toast}</span>
            <button onClick={() => setToast('')} aria-label="Dismiss roll result">×</button>
          </>
        )}
      </div>
    </main>
  );
}

