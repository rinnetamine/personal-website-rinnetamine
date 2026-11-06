import { useEffect, useRef, useState } from 'react';
import { abilities, career, classes, experienceLevel, modifier, races, signed, type Ability } from '../data/characterSheet';
import { FantasyPortrait } from './FantasyPortrait';
import { TavernScene } from './TavernScene';

function Die({ value }: { value: number | string }) {
  return <svg viewBox="0 0 100 110" aria-hidden="true"><path d="M50 3L94 29L94 80L50 107L6 80L6 29Z" fill="#c49c43" stroke="#503a16" strokeWidth="2"/><path d="M50 3L26 38H74ZM6 29L26 38L6 80ZM94 29L74 38L94 80ZM26 38L50 82L74 38ZM6 80L50 82L50 107ZM94 80L50 82L50 107Z" fill="#efd389" stroke="#8e6528"/><text x="50" y="62" textAnchor="middle" fill="#3c2914" fontSize="25" fontFamily="Georgia">{value}</text></svg>;
}

export function CharacterSheet({ active }: { active: boolean }) {
  const [raceIndex, setRace] = useState(0);
  const [classIndex, setClass] = useState(0);
  const [rolling, setRolling] = useState(false);
  const [result, setResult] = useState<number | null>(null);
  const [toast, setToast] = useState('');
  const timer = useRef<number>();
  const rollingRef = useRef(false);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  const race = races[raceIndex];
  const characterClass = classes[classIndex];
  const experience = experienceLevel();
  const score = (key: Ability) => Math.min(20, abilities[key].base + (race.bonuses[key] ?? 0) + (characterClass.bonuses[key] ?? 0));
  const roll = (ability?: Ability) => {
    if (rollingRef.current) return;
    rollingRef.current = true;
    setRolling(true);
    setToast('');
    timer.current = window.setTimeout(() => {
      const raw = Math.floor(Math.random() * 20) + 1;
      const bonus = ability ? modifier(score(ability)) : 0;
      setResult(raw);
      setToast(`${raw === 20 ? 'NAT 20! Critical success. The tavern erupts in applause.' : raw === 1 ? 'NAT 1! The dice have chosen mischief. Try again, adventurer.' : `You rolled ${raw}. ${raw >= 15 ? 'Fortune favors the curious.' : 'Every quest begins with a little luck.'}`}${ability ? ` ${ability} check: ${raw} ${signed(bonus)} = ${raw + bonus}.` : ''}`);
      setRolling(false);
      rollingRef.current = false;
    }, window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 650);
  };
  return (
    <main id="about-content" tabIndex={-1} className="character-table character-table--3d" aria-label="About Artjoms — fantasy character sheet">
      <TavernScene rolling={rolling} result={result} onRoll={() => roll()} active={active}>
      <article className="parchment">
        <header className="character-heading">
          <p className="sheet-kicker">The adventurer’s dossier <span>№ 001 · Latvia</span></p>
          <h1>{career.name}</h1>
          <p className="character-role">Level {experience.level} {characterClass.name} <span>·</span> {career.title}</p>
          <p className="character-background">{career.background}</p>
          <span className="heading-flourish" aria-hidden="true">────── ◆ ──────</span>
        </header>
        <div className="character-grid">
          <section className="ability-column" aria-label="Homebrew ability scores">
            {(Object.keys(abilities) as Ability[]).map(key => <button key={key} className="ability-box" onClick={() => roll(key)} disabled={rolling} title={`${abilities[key].meaning}: ${abilities[key].evidence} Base ${abilities[key].base}; race +${race.bonuses[key] ?? 0}; class +${characterClass.bonuses[key] ?? 0}. Roll ${key}.`}><span>{key}</span><strong>{score(key)}</strong><small>{signed(modifier(score(key)))}</small></button>)}
          </section>
          <section className="portrait-column" aria-label="Choose your character">
            <div className="portrait-art"><FantasyPortrait race={race.name} characterClass={characterClass.name}/></div>
            <div className="character-stepper"><button aria-label="Previous race" onClick={() => setRace((raceIndex + races.length - 1) % races.length)}>‹</button><span>Race: <strong>{race.name}</strong></span><button aria-label="Next race" onClick={() => setRace((raceIndex + 1) % races.length)}>›</button></div>
            <div className="character-stepper"><button aria-label="Previous class" onClick={() => setClass((classIndex + classes.length - 1) % classes.length)}>‹</button><span>Class: <strong>{characterClass.name}</strong></span><button aria-label="Next class" onClick={() => setClass((classIndex + 1) % classes.length)}>›</button></div>
            <div className="portrait-thumbnails" aria-label="Quick race selection">{races.map((option, i) => <button key={option.name} aria-label={`Choose ${option.name}`} aria-pressed={i === raceIndex} onClick={() => setRace(i)}><FantasyPortrait race={option.name} characterClass={characterClass.name}/><span>{option.name}</span></button>)}</div>
            <p className="character-trait" aria-live="polite">{race.trait}<br/>{characterClass.artifact}</p>
            <div className="class-choices" aria-label="Quick class selection">{classes.map((option, i) => <button key={option.name} aria-pressed={i === classIndex} onClick={() => setClass(i)}>{option.name}</button>)}</div>
            <small className="avatar-note">Winged scythe-warrior portrait with Artjoms’ curly hair &amp; glasses.</small>
          </section>
          <section className="spell-column">
            <div className="dice-and-stats">
              <button className={`golden-die${rolling ? ' is-rolling' : ''}`} onClick={() => roll()} disabled={rolling} aria-label="Roll d20"><Die value={rolling ? '?' : result ?? '20'}/><span>{rolling ? 'ROLLING…' : 'ROLL d20'}</span></button>
              <div className="combat-boxes"><div><span>Armor Class</span><strong>{10 + modifier(score('DEX'))}</strong><small>Care & preparation</small></div><div><span>Hit Points</span><strong>{8 + modifier(score('CON')) + (experience.level - 1) * 5}</strong><small>Steady persistence</small></div><div><span>Initiative</span><strong>{signed(modifier(score('DEX')))}</strong><small>Ready to learn</small></div></div>
            </div>
            <section className="ink-panel spellbook"><h2>Skills & spellbook</h2><p className="panel-caption">Collected on real-world quests</p>{career.skills.map(skill => <details key={skill.name} className="skill-entry"><summary><span className="skill-glyph">{skill.glyph}</span><span className="skill-name">{skill.name}<small>{skill.tier}</small><span className="ink-track" aria-hidden="true"><i style={{ width: `${skill.rank / 3 * 100}%` }}/></span></span><span className="disclosure-plus">+</span></summary><p>{skill.evidence}</p></details>)}<p className="skill-legend">Ink marks show evidence: listed → project → current practice. They are not proficiency scores.</p></section>
          </section>
          <section className="ink-panel quest-column"><h2>Quest log</h2><p className="panel-caption">A career, one adventure at a time</p>{career.quests.map(quest => <details key={quest.title} className={`quest-entry${quest.active ? ' quest-entry--active' : ''}`}><summary><span className="quest-mark" aria-hidden="true">{quest.active ? '◇' : quest.award ? '✦' : '✓'}</span><span><small>{quest.active ? 'ACTIVE CAMPAIGN' : quest.award ? 'AWARD-WINNING QUEST' : 'COMPLETED'} · {quest.period}</small><strong>{quest.title}</strong><em>{quest.organization}</em></span><span className="disclosure-plus">+</span></summary><p>{quest.detail}{quest.link && <a href={quest.link} target="_blank" rel="noreferrer">Explore the project ↗</a>}</p></details>)}</section>
        </div>
        <footer className="sheet-footer">
          <section><h2>Behind the character</h2><p>{career.lore}</p><p className="downtime">{career.downtime}</p></section>
          <div className="wax-links"><a href={career.linkedin} target="_blank" rel="noreferrer"><span>in</span>LinkedIn ↗</a><a href={career.github} target="_blank" rel="noreferrer"><span>⌘</span>GitHub ↗</a></div>
        </footer>
        <details className="character-method"><summary>About these character stats</summary><p>Career text comes from the supplied CV; LinkedIn content could not be retrieved. Race, class, abilities and combat scores are fictional homebrew inspired by D&D 5e, not professional ratings or official game rules.</p><p>Level = 1 + completed years across dated technical roles, capped at 20. Overlapping roles count once; education is excluded. Currently {experience.months} completed months. Role dates marked “present” are assumed ongoing.</p><p>Base scores: {Object.entries(abilities).map(([key, value]) => `${key} ${value.base} (${value.meaning})`).join('; ')}. Race and class bonuses update the sheet. AC = 10 + DEX modifier; HP = 8 + CON modifier + 5 per level after first; initiative = DEX modifier. These are playful interpretations of care, reliability and readiness.</p><p>Languages: Russian native; Latvian B2; English C1 listening/reading and B2 speaking/writing.</p></details>
        <p className="sheet-colophon">REAL-WORLD EXPERIENCE · A LITTLE FANTASY</p>
      </article>
      </TavernScene>
      <div className={`roll-notice${toast ? ' is-visible' : ''}`} role="status" aria-live="polite">{toast && <><span>{toast}</span><button onClick={() => setToast('')} aria-label="Dismiss roll result">×</button></>}</div>
    </main>
  );
}
