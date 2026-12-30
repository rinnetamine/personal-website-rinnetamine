import { Fragment, type ReactNode } from 'react';
import { contact, hardSkills, jobs, projects } from './cv';
import { clues, found, note, progress } from './ctf';
import { details, words } from './details';
import { Field, marks, number, Out, skills, targetOf, type View } from './Panels';

interface Item { name: string; to: View }

/** What can be opened from the top window: skills, or the letter. */
export function itemsOf(view: View): Item[] {
  const { panel, row } = view;
  if (panel === 'about') return [];
  const { id } = (panel === 'jobs' ? jobs : projects)[row];
  if (view.level !== 3 && id === 'lmt') return [{ name: 'Recommendation letter', to: { panel: 'letter', row: 0 } }];
  const group = view.level === 3 ? groupOf(view.skill!).skills : null;
  return skills.flatMap(({ name }, skill) => {
    const here = group ? marks[name] && group.includes(name) && skill !== view.skill : marks[name]?.some((m) => m[1] === id);
    return here ? [{ name, to: { panel, row, level: 3 as const, skill } }] : [];
  });
}

const groupOf = (skill: number) => hardSkills.find((g) => g.skills.includes(skills[skill].name))!;

export const hasWindow = ({ panel }: View) => panel === 'jobs' || panel === 'projects';

interface Props { view: View; choose: (item: number) => void; open: (to: View) => void; close: () => void; prompt: ReactNode; message: string; check: () => void }

function Frame({ path, level, under, children, keys }: { path: string[]; level: number; under?: boolean; children: ReactNode; keys: ReactNode }) {
  return (
    <section role="dialog" aria-label={path.join(', ')} tabIndex={-1} className={`window level-${level} ${under ? 'under' : ''}`} {...(under ? { inert: '' } : {})}>
      <p className="path"><span>{path.join(' > ')}</span><span>Level {level}</span></p>
      {children}
      <div className="hints">{keys}</div>
    </section>
  );
}

const Items = ({ items, item, choose, open }: Pick<Props, 'choose' | 'open'> & { items: Item[]; item: number }) => (
  <ul className="items">
    {items.map((it, i) => (
      <li key={it.name}>
        <button aria-current={i === item} onFocus={() => i !== item && choose(i)} onClick={() => open(it.to)}>
          <span aria-hidden="true">{i === item ? 'S' : '_'}</span> {it.name}
        </button>
      </li>
    ))}
  </ul>
);

const Keys = ({ items, item, choose, open, close }: Pick<Props, 'choose' | 'open' | 'close'> & { items: Item[]; item: number }) => (
  <>
    {items.length > 0 && <button onClick={() => open(items[item].to)}><span className="key">Enter=</span>Open</button>}
    {items.length > 1 && <button className="hint" onClick={() => choose((item + 1) % items.length)}>Arrows=Choose skill</button>}
    <button onClick={close}>Esc=Close</button>
  </>
);

const pathOf = ({ panel, row }: View) => (panel === 'jobs' ? ['Jobs', jobs[row].org] : ['Projects', projects[row].name]);

/** Level 2: more about a job or project. */
function Details({ view, ...rest }: Props) {
  const under = view.level === 3;
  const items = itemsOf({ ...view, level: 2 });
  const item = under ? items.findIndex((i) => i.to.skill === view.skill) : view.item ?? 0;
  const job = view.panel === 'jobs' ? jobs[view.row] : null;
  const project = projects[view.row];
  const more = job ? {} : details[project.id];
  const text = job ? words[job.id] : [];
  return (
    <Frame path={pathOf(view)} level={2} under={under} keys={<Keys items={items} item={item} {...rest} />}>
      {text.length > 0 && <h3>In my words</h3>}
      {text.map((t) => <p key={t} className="words">{t}</p>)}
      {!job && (
        <dl className="form">
          {more.does && <Field name="What it does">{more.does}</Field>}
          {more.role && <Field name="My role">{more.role}</Field>}
          <Field name="Result">{[project.result, project.event].filter(Boolean).join(', ')}</Field>
          {more.team && <Field name="Team">{more.teamLink ? <a href={`https://${more.teamLink}`}>{more.team}</a> : more.team}</Field>}
          {more.builtWith && <Field name="Built with">{more.builtWith}</Field>}
          {project.link && <Field name="GitHub"><Out to={project.link} /></Field>}
        </dl>
      )}
      {more.highlights && (
        <>
          <h3>Highlights</h3>
          <ol className="points">{more.highlights.map((h, i) => <li key={h}>{number(i + 1)}{h}</li>)}</ol>
        </>
      )}
      {items.length > 0 && (
        <>
          {items[0].to.panel !== 'letter' && <h3>Skills used here</h3>}
          <Items items={items} item={item} {...rest} />
        </>
      )}
    </Frame>
  );
}

/** Level 3: one skill, where it was used and the lines of the CV that prove it. */
function Skill({ view, ...rest }: Props) {
  const items = itemsOf(view);
  const item = view.item ?? 0;
  const { name } = skills[view.skill!];
  const places = marks[name].map(([panel, id, mark], i) => {
    const entry = (panel === 'jobs' ? jobs : projects).find((e) => e.id === id)!;
    return { name: 'org' in entry ? entry.org : entry.name, to: targetOf(view.skill!, i), line: mark === undefined ? '' : entry.points[mark], no: (mark ?? 0) + 1 };
  });
  const proof = places.filter((p) => p.line);
  return (
    <Frame path={[...pathOf(view), name]} level={3} keys={<Keys items={items} item={item} {...rest} />}>
      <dl className="form">
        <Field name="Group">{groupOf(view.skill!).name}</Field>
        <Field name="Used at">{places.map((p, i) => <Fragment key={p.name}>{i > 0 && ', '}<button onClick={() => rest.open(p.to)}>{p.name}</button></Fragment>)}</Field>
      </dl>
      {proof.length > 0 && (
        <>
          <h3>In my CV</h3>
          <ul className="points">{proof.map((p) => <li key={p.name}>{number(p.no)}{p.line}</li>)}</ul>
        </>
      )}
      {items.length > 0 && <><h3>Same group</h3><Items items={items} item={item} {...rest} /></>}
    </Frame>
  );
}

/** Where the flags are entered. A flag shows up here once all before it are found. */
function Flags({ prompt, message, check, close }: Props) {
  const done = found();
  const { rows, all } = progress(done, matchMedia('(prefers-reduced-motion: reduce)').matches);
  return (
    <Frame path={['About', 'Flag']} level={2} keys={<>{!all && <button onClick={check}><span className="key">Enter=</span>Check</button>}<button onClick={close}>Esc=Close</button></>}>
      <dl className="form flags">
        {rows.map((i) => <Field key={i} name={`Flag ${i + 1}`}><span>{clues[i]}</span> <span>{done.includes(i) ? 'found' : 'not found'}</span></Field>)}
      </dl>
      {all ? (
        <>
          <p className="words">{note()}</p>
          <p><a href={`mailto:${contact.email}?subject=I%20found%20the%20flag`}>{contact.email}</a></p>
        </>
      ) : <>{prompt}<p className="answer">{message}</p></>}
    </Frame>
  );
}

/** Windows over a job, a project or the About panel. */
export default function Windows(props: Props) {
  if (!props.view.level) return null;
  if (props.view.panel === 'about') return <Flags {...props} />;
  return <><Details {...props} />{props.view.level === 3 && <Skill {...props} />}</>;
}
