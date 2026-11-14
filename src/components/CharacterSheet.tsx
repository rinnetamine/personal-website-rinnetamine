import { useEffect, useRef, useState } from 'react';
import {
  abilities,
  career,
  classes,
  dndSkills,
  experienceLevel,
  modifier,
  questLog,
  races,
  signed,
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
const spellDescriptions: Record<string, string> = {
  'Remote user support': 'Guide people through technical issues remotely with clear steps, patient communication, and practical checks.',
  'Hardware & software knowledge': 'Understand how devices, operating systems, and applications work together to diagnose faults and choose sensible fixes.',
  'Office tools & digital literacy': 'Work with documents, spreadsheets, and everyday digital tools to organize information and communicate clearly.',
  'Problem solving & troubleshooting': 'Break a problem into smaller parts, test possible causes, and follow the evidence toward a reliable solution.',
  'Teamwork & communication': 'Share context, ask focused questions, and coordinate with others to keep work moving.',
  'Time planning & reliability': 'Prioritize tasks, keep commitments, and approach work with consistency and attention to deadlines.',
  'Helpdesk & technical support': 'Triage requests, record useful details, troubleshoot common issues, and guide users through the next steps.',
  'Data entry & management': 'Organize, verify, and maintain information carefully so records remain accurate and useful.',
  'Network data & schematics': 'Read technical diagrams and trace connections to understand how a network is represented and documented.',
  'Modern AI tools': 'Use AI tools to explore ideas, assist research, and speed up routine work while checking the results.',
  'Technical documentation': 'Turn technical information into clear instructions, structured notes, and explanations people can follow.',
  'Active Directory': 'Understand centralized user accounts, groups, and permissions within an organization’s Windows environment.',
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
const ARC_OFFSET: Record<Ability, number> = { STR: 0, DEX: 24, CON: 42, INT: 38, WIS: 28, CHA: 4 };

function Shield() {
  return (
    <svg className="shield-svg" viewBox="0 0 92 96" aria-hidden="true" preserveAspectRatio="none">
      <path d="M12 26C3 26 3 40 10 44C4 49 5 60 14 60M80 26C89 26 89 40 82 44C88 49 87 60 78 60" fill="#e3cc9e" stroke="#2f2113" strokeWidth="2" />
      <path d="M18 12C30 7 62 7 74 12L77 54C74 70 46 82 46 82C46 82 18 70 15 54Z" fill="#f4e4c0" stroke="#2f2113" strokeWidth="2.2" />
      <path d="M23 17C33 13 59 13 69 17L71 52C68 64 46 75 46 75C46 75 24 64 21 52Z" fill="none" stroke="#7a5a31" strokeWidth="1" />
      <path d="M10 72Q46 84 82 72L77 88Q46 97 15 88Z" fill="#e8d1a4" stroke="#2f2113" strokeWidth="1.8" />
    </svg>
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
        `${raw === 20 ? 'NAT 20! Critical success. The tavern erupts in applause.' : raw === 1 ? 'NAT 1! The dice have chosen mischief. Try again, adventurer.' : `You rolled ${raw}. ${raw >= 15 ? 'Fortune favors the curious.' : 'Every quest begins with a little luck.'}`}${ability ? ` ${label ?? ability} check: ${raw} ${signed(bonus)} = ${raw + bonus}.` : ''}`,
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
                <strong>Tinkerer · Lv {experience.level}</strong>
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
              <span className="vitals__icon" aria-hidden="true">☠</span>
              <div className="hp" title="HP = 8 + CON modifier + 5 per level after first">
                <small>HP</small>
                <strong>{hp}</strong>
              </div>
              <span className="vitals__icon vitals__icon--heart" aria-hidden="true">♥</span>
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
                    <li key={s.name} title={`${skillDescriptions[s.name]}${s.tag ? ' Mastered — proposed from CV experience.' : ''}`} aria-label={`${s.name}${s.tag ? ', mastered' : ', not mastered'}`} tabIndex={0} className={s.tag ? 'is-prof' : undefined}>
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

      {/* ============ BOTTOM: spellbook, coins, quest log ============ */}
      <section className="sheet-lower">
        <div className="tapestry">
          <div className="tapestry__rod" aria-hidden="true" />
          <div className="tapestry__body">

            <h2>Skills &amp; Spellbook <small className="h2-sub">ink grows with evidence</small></h2>
            {career.skills.map((skill) => (
              <details key={skill.name} className="spell">
                <summary>
                  <span className="spell__glyph">{skill.glyph}</span>
                  <span className="spell__name">{skill.name}</span>
                  <span className="ink" role="img" aria-label={`${skill.tier}: ${skill.rank} of 3`}>{[1, 2, 3].map((n) => <i key={n} className={n <= skill.rank ? 'is-on' : undefined} />)}</span>
                </summary>
                <p>{spellDescriptions[skill.name] ?? skill.evidence}</p>
              </details>
            ))}
          </div>
          <div className="tapestry__fringe" aria-hidden="true" />
        </div>

        <div className="coins" aria-label="Adventurer counters">
            <div className="pennant" title="Spell save DC and attack bonus (homebrew)">
              <small>Spell Save</small><strong>DC {spellDc}</strong>
              <small>Attack</small><strong>{spellAttack}</strong>
            </div>
          {[
            { k: 'Bronze', color: '#a85529' },
            { k: 'Silver', color: '#d5e4f5' },
            { k: 'Gold', color: '#e6b528' },
          ].map((c) => (
            <button type="button" onClick={() => setSpawnedCoins(v => [...v, c.color])} key={c.k} className="coin currency-coin" title={`${c.k} coins`} aria-label={`${c.k} coins`}>
              <svg viewBox="0 0 64 72" aria-hidden="true"><circle cx="32" cy="34" r="27" fill={c.color} stroke="#503c26" strokeWidth="2"/><circle cx="32" cy="34" r="22" fill="none" stroke="#503c26" strokeWidth="1" strokeDasharray="2 3"/><path d="M32 19L37 29L48 31L40 39L42 50L32 45L22 50L24 39L16 31L27 29Z" fill="none" stroke="#503c26" strokeWidth="1.4"/></svg>
              <small>{c.k}</small>
            </button>
          ))}
          <button type="button" className="coin" onClick={() => roll()} disabled={rolling} title="Roll a d20">
            <svg viewBox="0 0 64 72" aria-hidden="true"><path d="M10 10L32 4L54 10L56 40C54 55 32 67 32 67C32 67 10 55 8 40Z" fill="#f2e1bc" stroke="#2f2113" strokeWidth="2.2" /></svg>
            <small>d20</small>
            <strong>{rolling ? '…' : (result ?? 20)}</strong>
          </button>
        </div>

        <div className="tapestry">
          <div className="tapestry__rod" aria-hidden="true" />
          <div className="tapestry__body">
            <h2>Quest Log <small className="h2-sub">projects &amp; milestones</small></h2>
                        {questLog.map((quest) => (
              <details key={quest.title} className={`quest${quest.active ? ' quest--active' : ''}`}>
                <summary>
                  <span className="quest__mark" aria-hidden="true">{quest.active ? '◇' : 'award' in quest && quest.award ? '✦' : '✓'}</span>
                  <span className="quest__text">
                    <strong>{quest.title}</strong>
                    <em>{quest.organization} · {quest.period}</em>
                  </span>
                </summary>
                <p>
                  {quest.detail}
                  {'link' in quest && quest.link && <a href={quest.link} target="_blank" rel="noreferrer">Explore the project ↗</a>}
                </p>
              </details>
            ))}
          </div>
          <div className="tapestry__fringe" aria-hidden="true" />
        </div>
      </section>

      {/* ============ FOOTER: about, recommendation, seals ============ */}
      <footer className="sheet-foot">
        <section>
          <h2>About the adventurer</h2>
          <p>{career.about}</p>
          <p className="muted">{career.downtime}</p>
        </section>
        <div className="seals">
          <a href={career.linkedin} target="_blank" rel="noreferrer"><span>in</span>LinkedIn</a>
          <a href={career.github} target="_blank" rel="noreferrer"><span>⌘</span>GitHub</a>
          <a href={`mailto:${career.email}`}><span>@</span>Email</a>
        </div>
      </footer>
      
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

