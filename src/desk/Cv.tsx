import { career } from '../data/characterSheet';
import { PROJECTS } from '../data/projects';
import { CTF, FROM_CV, LANGUAGE_LEVELS, RECOMMENDATION, SUMMARY, TOOLS } from './fromCv';

type Quest = (typeof career.quests)[number];

const SCHOOLS = ['TSI', 'Riga State Technical School'];
const FULL_NAME: Record<string, string> = { TSI: 'Transport and Telecommunication Institute (TSI)', LMT: 'Latvijas Mobilais Telefons (LMT)' };

/** The data stores "Organisation · Role". Where there is no role, the title is the qualification. */
function read(q: Quest) {
  const [org, ...role] = q.organization.split(' · ');
  const cv = FROM_CV[q.title];
  return { org, name: FULL_NAME[org] ?? org, role: cv?.role ?? (role.join(', ') || q.title), period: cv?.period ?? q.period, result: cv?.result, points: cv?.points ?? [q.detail] };
}
const projectOf = (q: Quest) => PROJECTS.find((p) => p.title === q.title);
const schools = career.quests.filter((q) => SCHOOLS.includes(read(q).org));
const projects = career.quests.filter(projectOf);
// Anything that is not a school or a project counts as a job, so a new entry can never go missing.
const jobs = career.quests.filter((q) => !schools.includes(q) && !projects.includes(q));

export const bare = (url: string) => url.replace(/^https:\/\/(www\.)?/, '').replace(/\/$/, '');
const Out = ({ href }: { href: string }) => <a href={href} target="_blank" rel="noreferrer">{bare(href)}</a>;
const Points = ({ list }: { list: string[] }) => (list.length > 1 ? <ul>{list.map((p) => <li key={p}>{p}</li>)}</ul> : <p>{list[0]}</p>);

function Entry({ quest }: { quest: Quest }) {
  const { name, role, period, points } = read(quest);
  return (
    <article>
      <h3>{role}</h3>
      <p className="cv-meta"><span>{name}</span><span>{period}</span></p>
      <Points list={points} />
    </article>
  );
}

/** The whole CV as plain text. On screen it is the receipt, on paper the A4 page. */
export default function Cv() {
  return (
    <div className="cv">
      <header>
        <h2>{career.name}</h2>
        <p>{career.title}, {career.location}</p>
        <p className="cv-links"><a href={`mailto:${career.email}`}>{career.email}</a><Out href={career.linkedin} /><Out href={career.github} /></p>
      </header>
      <section><h2>Summary</h2><p>{SUMMARY}</p></section>
      <section><h2>Experience</h2>{jobs.map((q) => <Entry key={q.title} quest={q} />)}</section>
      <section><h2>Education</h2>{schools.map((q) => <Entry key={q.title} quest={q} />)}</section>
      <section>
        <h2>Projects</h2>
        {projects.map((q) => {
          const p = projectOf(q)!;
          const { period, result, points } = read(q);
          return (
            <article key={q.title}>
              <h3>{p.title}{result && `, ${result}`}</h3>
              <p className="cv-meta"><span>{q.organization.replace(' · ', ', ')}</span><span>{period}</span></p>
              <Points list={points} />
              <p>Built with {p.tech.join(', ')}. <Out href={p.github} /></p>
            </article>
          );
        })}
        <article>
          <h3>{CTF.title}</h3>
          <p className="cv-meta"><span>{CTF.result}</span><span>{CTF.period}</span></p>
          <Points list={CTF.points} />
        </article>
      </section>
      <section className="cv-skills">
        <h2>Skills</h2>
        {career.skills.map((s) => <article key={s.name}><h3>{s.name}</h3><p>{s.detail}</p></article>)}
        <article><h3>Tools</h3>{TOOLS.map((t) => <p key={t.name}>{t.name}: {t.list}</p>)}</article>
      </section>
      <section className="cv-languages">
        <h2>Languages</h2>
        {career.languages.map((l) => <p className="cv-meta" key={l.name}><span>{l.name}</span><span>{LANGUAGE_LEVELS[l.name] ?? l.level}</span></p>)}
      </section>
      <section>
        <h2>Recommendation</h2>
        <blockquote>{RECOMMENDATION.map((p) => <p key={p}>{p}</p>)}</blockquote>
        <p>{career.recommendation.author}, {career.recommendation.role}</p>
      </section>
    </div>
  );
}
