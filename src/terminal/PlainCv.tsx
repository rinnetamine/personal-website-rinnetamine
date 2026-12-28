import type { ReactNode } from 'react';
import { about, contact, hardSkills, jobs, person, projects, recommendation, schools } from './cv';

/** On screen this text is only for screen readers, so the Tab key skips its links. */
const Out = ({ to }: { to: string }) => <a tabIndex={-1} href={`https://${to}`}>{to}</a>;
const Two = ({ left, right }: { left: ReactNode; right: string }) => <div className="two">{left}<span>{right}</span></div>;
const Points = ({ children }: { children: string[] }) => <ul>{children.map((p) => <li key={p}>{p}</li>)}</ul>;

/** The whole CV on green-bar paper. It gets printed, one sheet for each A4 page. */
export default function PlainCv() {
  return (
    <article className="paper" aria-label="Plain CV">
      <div className="sheet">
        <Two left={<h1>{person.name}</h1>} right="PAGE 1" />
        <Two left={<span>{person.headline}</span>} right={person.location} />
        <p><a tabIndex={-1} href={`mailto:${contact.email}`}>{contact.email}</a></p>
        <p><Out to={contact.linkedin} />{'   '}<Out to={contact.github} /></p>

        <h2>About</h2>
        <p>{about.text}</p>
        <p className="hang">Languages: {about.languages}</p>
        <p className="hang">Outside work: {about.outside}</p>

        <h2>Experience</h2>
        {jobs.map((j) => (
          <section key={j.id}>
            <Two left={<h3>{j.role}, {j.org}, {j.place}</h3>} right={j.dates} />
            <Points>{j.points}</Points>
          </section>
        ))}

        <h2>Skills</h2>
        {hardSkills.map((g) => <p key={g.id} className="hang">{g.name}: {g.skills.join(', ')}</p>)}
      </div>

      <div className="sheet">
        <Two left={<p className="name">{person.name}</p>} right="PAGE 2" />

        <h2>Projects</h2>
        {projects.map((p) => (
          <section key={p.id}>
            <Two left={<h3>{[p.name, p.event, p.result].filter(Boolean).join(', ')}</h3>} right={p.dates} />
            <Points>{p.points}</Points>
            {p.link && <p className="link"><Out to={p.link} /></p>}
          </section>
        ))}

        <h2>Education</h2>
        {schools.map((s) => (
          <section key={s.id}>
            <Two left={<h3>{s.org} ({s.short})</h3>} right={s.dates} />
            <p>{s.role}</p>
          </section>
        ))}

        <h2>Recommendation</h2>
        <p>{recommendation.author}, {recommendation.role}</p>
        <p><Out to={recommendation.link} /></p>
        {recommendation.paragraphs.map((p) => <p key={p} className="para">{p}</p>)}
      </div>
    </article>
  );
}
