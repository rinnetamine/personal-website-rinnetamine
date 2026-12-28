import type { ReactNode } from 'react';
import { jobs, type Job, type JobId } from './cv';
import { Command, Dates, Entry, Points } from './Session';

/** The four plain fields of a job, with labels written the way the tool writes them. */
function Fields({ job, label, value = (v) => v }: { job: Job; label: (name: string) => string; value?: (v: ReactNode) => ReactNode }) {
  return (
    <>
      <p><span className="dim">{label('organisation')}</span>{value(<b>{job.org}</b>)}</p>
      <p><span className="dim">{label('role')}</span>{value(job.role)}</p>
      <p><span className="dim">{label('place')}</span>{value(job.place)}</p>
      <p><span className="dim">{label('dates')}</span>{value(<Dates>{job.dates}</Dates>)}</p>
    </>
  );
}

const Work = ({ job, before, after }: { job: Job; before?: string; after?: (last: boolean) => string }) => (
  <ul>
    {job.points.map((p, i) => (
      <li key={p}><span className="dim">{before}</span>{p}{after && <span className="dim">{after(i === job.points.length - 1)}</span>}</li>
    ))}
  </ul>
);

const capital = (s: string) => s[0].toUpperCase() + s.slice(1);

/** Each job in the format of a tool from that kind of work: [prompt, command, output]. */
const tools: Record<JobId, [string | undefined, string, (job: Job) => ReactNode]> = {
  swedbank: ['PS>', 'Get-Content swedbank.json | ConvertFrom-Json | Format-List', (job) => {
    const label = (name: string) => `${capital(name).padEnd(12)} : `;
    return <><Fields job={job} label={label} /><div className="work"><span className="dim">{label('work')}</span><Work job={job} before="- " /></div></>;
  }],
  lmt: ['riga>', 'show experience lmt', (job) => (
    <>
      <p className="dim">!</p>
      <Fields job={job} label={(name) => (name === 'organisation' ? `${name} ` : ` ${name} `)} />
      <p className="dim">!</p>
      <p className="dim">work</p>
      <Work job={job} before=" description " />
      <p className="dim">!</p>
    </>
  )],
  avbaltic: ['MariaDB [cv]>', "SELECT * FROM experience WHERE organisation = 'AVBaltic'\\G", (job) => {
    const label = (name: string) => `${name.padStart(12)}: `;
    return (
      <>
        <p className="row dim"><span>{'*'.repeat(27)}</span> 1. row <span>{'*'.repeat(27)}</span></p>
        <Fields job={job} label={label} />
        <div className="work"><span className="dim">{label('work')}</span><Work job={job} before="- " /></div>
      </>
    );
  }],
  gongu: [undefined, 'lp experience/gongu', (job) => (
    <>
      <p className="head"><b>{job.org}</b></p>
      <p className="ends"><span>{job.role}</span> <span>{job.place}</span></p>
      <p><Dates>{job.dates}</Dates></p>
      <Work job={job} />
    </>
  )],
  offseq: ['>', 'Print(offseq)', (job) => (
    <>
      <p className="dim">Job {'{'}</p>
      <Fields job={job} label={(name) => `  ${capital(name)}: `} value={(v) => <><span className="dim">"</span>{v}<span className="dim">",</span></>} />
      <p className="dim">{`  Work: string[${job.points.length}] {`}</p>
      <Work job={job} before={'    "'} after={(last) => (last ? '"' : '",')} />
      <p className="dim">{'  }'}</p>
      <p className="dim">{'}'}</p>
    </>
  )],
};

export default function Jobs() {
  return (
    <div id="experience">
      <h2 className="title">Experience</h2>
      {jobs.map((job) => {
        const [prompt, command, output] = tools[job.id];
        return (
          <article key={job.id} id={`experience-${job.id}`} className="tool">
            <Command level="h3" title={job.org} prompt={prompt}>{command}</Command>
            <div className={`output-${job.id}`}>{output(job)}</div>
          </article>
        );
      })}
      <div className="paper">
        {jobs.map((j) => <Entry key={j.id} name={j.org} about={`${j.role}, ${j.place}`} dates={j.dates}><Points>{j.points}</Points></Entry>)}
      </div>
    </div>
  );
}
