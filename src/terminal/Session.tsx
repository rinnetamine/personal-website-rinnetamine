import { Fragment, type ReactNode } from 'react';
import { about, contact, hardSkills, jobs, person, projects, recommendation, schools, softSkills } from './cv';
import { proofSources, usedElsewhere } from './search';

export function Command({ title, children }: { title: string; children: string }) {
  return (
    <h2 className="command" tabIndex={-1}>
      <span className="title">{title}</span>
      <span className="typed" aria-hidden="true"><Ps1 /><b>{children}</b></span>
    </h2>
  );
}

export const Ps1 = () => <><span className="ps1">artjoms@riga</span><span className="dim">:~$ </span></>;

function Block({ id, title, command, children }: { id?: string; title: string; command: string; children: ReactNode }) {
  return (
    <section id={id}>
      <Command title={title}>{command}</Command>
      {children}
    </section>
  );
}

const Out = ({ to }: { to: string }) => <a href={`https://${to}`}>{to}</a>;

const Leader = () => <span className="leader" aria-hidden="true" />;

function Dates({ children }: { children: string }) {
  const [start, end] = children.split('present');
  return <span className="dates">{start}{end !== undefined && <span className="now">present</span>}</span>;
}

const Points = ({ children }: { children: string[] }) => (
  <ul className="points">{children.map((p) => <li key={p}>{p}</li>)}</ul>
);

function Entry({ id, name, about: detail, dates, children }: { id?: string; name: string; about: string; dates: string; children?: ReactNode }) {
  return (
    <article id={id}>
      <h3 tabIndex={-1}>{name}</h3>
      <p className="line"><span>{detail}</span> <Leader /> <Dates>{dates}</Dates></p>
      {children}
    </article>
  );
}

/** "SQL / MariaDB" holds two skills and "Linux (basic)" one with a note, so each part links on its own. */
function Skill({ name, run }: { name: string; run: (command: string) => void }) {
  return name.split(/( \/ | \()/).map((part, i) =>
    i % 2 === 0 && usedElsewhere(part)
      ? <button key={i} className="link" aria-label={`grep ${part}`} onClick={() => run(`grep -w "${part}"`)}>{part}</button>
      : <Fragment key={i}>{part}</Fragment>);
}

export default function Session({ run, jump }: { run: (command: string) => void; jump: (id: string) => void }) {
  const row = (id: string, className: string, children: ReactNode) => (
    <li key={id}>
      <a className={`line ${className}`} href={`#${id}`} onClick={(e) => { e.preventDefault(); jump(id); }}>{children}</a>
    </li>
  );
  return (
    <>
      <section id="contact">
        <Command title="Contact">whoami</Command>
        <h1>{person.name}</h1>
        <p><b>{person.headline}</b><span className="dim">, {person.location}</span></p>
        <ul className="contact">
          <li><a href={`mailto:${contact.email}`}>{contact.email}</a></li>
          <li><Out to={contact.linkedin} /></li>
          <li><Out to={contact.github} /></li>
        </ul>
      </section>

      <Block id="about" title="About" command="cat about.txt">
        <p className="prose">{about.text}</p>
        <p className="prose"><span className="dim">Languages:</span> {about.languages}</p>
        <p className="prose"><span className="dim">Outside work:</span> {about.outside}</p>
      </Block>

      <Block title="Jobs at a glance" command="last">
        <ul>
          {jobs.map((j) => row(`experience-${j.id}`, 'job', (
            <>
              <span className="name">{j.org}</span> <span className="role">{j.role}</span> <Leader />{' '}
              <span className="place dim">{j.place}</span> <Dates>{j.dates}</Dates>{' '}
              <span className="status now">{j.dates.endsWith('present') && 'still logged in'}</span>
            </>
          )))}
        </ul>
      </Block>

      <Block id="experience" title="Experience" command="cat experience/*">
        {jobs.map((j) => (
          <Entry key={j.id} id={`experience-${j.id}`} name={j.org} about={`${j.role}, ${j.place}`} dates={j.dates}>
            <Points>{j.points}</Points>
          </Entry>
        ))}
      </Block>

      <Block id="skills" title="Skills" command="tree skills/">
        <p className="root dim">skills/</p>
        <ul className="tree">
          {hardSkills.map((g) => (
            <li key={g.id}>
              <b>{g.name}</b>
              <ul>{g.skills.map((s) => <li key={s}><Skill name={s} run={run} /></li>)}</ul>
            </li>
          ))}
        </ul>
      </Block>

      {softSkills.map((s) => (
        <Block key={s.id} title={s.name} command={`grep -r "${s.name}" .`}>
          <ul className="hits">
            {s.proof.map((p, i) => <li key={p}><span className="dim">{proofSources[s.id][i]}:</span> {p}</li>)}
          </ul>
        </Block>
      ))}

      <Block id="projects" title="Projects" command="ls -l projects/">
        <ul>
          {projects.map((p) => row(`projects-${p.id}`, 'project', (
            <>
              <span className="name">{p.name}</span> <span className="result">{p.result}</span> <Leader /> <Dates>{p.dates}</Dates>
            </>
          )))}
        </ul>
        {projects.map((p) => (
          <article key={p.id} id={`projects-${p.id}`}>
            <h3 tabIndex={-1}>{p.name}{p.event && <span className="dim">, {p.event}</span>}</h3>
            <Points>{p.points}</Points>
            {p.link && <p className="source"><Out to={p.link} /></p>}
          </article>
        ))}
      </Block>

      <Block id="education" title="Education" command="cat education.txt">
        {schools.map((s) => <Entry key={s.id} name={`${s.org} (${s.short})`} about={s.role} dates={s.dates} />)}
      </Block>

      <Block id="recommendation" title="Recommendation" command="mail">
        <p className="from"><span className="dim">From:</span> <b>{recommendation.author}</b>, {recommendation.role}</p>
        <p className="source-mail"><Out to={recommendation.link} /></p>
        {recommendation.paragraphs.map((p) => <p key={p} className="prose para">{p}</p>)}
      </Block>
    </>
  );
}
