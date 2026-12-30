import { Fragment, useState, type ReactNode } from 'react';
import { hardSkills, jobs, projects, recommendation, schools } from './cv';
import { flag, type Found } from './ctf';
import { aboutMe } from './details';
import { find, lines, matches } from './search';

export type PanelId = 'jobs' | 'skills' | 'projects' | 'education' | 'letter' | 'about' | 'plain' | 'find' | 'restricted';

/** `row` is the selected row, `mark` a point to highlight, `open` the opened gaps of a search. `level` counts the open windows, `item` is what is selected in the top one, `skill` the skill at level 3, `found` what the database gave back. `shown` means that it is about the details of the row: a phone scrolls to them. */
export interface View { panel: PanelId; row: number; mark?: number; query?: string; open?: number[]; level?: 2 | 3; item?: number; skill?: number; found?: Found; shown?: boolean }

export const Out = ({ to }: { to: string }) => <a href={`https://${to}`}>{to}</a>;

export const number = (n: number) => <span className="no" aria-hidden="true">{String(n).padStart(6, '0')}</span>;

/** "08/2026 – present" as [from, to]; a single month has no end. */
const period = (dates: string) => dates.split(' – ');

export function Field({ name, children }: { name: string; children: ReactNode }) {
  return (
    <div className="field">
      <dt>{name}<span aria-hidden="true">{' . . . . . . . . .'.slice(0, 17 - name.length).padEnd(17 - name.length)}:</span></dt>
      <dd>{children}</dd>
    </div>
  );
}

/** The one-character field in front of a row: type S and press Enter. */
export function Select({ name, on, open, invalid }: { name: string; on: boolean; open: () => void; invalid: () => void }) {
  const [typed, setTyped] = useState('');
  const value = typed || (on ? 'S' : '');
  return (
    <input
      className="select" aria-label={`Select ${name}, S and Enter`} placeholder="_" maxLength={1} autoComplete="off" autoCapitalize="characters"
      value={value} onChange={(e) => setTyped(e.target.value)} onBlur={() => setTyped('')} onFocus={(e) => e.target.select()}
      onKeyDown={(e) => {
        if (e.key !== 'Enter') return;
        e.preventDefault();
        setTyped('');
        if (value.toUpperCase() === 'S') open(); else invalid();
      }}
    />
  );
}

interface Entry { name: string; cells: string[]; fields: [string, ReactNode][]; points: string[] }

/** Jobs, projects and schools: a list, and the same form below it for the selected row. */
const lists: Record<'jobs' | 'projects' | 'education', { one: string; heads: [string, number][]; entries: Entry[] }> = {
  jobs: {
    one: 'employer',
    heads: [['Employer', 30], ['Role', 32], ['Place', 9], ['From', 11], ['To', 20]],
    entries: jobs.map((j) => ({
      name: j.org, cells: [j.org, j.role, j.place, ...period(j.dates)], points: j.points,
      fields: [['Employer', j.org], ['Role', j.role], ['Place', j.place], ['Period', period(j.dates).join(' to ')]],
    })),
  },
  projects: {
    one: 'project',
    heads: [['Project', 20], ['Event', 32], ['Result', 36], ['Date', 14]],
    entries: projects.map((p) => ({
      name: p.name, cells: [p.name, p.event ?? '', p.result ?? '', p.dates], points: p.points,
      fields: [
        ['Project', p.name], ['Event', p.event], ['Result', p.result], ['Date', p.dates], ['GitHub', p.link && <Out to={p.link} />],
      ].filter(([, value]) => value) as Entry['fields'],
    })),
  },
  education: {
    one: 'school',
    heads: [['School', 49], ['Programme', 36], ['From', 9], ['To', 8]],
    entries: schools.map((s) => ({
      name: s.org, cells: [`${s.org} (${s.short})`, s.role, ...period(s.dates)], points: [],
      fields: [['School', `${s.org} (${s.short})`], ['Programme', s.role], ['Period', period(s.dates).join(' to ')]],
    })),
  },
};

/** Where a skill was used, left to right as in the table: the panel, its row, and the point that proves it, if the CV has one. */
export const marks: Record<string, ['jobs' | 'projects', string, number?][]> = {
  'Microsoft 365': [['jobs', 'swedbank', 1]],
  'Entra ID': [['jobs', 'swedbank', 1]],
  'Active Directory': [['jobs', 'swedbank', 1]],
  Intune: [['jobs', 'swedbank', 1]],
  Azure: [['jobs', 'swedbank', 1]],
  'Helpdesk support': [['jobs', 'swedbank', 0]],
  'ticketing systems': [['jobs', 'swedbank', 0]],
  'MFA, access & device issues': [['jobs', 'swedbank', 2]],
  'project & user docs': [['jobs', 'avbaltic', 1], ['jobs', 'offseq', 1]],
  Docker: [['jobs', 'avbaltic']],
  Proxmox: [['jobs', 'avbaltic']],
  'Linux (basic)': [['jobs', 'avbaltic']],
  Tailscale: [['jobs', 'avbaltic']],
  'Laravel / PHP': [['jobs', 'avbaltic', 0]],
  'SQL / MariaDB': [['jobs', 'avbaltic', 0]],
  'C#': [['jobs', 'offseq', 0]],
  'HTML / CSS': [['jobs', 'avbaltic'], ['jobs', 'offseq']],
  'Git / GitHub': [['jobs', 'avbaltic'], ['jobs', 'offseq']],
};
const places = [['swedbank', 'Swedbank'], ['avbaltic', 'AVBaltic'], ['offseq', 'OffSeq']];
export const skills = hardSkills.flatMap((g) => g.skills.map((name, i) => ({ name, group: i ? '' : g.name })));

/** Rows that can be selected on a panel. */
export function rowsOf(panel: PanelId): number[] {
  if (panel === 'skills') return skills.flatMap((s, i) => (marks[s.name] ? [i] : []));
  return panel in lists ? lists[panel as keyof typeof lists].entries.map((_, i) => i) : [];
}

/** What a screen reader hears when the selected row changes. */
export function nameOf({ panel, row }: View) {
  if (panel === 'skills') return skills[row].name;
  return panel in lists ? lists[panel as keyof typeof lists].entries[row].name : '';
}

/** Names the places of a skill that was used at more than one. */
export function usedAt({ panel, row }: View) {
  const at = panel === 'skills' ? marks[skills[row].name] : [];
  return at.length > 1 ? `Used at ${at.map(([, id]) => places.find((p) => p[0] === id)![1]).join(', ')}` : '';
}

/** Selecting a skill leads to the job or project where it was used, the leftmost one unless a mark was pressed. */
export function targetOf(row: number, place = 0): View {
  const [panel, id, mark] = marks[skills[row].name][place];
  return { panel, mark, row: (panel === 'jobs' ? jobs : projects).findIndex((e) => e.id === id), shown: true };
}

export interface PanelProps { view: View; pick: (row: number, place?: number) => void; tap: (row: number) => void; invalid: () => void; expand: (first: number) => void; go: (to: View) => void }

function Records({ view, pick, tap, invalid }: PanelProps) {
  const { one, heads, entries } = lists[view.panel as keyof typeof lists];
  const entry = entries[view.row];
  const last = view.row === entries.length - 1;
  return (
    <>
      <table className={`list ${view.panel}`}>
        <colgroup><col style={{ width: '3ch' }} />{heads.map(([h, w]) => <col key={h} style={{ width: `${w}ch` }} />)}</colgroup>
        <thead><tr><th><abbr title="Select">S</abbr></th>{heads.map(([h]) => <th key={h}>{h}</th>)}</tr></thead>
        <tbody>
          {entries.map((e, i) => (
            <tr key={e.name} className={i === view.row ? 'on' : undefined} onClick={() => tap(i)}>
              <td><Select name={e.name} on={i === view.row} open={() => pick(i)} invalid={invalid} /></td>
              {e.cells.map((c, n) => <td key={n}>{c}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
      <h3 className="hidden">{entry.name}</h3>
      <dl className="form">{entry.fields.map(([name, value]) => <Field key={name} name={name}>{value}</Field>)}</dl>
      {entry.points.length > 0 && (
        <ol className="points">
          {entry.points.map((p, i) => <li key={p} className={i === view.mark ? 'on' : undefined}>{number(i + 1)}{p}</li>)}
        </ol>
      )}
      <p className="foot">
        <span>Record {view.row + 1} of {entries.length}{view.panel !== 'education' && <button className="details" onClick={() => pick(view.row)}><span className="key">Enter=</span>Details</button>}</span>
        <span className="hint">{last ? `Up = previous ${one}` : `Down = next ${one}`}</span>
      </p>
    </>
  );
}

function Skills({ view, pick, invalid }: PanelProps) {
  return (
    <table className="list skills">
      <colgroup>{[3, 24, 30, 12, 12, 24].map((w, i) => <col key={i} style={{ width: `${w}ch` }} />)}</colgroup>
      <thead><tr><th><abbr title="Select">S</abbr></th><th>Group</th><th>Skill</th>{places.map(([id, name]) => <th key={id}>{name}</th>)}</tr></thead>
      <tbody>
        {skills.map((s, i) => {
          const mark = marks[s.name];
          return (
            <tr key={s.name} className={mark ? (i === view.row ? 'on' : undefined) : 'off'} onClick={mark && (() => pick(i))}>
              <td>{mark && <Select name={s.name} on={i === view.row} open={() => pick(i)} invalid={invalid} />}</td>
              <td>{s.group}</td>
              <td>{s.name}</td>
              {places.map(([id, name]) => {
                const at = mark ? mark.findIndex((m) => m[1] === id) : -1;
                return at < 0
                  ? <td key={id} className="dot"><span aria-hidden="true">.</span></td>
                  : <td key={id} className="x"><button aria-label={`X, open ${name}`} onClick={(e) => { e.stopPropagation(); pick(i, at); }}><span>X</span><span className="place">{name}</span></button></td>;
              })}
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

function Letter() {
  return (
    <>
      <dl className="form">
        <Field name="From">{recommendation.author}</Field>
        <Field name="Role">{recommendation.role}</Field>
        <Field name="LinkedIn"><Out to={recommendation.link} /></Field>
      </dl>
      {recommendation.paragraphs.map((p) => <p key={p} className="prose">{p}</p>)}
    </>
  );
}

const firstCtf: View = { panel: 'projects', row: projects.findIndex((p) => p.id === 'martina-ctf'), shown: true };

function About({ go }: PanelProps) {
  return (
    <div className="about">
      {aboutMe.map(([title, texts]) => (
        <section key={title}>
          <h3>{title}</h3>
          <div>
            {texts.map((t) => (
              <p key={t}>
                {t.split(/(first CTF|\btoo\b)/).map((part) => {
                  if (part === 'first CTF') return <button key={part} onClick={() => go(firstCtf)}>{part}</button>;
                  // Hidden on purpose: it looks and reads like the text around it.
                  return part === 'too' ? <span key={part} onClick={() => go({ panel: 'about', row: 0, level: 2 })}>{part}</span> : part;
                })}
              </p>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}

const Edge = ({ no, name, stars }: { no: string; name: string; stars: [number, number] }) => (
  <li className="edge"><span className="no" aria-hidden="true">{no}</span><span aria-hidden="true">{'*'.repeat(stars[0])}</span>{` ${name} `}<span aria-hidden="true">{'*'.repeat(stars[1])}</span></li>
);

function Marked({ text, query }: { text: string; query: string }) {
  let at = 0;
  const parts = matches(text, query).map(([start, end]) => {
    const before = text.slice(at, start);
    at = end;
    return <Fragment key={start}>{before}<mark>{text.slice(start, end)}</mark></Fragment>;
  });
  return <>{parts}{text.slice(at)}</>;
}

const dashes = '- '.repeat(53);

function Find({ view, expand }: PanelProps) {
  const query = view.query!;
  return (
    <ul className="points found">
      <Edge no="000000" name="Top of CV" stars={[38, 38]} />
      {view.found?.map(([line, text], i) => <li key={i}>{number(line)}{text}</li>) ?? find(query, view.open).rows.map((r) => {
        if ('line' in r) return <li key={r.line}>{number(r.line + 1)}<Marked text={lines[r.line].text} query={query} /></li>;
        const text = ` ${r.hidden.length} Line(s) not Displayed `;
        return (
          <li key={r.hidden[0]} className="gap">
            <button onClick={() => expand(r.hidden[0])}>
              <span aria-hidden="true">{dashes.slice(0, 40)}</span>{text}<span aria-hidden="true">{dashes.slice(40 + text.length, 105)}</span>
            </button>
          </li>
        );
      })}
      <Edge no="999999" name="Bottom of CV" stars={[37, 36]} />
    </ul>
  );
}

const Restricted = () => (
  <>
    <dl className="form"><Field name="Flag">{flag(0)}</Field></dl>
    <p className="prose">Enter it on the option line: flag ...</p>
  </>
);

export const panels: Record<Exclude<PanelId, 'plain'>, { code: string; title: string; Body: (props: PanelProps) => ReactNode }> = {
  jobs: { code: 'CVEXP', title: 'Experience', Body: Records },
  skills: { code: 'CVSKL', title: 'Skills cross-reference', Body: Skills },
  projects: { code: 'CVPRJ', title: 'Projects', Body: Records },
  education: { code: 'CVEDU', title: 'Education', Body: Records },
  letter: { code: 'CVLTR', title: 'Recommendation letter', Body: Letter },
  about: { code: 'CVABT', title: 'About', Body: About },
  find: { code: 'CVFND', title: 'Find', Body: Find },
  restricted: { code: 'CVRST', title: 'Restricted', Body: Restricted },
};
