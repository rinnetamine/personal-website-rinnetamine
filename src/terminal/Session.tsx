import type { ReactNode } from 'react';
import Chart from './Chart';
import Jobs from './Jobs';
import { about, contact, jobs, person, projects, recommendation, schools } from './cv';
import { xxd } from './xxd';

export function Command({ title, prompt, level: Level = 'h2', children }: { title: string; prompt?: string; level?: 'h2' | 'h3'; children: string }) {
  return (
    <Level className="command" tabIndex={-1}>
      <span className="title">{title}</span>
      <span className="typed" aria-hidden="true">{prompt ? <span className="ps1">{prompt} </span> : <Ps1 />}<b>{children}</b></span>
    </Level>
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

export function Dates({ children }: { children: string }) {
  const [start, end] = children.split('present');
  return <span className="dates">{start}{end !== undefined && <span className="now">present</span>}</span>;
}

export const Points = ({ children }: { children: string[] }) => (
  <ul className="points">{children.map((p) => <li key={p}>{p}</li>)}</ul>
);

export function Entry({ name, about: detail, dates, children }: { name: string; about: string; dates: string; children?: ReactNode }) {
  return (
    <article>
      <h3>{name}</h3>
      <p className="line"><span>{detail}</span> <Leader /> <Dates>{dates}</Dates></p>
      {children}
    </article>
  );
}

/** A phone has room for six bytes in a row. */
const Dump = ({ children }: { children: string }) => (
  <>
    {[16, 6].map((columns) => (
      <pre key={columns} className={`dump dump-${columns}`} aria-hidden="true">
        <Ps1 /><b>printf '{children}' | xxd{columns === 6 && ' -c 6'}</b>{`\n${xxd(children, columns)}`}
      </pre>
    ))}
  </>
);

export default function Session({ jump }: { jump: (id: string) => void }) {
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

      <Block id="jobs" title="Jobs at a glance" command="last">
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

      <Jobs />

      <Block id="skills" title="Skills" command="./splice-chart skills/">
        <Chart jump={jump} />
      </Block>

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
            {p.id === 'martina-ctf' && <Dump>{p.name}</Dump>}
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
