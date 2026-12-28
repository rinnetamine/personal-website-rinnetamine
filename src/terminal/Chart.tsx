import { Fragment, useState, type CSSProperties } from 'react';
import { hardSkills, jobs, projects, type JobId, type ProjectId } from './cv';

/** Where each skill was used, and the bullet there that shows it. */
export const splices: Record<string, [JobId | ProjectId, number]> = {
  'Microsoft 365': ['swedbank', 1],
  'Entra ID': ['swedbank', 1],
  'Active Directory': ['swedbank', 1],
  Intune: ['swedbank', 1],
  Azure: ['swedbank', 1],
  'Helpdesk support': ['swedbank', 0],
  'ticketing systems': ['swedbank', 0],
  troubleshooting: ['swedbank', 1],
  'technical documentation': ['avbaltic', 1],
  'Laravel / PHP': ['avbaltic', 0],
  'SQL / MariaDB': ['avbaltic', 0],
  'C#': ['offseq', 0],
  'CTF competitions': ['martina-ctf', 0],
};

export const entries = [
  ...jobs.map((j) => ({ key: j.id, id: `experience-${j.id}`, source: `experience/${j.id}`, name: j.org, points: j.points })),
  ...projects.map((p) => ({ key: p.id, id: `projects-${p.id}`, source: `projects/${p.id}`, name: p.name, points: p.points })),
];
const entryOf = (skill: string) => entries.find((e) => e.key === splices[skill][0])!;

/** TIA-598 order: blue, orange, green, brown, slate. */
const colours = ['#4f8ff7', '#f0883e', '#4ac26b', '#b8834f', '#8d9bb0'];

// The drawing uses the text grid: 9.6px by 24px at 16px JetBrains Mono.
const col = (n: number) => n * 9.6;
const mid = (row: number) => row * 24 + 12;
const names = 30;
const splice = 56.5;
const lanes = 61;
const tray = 78.5;

let next = 0;
const cables = hardSkills.map((group, cable) => {
  const top = next;
  next += group.skills.length + 1;
  return {
    ...group, colour: colours[cable], row: top + Math.floor((group.skills.length - 1) / 2),
    fibres: group.skills.map((name, i) => ({ name, row: top + i, colour: colours[i] })),
  };
});
const height = (next - 1) * 24;

const places = entries.flatMap((entry) => {
  const fibres = cables.flatMap((c) => c.fibres).filter((f) => splices[f.name]?.[0] === entry.key);
  if (!fibres.length) return [];
  const row = Math.round(fibres.reduce((sum, f) => sum + f.row, 0) / fibres.length);
  const ports = fibres.map((f, i) => ({ ...f, port: mid(row) + (i - Math.ceil((fibres.length - 1) / 2)) * 6 }));
  const down = ports.filter((f) => mid(f.row) < f.port).length;
  // The fibre with the longest way to go turns last, so no two cross.
  return [{ entry, row, fibres: ports.map((f, i) => ({ ...f, lane: col(lanes + 2 * (i < down ? down - 1 - i : i - down)) })) }];
});

function route({ name, row, port, lane }: { name: string; row: number; port: number; lane: number }) {
  const y = mid(row);
  const start = `M${col(names + name.length + 1)} ${y}`;
  if (port === y) return `${start}H${col(tray)}`;
  const turn = Math.min(8, Math.abs(port - y) / 2) * Math.sign(port - y);
  const r = Math.abs(turn);
  return `${start}H${lane - r}Q${lane} ${y} ${lane} ${y + turn}V${port - turn}Q${lane} ${port} ${lane + r} ${port}H${col(tray)}`;
}

export default function Chart({ jump }: { jump: (id: string) => void }) {
  const [active, setActive] = useState<string | null>(null);
  const place = (entry: (typeof entries)[number]) => (
    <a href={`#${entry.id}`} onClick={(e) => { e.preventDefault(); jump(entry.id); }}>{entry.name}</a>
  );
  const on = (skill: string) => (active === skill ? 'on' : undefined);

  return (
    <div className={active ? 'chart lit' : 'chart'} onPointerLeave={(e) => { if (e.pointerType === 'mouse') setActive(null); }} onBlur={() => setActive(null)}>
      <div className="drawing">
        <ul className="cables">
          {cables.map((c) => (
            <li key={c.id} style={{ '--colour': c.colour } as CSSProperties}>
              <b style={{ '--drop': c.row - c.fibres[0].row } as CSSProperties}>{c.name}</b>
              <ul>
                {c.fibres.map((f) => (
                  <li key={f.name} className={on(f.name)} style={{ '--colour': f.colour } as CSSProperties}>
                    {splices[f.name] ? (
                      <>
                        <button className="skill" onPointerEnter={() => setActive(f.name)} onFocus={() => setActive(f.name)} onClick={() => setActive(f.name)}>{f.name}</button>
                        <span className="run" aria-hidden="true" /><span className="to"> {place(entryOf(f.name))}</span>
                      </>
                    ) : <span className="skill">{f.name}</span>}
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ul>

        <svg viewBox={`0 0 ${col(96)} ${height}`} fill="none" aria-hidden="true">
          {cables.map((c) => (
            <Fragment key={c.id}>
              <path d={`M${col(c.name.length + 1)} ${mid(c.row)}H${col(24)}`} stroke={c.colour} strokeWidth="7" />
              {c.fibres.map((f, i) => {
                const from = mid(c.row) + (i - (c.fibres.length - 1) / 2) * 1.5;
                return <path key={f.name} className={on(f.name)} stroke={f.colour} d={`M${col(24)} ${from}C${col(27)} ${from} ${col(25.5)} ${mid(f.row)} ${col(29)} ${mid(f.row)}`} />;
              })}
            </Fragment>
          ))}
          {places.map((p) => (
            <Fragment key={p.entry.id}>
              {p.fibres.map((f) => (
                <g key={f.name} className={on(f.name)} stroke={f.colour}>
                  <path d={route(f)} />
                  {active === f.name && <path className="pulse" d={route(f)} pathLength="1" />}
                  <circle cx={col(splice)} cy={mid(f.row)} r="3.5" />
                </g>
              ))}
              <path className="tray" d={`M${col(tray)} ${p.fibres[0].port - 5}V${p.fibres[p.fibres.length - 1].port + 5}`} />
            </Fragment>
          ))}
        </svg>

        <ul className="places">
          {places.map((p) => <li key={p.entry.id} style={{ top: p.row * 24 }}>{place(p.entry)}</li>)}
        </ul>
      </div>
      <p className="proof" role="status">
        {active
          ? <><span className="dim">{entryOf(active).source}:</span> {entryOf(active).points[splices[active][1]]}</>
          : <span className="dim">Pick a skill to see the line behind it.</span>}
      </p>
    </div>
  );
}
