import { about, contact, hardSkills, jobs, person, projects, recommendation, schools } from './cv';

export interface Line { source: string; text: string }

const from = (source: string, ...texts: (string | undefined)[]): Line[] =>
  texts.flatMap((text) => (text ? [{ source, text }] : []));

export const lines: Line[] = [
  ...from('whoami', person.name, person.headline, person.location, contact.email, contact.linkedin, contact.github),
  ...from('about.txt', about.text, `Languages: ${about.languages}`, `Outside work: ${about.outside}`),
  ...jobs.flatMap((j) => from(`experience/${j.id}`, `${j.org}, ${j.role}, ${j.place}, ${j.dates}`, ...j.points)),
  ...hardSkills.flatMap((g) => from('skills', `${g.name}: ${g.skills.join(', ')}`)),
  ...projects.flatMap((p) => from(`projects/${p.id}`, [p.name, p.event, p.result, p.dates].filter(Boolean).join(', '), ...p.points, p.link)),
  ...schools.flatMap((s) => from('education.txt', `${s.org} (${s.short}), ${s.role}, ${s.dates}`)),
  ...from('mail', `From: ${recommendation.author}, ${recommendation.role}`, recommendation.link, ...recommendation.paragraphs),
];

/** Lower case without accents, one character for one, so positions still fit the original text. */
const fold = (s: string) => s.normalize('NFC').split('').map((c) => c.toLowerCase().normalize('NFD')[0]).join('');

/** Start and end of every match. A whole word is not one inside a domain name such as github.com. */
export function matches(text: string, query: string, word = false): [number, number][] {
  const q = fold(query).replace(/[.*+?^${}()|[\]\\/]/g, '\\$&');
  if (!q) return [];
  const re = new RegExp(word ? `(?<![\\p{L}\\p{N}])${q}(?![\\p{L}\\p{N}]|\\.\\p{L})` : q, 'gu');
  return [...fold(text).matchAll(re)].map((m) => [m.index, m.index + m[0].length]);
}

/** Matching lines grouped by source. */
export function grep(query: string, word = false): Map<string, string[]> {
  const found = new Map<string, string[]>();
  for (const { source, text } of lines) {
    if (matches(text, query, word).length) found.set(source, [...(found.get(source) ?? []), text]);
  }
  return found;
}
