import type { ReactNode } from 'react';
import { hardSkills, jobs, projects, schools, softSkills, type JobId, type ProjectId, type SchoolId } from './cv';
import { Layer, Obj } from './parts';

/* The card a tile or trophy deals. */
export type EntryId = JobId | SchoolId | ProjectId;
export const SHEET = { w: 344, h: 374 };
const SHEET_OUTLINE = `M4,14H226L240,0H340a4,4 0 0 1 4,4V370a4,4 0 0 1 -4,4H4a4,4 0 0 1 -4,-4V18a4,4 0 0 1 4,-4Z`;

function entry(id: EntryId) {
  const job = jobs.find((j) => j.id === id);
  if (job) return { title: job.org, sub: job.role, when: `${job.dates}, ${job.place}`, points: job.points };
  const school = schools.find((s) => s.id === id);
  if (school) return { title: `${school.org} (${school.short})`, sub: school.role, when: school.dates, points: [] };
  const p = projects.find((q) => q.id === id)!;
  return { title: p.name, sub: [p.event, p.result].filter(Boolean).join(', '), when: p.dates, points: p.points, link: p.link };
}

export function EntryCard({ id, x, y, held, inert, onPick }: { id: EntryId; x: number; y: number; held: boolean; inert: boolean; onPick: () => void }) {
  const e = entry(id);
  return (
    <Obj id="sheet" x={x} y={y} {...SHEET} tall={5} outline={SHEET_OUTLINE} className={held ? 'held' : ''}>
      <div className="fill" {...(inert ? { inert: '' } : {})}>
        <Layer z={1} {...SHEET}><path d={SHEET_OUTLINE} fill="#a9b1b7" /></Layer>
        <Layer z={2.5} {...SHEET}><path d={SHEET_OUTLINE} fill="#fdfdfd" /><path d="M0,26V18a4,4 0 0 1 4,-4H226L240,0H340a4,4 0 0 1 4,4V26Z" fill="#1f47c8" /></Layer>
        <button className="hit" onClick={onPick} tabIndex={held ? -1 : 0} style={{ transform: 'translateZ(3px)' }} aria-label={`Lean in to the card: ${e.title}`} />
        <article className="sheet m" aria-live="polite" key={id}>
          <h2>{e.title}</h2>
          <p className="sub">{e.sub}</p>
          <p>{e.when}</p>
          {e.points.length > 0 && <ul>{e.points.map((p) => <li key={p}>{p}</li>)}</ul>}
          {'link' in e && e.link && <a href={`https://${e.link}`} target="_blank" rel="noreferrer">{e.link}</a>}
        </article>
      </div>
    </Obj>
  );
}

/* Ten skill cards. Hard skills are black boards with contacts, soft skills are round pink stock. */
export const CARD = { w: 172, h: 154 };
const HARD = 'M4,0H140L154,14H168a4,4 0 0 1 4,4V150a4,4 0 0 1 -4,4H4a4,4 0 0 1 -4,-4V4a4,4 0 0 1 4,-4Z';
const SOFT = 'M34,0H138a34,34 0 0 1 34,34V148a6,6 0 0 1 -6,6H34a34,34 0 0 1 -34,-34V34a34,34 0 0 1 34,-34Z';

/** Cut-paper pictures for the soft skills. */
const art: Record<string, ReactNode> = {
  calm: <g fill="none" stroke="#1a1e22" strokeWidth="3.4" strokeLinejoin="round" strokeLinecap="round"><path d="M16,104L26,84L36,120L48,78L60,124L70,92L78,108Q84,116 92,106T108,104T126,104H156" /></g>,
  people: <><path d="M54,62L61,78L76,68L73,86L91,86L79,98L92,110L74,110L77,128L62,118L54,134L46,118L31,128L34,110L16,110L29,98L17,86L35,86L32,68L47,78Z" fill="#1a1e22" /><circle cx="112" cy="98" r="32" fill="#fff" /></>,
  leading: <><g fill="none" stroke="#1a1e22" strokeWidth="2.6"><path d="M128,92L84,72M128,92H72M128,92L84,120" /></g><circle cx="130" cy="94" r="19" fill="#1a1e22" /><circle cx="78" cy="72" r="10" fill="#fff" /><circle cx="56" cy="96" r="10" fill="#fff" /><circle cx="78" cy="122" r="10" fill="#fff" /></>,
  data: <>{[...Array(24)].map((_, i) => { const cx = 28 + (i % 8) * 16.6, cy = 82 + Math.floor(i / 8) * 20; return i === 13 ? <g key={i}><circle cx={cx} cy={cy} r="12.5" fill="#fff" /><circle cx={cx} cy={cy} r="5.6" fill="#1a1e22" /></g> : <circle key={i} cx={cx} cy={cy} r="5.6" fill="#1a1e22" />; })}</>,
  explaining: <><path d="M52,74C20,72 14,122 46,124C78,126 74,84 50,90C28,96 40,118 56,108C74,96 56,70 38,84C22,98 60,134 78,102" fill="none" stroke="#1a1e22" strokeWidth="3.2" /><path d="M78,102H150" stroke="#1a1e22" strokeWidth="3.2" /><circle cx="150" cy="102" r="9" fill="#fff" /></>,
};

const source = (id: JobId | ProjectId) => {
  const j = jobs.find((k) => k.id === id);
  return j ? { name: j.org, points: j.points } : projects.find((p) => p.id === id)!;
};

function Back({ id }: { id: string }) {
  const soft = softSkills.find((s) => s.id === id);
  if (soft) return <><h3>{soft.name}</h3>{soft.proof.map((p) => <p key={p}>{p}</p>)}</>;
  const hard = hardSkills.find((s) => s.id === id)!;
  return (
    <>
      <h3>{hard.name}</h3>
      {[...new Set(hard.used.map(([from]) => from))].map((from) => (
        <div key={from}><b>{source(from).name}</b>{hard.used.filter(([f]) => f === from).map(([, i]) => <p key={i}>{source(from).points[i]}</p>)}</div>
      ))}
    </>
  );
}

function SkillCard({ id, x, y, held, flipped, inert, onPick }: { id: string; x: number; y: number; held: boolean; flipped: boolean; inert: boolean; onPick: () => void }) {
  const hard = hardSkills.find((s) => s.id === id);
  const name = hard?.name ?? softSkills.find((s) => s.id === id)!.name;
  const d = hard ? HARD : SOFT;
  const [face, side] = hard ? ['#171a1d', '#4a5259'] : ['#f3a9bd', '#c77f93'];
  return (
    <Obj id={id} x={x} y={y} {...CARD} tall={5} outline={d} className={`skill ${hard ? 'hard' : 'soft'} ${held ? 'held' : ''}`}>
      <div className="fill" {...(inert ? { inert: '' } : {})}>
        <div className="flip">
          <Layer z={0.6} {...CARD}><path d={d} fill={side} /></Layer>
          <Layer z={1.4} {...CARD}><path d={d} fill={side} /></Layer>
          <div className="face-up" aria-hidden={flipped}>
            <Layer z={0} {...CARD}><path d={d} fill={face} />
              {hard ? [...Array(15)].map((_, i) => <rect key={i} x={9 + i * 10.4} y="143" width="7" height="11" rx="1" fill="url(#gold)" />) : art[id]}
            </Layer>
            <div className="front m"><h3>{name}</h3>{hard && <p>{hard.skills.join(', ')}</p>}</div>
          </div>
          <div className="face-down" aria-hidden={!flipped}>
            <Layer z={0} {...CARD}><path d={d} fill={hard ? '#e9ecee' : '#fde9ee'} transform={`translate(${CARD.w} 0) scale(-1 1)`} />
              {hard && [...Array(15)].map((_, i) => <rect key={i} x={9 + i * 10.4} y="143" width="7" height="11" rx="1" fill="url(#gold)" />)}
            </Layer>
            <div className="back m"><Back id={id} /></div>
          </div>
        </div>
        <button className="hit" style={{ transform: 'translateZ(4px)' }} onClick={onPick} aria-label={held ? `Turn over: ${name}` : `${name}: pick up and turn over`} />
      </div>
    </Obj>
  );
}

export function SkillCards({ x, y, across, held, flipped, onPick }: { x: number; y: number; across: 1 | 2; held: string | null; flipped: boolean; onPick: (id: string) => void }) {
  return (
    <div className="group" role="group" aria-label="Skills">
      {[hardSkills, softSkills].flatMap((set, kind) => set.map((s, i) => {
        // `across` 1: two columns of five. 2: each kind takes two columns.
        const col = across === 1 ? kind : kind * 2 + (i % 2);
        const row = across === 1 ? i : Math.floor(i / 2);
        return (
          <SkillCard key={s.id} id={s.id} x={x + col * (CARD.w + 5)} y={y + row * (CARD.h + 9)}
            held={held === s.id} flipped={held === s.id && flipped} inert={held !== null && held !== s.id} onPick={() => onPick(s.id)} />
        );
      }))}
    </div>
  );
}
