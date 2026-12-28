import { Fragment, type CSSProperties, type ReactNode } from 'react';
import { jobs, projects } from './cv';
import { details, words } from './details';
import { Field, marks, Out, skills, type View } from './Panels';

interface Item { name: string; image?: string; to: View }

/** What can be opened from the window of a job or project: its screens, or else the skills used there. */
export function itemsOf({ panel, row }: View): Item[] {
  const { id } = (panel === 'jobs' ? jobs : projects)[row];
  if (id === 'lmt') return [{ name: 'Recommendation letter', to: { panel: 'letter', row: 0 } }];
  const screens = panel === 'projects' ? details[projects[row].id].screens : [];
  if (screens.length) return screens.map((s, item) => ({ ...s, to: { panel, row, level: 3, item } }));
  return skills.flatMap(({ name }, i) => (marks[name]?.some((m) => m[1] === id) ? [{ name, to: { panel: 'skills' as const, row: i } }] : []));
}

export const hasWindow = ({ panel }: View) => panel === 'jobs' || panel === 'projects';

interface Props { view: View; choose: (item: number) => void; open: (to: View) => void; close: () => void }

function Frame({ path, level, under, className = '', children, keys }: { path: string[]; level: number; under?: boolean; className?: string; children: ReactNode; keys: ReactNode }) {
  return (
    <section role="dialog" aria-label={path.join(', ')} tabIndex={-1} className={`window level-${level} ${under ? 'under' : ''} ${className}`} {...(under ? { inert: '' } : {})}>
      <p className="path"><span>{path.join(' > ')}</span><span>Level {level}</span></p>
      {children}
      <div className="hints">{keys}</div>
    </section>
  );
}

function Details({ view, choose, open, close }: Props) {
  const items = itemsOf(view);
  const item = view.item ?? 0;
  const job = view.panel === 'jobs' ? jobs[view.row] : null;
  const project = job ? null : projects[view.row];
  const more = project && details[project.id];
  const screens = Boolean(items[0]?.image);
  const text = job ? words[job.id] : [];
  return (
    <Frame
      path={[job ? 'Jobs' : 'Projects', job ? job.org : project!.name]} level={2} under={view.level === 3} className={screens ? 'tall' : ''}
      keys={<>
        {items.length > 0 && <button onClick={() => open(items[item].to)}>Enter=Open</button>}
        {items.length > 1 && <button onClick={() => choose((item + 1) % items.length)}>{screens ? 'Left/Right=Choose screen' : 'Arrows=Choose skill'}</button>}
        <button onClick={close}>Esc=Close</button>
      </>}
    >
      {text.length > 0 && <h3>In my words</h3>}
      {text.map((t) => <p key={t} className="words">{t}</p>)}
      {project && more && (
        <dl className="form">
          {more.does && <Field name="What it does">{more.does}</Field>}
          {more.role && <Field name="My role">{more.role}</Field>}
          <Field name="Result">{[project.result, project.event].filter(Boolean).join(', ')}</Field>
          {more.team && <Field name="Team">{more.teamLink ? <a href={`https://${more.teamLink}`}>{more.team}</a> : more.team}</Field>}
          {more.builtWith && <Field name="Built with">{more.builtWith}</Field>}
          {more.highlights && <Field name="Highlights">{more.highlights.map((h) => <Fragment key={h}>{h}<br /></Fragment>)}</Field>}
          {project.link && <Field name="GitHub"><Out to={project.link} /></Field>}
        </dl>
      )}
      {items.length > 0 && items[0].to.panel !== 'letter' && <h3>{screens ? 'Screens' : 'Skills used here'}</h3>}
      <ul className={screens ? 'items screens' : 'items'} style={{ '--col': `${Math.max(...items.map((i) => i.name.length)) + 2}ch` } as CSSProperties}>
        {items.map((it, i) => (
          <li key={it.name}>
            <button aria-current={i === item} onFocus={() => i !== item && choose(i)} onClick={() => open(it.to)}>
              {it.image && <span className="thumb"><img src={it.image} alt="" /></span>}
              <span className="name"><span aria-hidden="true">{i === item ? 'S' : '_'}</span> {it.name}</span>
            </button>
          </li>
        ))}
      </ul>
    </Frame>
  );
}

function Screen({ view, choose, close }: Props) {
  const { name, screens } = { ...projects[view.row], ...details[projects[view.row].id] };
  const item = view.item ?? 0;
  return (
    <Frame
      path={['Projects', name, screens[item].name]} level={3}
      keys={<>
        <button onClick={() => choose((item + 1) % screens.length)}>Left/Right=Other screens</button>
        <button onClick={close}>Esc=Close</button>
        <span>Screen {item + 1} of {screens.length}</span>
      </>}
    >
      <img className="shot" src={screens[item].image} width={960} height={540} alt={`${name}: ${screens[item].name}`} />
    </Frame>
  );
}

/** Windows over a job or project: level 2 has the details, level 3 one screenshot. */
export default function Windows(props: Props) {
  if (!props.view.level) return null;
  return <><Details {...props} />{props.view.level === 3 && <Screen {...props} />}</>;
}
