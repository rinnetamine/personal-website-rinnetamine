import { about, contact, hardSkills, jobs, person, projects, recommendation, schools, softSkills } from './cv';

const Link = ({ to }: { to: string }) => <a href={`https://${to}`} target="_blank" rel="noreferrer">{to}</a>;
const Points = ({ of }: { of: string[] }) => <ul>{of.map((p) => <li key={p}>{p}</li>)}</ul>;

/** The full CV as plain text. The paper strip and the A4 print both use it. */
export default function PrintedCv() {
  return (
    <article className="cv">
      <header>
        <h2>{person.name}</h2>
        <p>{person.headline}</p>
        <p>{person.location}</p>
      </header>

      <section>
        <h3>About me</h3>
        <div>
          <p>{about.text}</p>
          <p><b>Languages:</b> {about.languages}</p>
          <p><b>Outside work:</b> {about.outside}</p>
        </div>
      </section>

      <section>
        <h3>Skills</h3>
        <div>
          {hardSkills.map((s) => <p key={s.id}><b>{s.name}:</b> {s.skills.join(', ')}</p>)}
          {softSkills.map((s) => <p key={s.id}><b>{s.name}:</b> {s.proof.join('. ')}</p>)}
        </div>
      </section>

      <section>
        <h3>Experience</h3>
        <div>
          {jobs.map((j) => (
            <div className="entry" key={j.id}>
              <h4>{j.role}, {j.org}</h4>
              <p className="when">{j.dates}, {j.place}</p>
              <Points of={j.points} />
            </div>
          ))}
        </div>
      </section>

      <section>
        <h3>Projects and competitions</h3>
        <div>
          {projects.map((p) => (
            <div className="entry" key={p.id}>
              <h4>{[p.name, p.event, p.result].filter(Boolean).join(', ')}</h4>
              <p className="when">{p.dates}</p>
              <Points of={p.points} />
              {p.link && <p><Link to={p.link} /></p>}
            </div>
          ))}
        </div>
      </section>

      <section>
        <h3>Education</h3>
        <div>
          {schools.map((s) => (
            <div className="entry" key={s.id}>
              <h4>{s.role}, {s.org} ({s.short})</h4>
              <p className="when">{s.dates}</p>
            </div>
          ))}
        </div>
      </section>

      <section>
        <h3>Recommendation</h3>
        <blockquote>
          {recommendation.paragraphs.map((p) => <p key={p}>{p}</p>)}
          <footer>
            <b>{recommendation.author}</b><br />
            {recommendation.role}<br />
            <Link to={recommendation.link} />
          </footer>
        </blockquote>
      </section>

      <section>
        <h3>Contact</h3>
        <div>
          <p><a href={`mailto:${contact.email}`}>{contact.email}</a></p>
          <p><Link to={contact.linkedin} /></p>
          <p><Link to={contact.github} /></p>
        </div>
      </section>
    </article>
  );
}
