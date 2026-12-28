import { about, contact, hardSkills, jobs, person, projects, recommendation, schools } from './cv';

/** `head` is the index of the line that names the source, such as the job that a duty belongs to. */
export interface Line { text: string; head: number }

/** The CV line by line, in the order of the plain CV. */
export const lines: Line[] = [];

const block = (head: string, texts: (string | undefined)[]) => {
  const at = lines.length;
  for (const text of [head, ...texts]) if (text) lines.push({ text, head: at });
};
const join = (...parts: (string | undefined)[]) => parts.filter(Boolean).join(', ');

block(join(person.name, person.headline, person.location), [contact.email, contact.linkedin, contact.github]);
block('About', [about.text, `Languages: ${about.languages}`, `Outside work: ${about.outside}`]);
for (const j of jobs) block(join(j.org, j.role, j.place, j.dates), j.points);
for (const g of hardSkills) block(join('Skills', g.name), [g.skills.join(', ')]);
for (const p of projects) block(join(p.name, p.event, p.result, p.dates), [...p.points, p.link]);
block('Education', schools.map((s) => join(`${s.org} (${s.short})`, s.role, s.dates)));
block(join('Recommendation', recommendation.author, recommendation.role), [recommendation.link, ...recommendation.paragraphs]);

/** Lower case without accents, one character for one, so positions still fit the original text. */
const fold = (s: string) => s.normalize('NFC').split('').map((c) => c.toLowerCase().normalize('NFD')[0]).join('');

/** Start and end of every match. */
export function matches(text: string, query: string): [number, number][] {
  const found: [number, number][] = [];
  const [t, q] = [fold(text), fold(query)];
  for (let at = q ? t.indexOf(q) : -1; at >= 0; at = t.indexOf(q, at + q.length)) found.push([at, at + q.length]);
  return found;
}

export type Row = { line: number } | { hidden: number[] };

/** Matching lines and their sources, with everything between them collapsed. `open` holds the first line of each gap that was opened. */
export function find(query: string, open: number[] = []): { count: number; rows: Row[] } {
  const hits = lines.flatMap((l, i) => (matches(l.text, query).length ? [i] : []));
  const shown = new Set(hits.flatMap((i) => [i, lines[i].head]));
  const rows: Row[] = [];
  let gap: number[] = [];
  const close = () => {
    if (gap.length) rows.push(...(open.includes(gap[0]) ? gap.map((line) => ({ line })) : [{ hidden: gap }]));
    gap = [];
  };
  lines.forEach((_, i) => {
    if (!shown.has(i)) return gap.push(i);
    close();
    rows.push({ line: i });
  });
  close();
  return { count: hits.length, rows };
}
