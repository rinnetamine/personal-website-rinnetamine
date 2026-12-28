import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'vite';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

let vite, cv, search, panels, page, paper;
const decode = (s) => s.replace(/&#x27;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, '&');

before(async () => {
  vite = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' });
  cv = await vite.ssrLoadModule('/src/terminal/cv.ts');
  search = await vite.ssrLoadModule('/src/terminal/search.ts');
  panels = await vite.ssrLoadModule('/src/terminal/Panels.tsx');
  const html = renderToStaticMarkup(createElement((await vite.ssrLoadModule('/src/terminal/Terminal.tsx')).default));
  page = decode(html.replace(/<[^>]+>/g, ''));
  paper = decode(html.match(/<article.*<\/article>/s)[0].replace(/<[^>]+>/g, ''));
});
after(() => vite.close());

const draw = (view) => renderToStaticMarkup(createElement(panels.panels[view.panel].Body, { view }));

/** Every string in the CV data, except ids. */
function strings(value, key = '') {
  if (key === 'id') return [];
  if (typeof value === 'string') return [value];
  return Object.entries(value).flatMap(([k, v]) => strings(v, k));
}

test('every entry in cv.ts is on the plain CV and can be found', () => {
  const all = strings({ ...cv });
  assert.ok(all.length > 80);
  assert.deepEqual(all.filter((s) => !paper.includes(s)), []);
  assert.deepEqual(all.filter((s) => !search.find(s).count), []);
});

test('the page holds no phone number, no Timerr.lat and no IBM name', () => {
  assert.doesNotMatch(page, /\+\s?\d{3}|\d{8}|timerr|\bIBM\b/i);
});

test('find ignores case and accents', () => {
  assert.deepEqual(search.matches('Mārtiņa CTF', 'martina'), [[0, 7]]);
  assert.equal(search.find('azure').count, 2);
  assert.equal(search.find('AZURE').count, 2);
  assert.equal(search.find('no such text').count, 0);
});

test('shown and hidden lines add up to the whole CV, in order', () => {
  const flat = (rows) => rows.flatMap((r) => ('line' in r ? [r.line] : r.hidden));
  const every = search.lines.map((_, i) => i);
  for (const query of ['azure', 'martina', 'a', '(', 'no such text']) assert.deepEqual(flat(search.find(query).rows), every, query);
  const gap = search.find('azure').rows.find((r) => 'hidden' in r).hidden;
  const opened = search.find('azure', [gap[0]]).rows;
  assert.deepEqual(flat(opened), every);
  assert.ok(opened.some((r) => r.line === gap[0]));
});

test('all five jobs use the same form', () => {
  const forms = cv.jobs.map((_, row) => draw({ panel: 'jobs', row }));
  for (const form of forms) assert.deepEqual([...form.matchAll(/<dt>(\w+)/g)].map((m) => m[1]), ['Employer', 'Role', 'Place', 'Period']);
  cv.jobs.forEach((j, i) => assert.equal(forms[i].match(/<li/g).length, j.points.length));
});

test('the cross-reference has exactly these 22 marks', () => {
  const expected = {
    Swedbank: ['Microsoft 365', 'Entra ID', 'Active Directory', 'Intune', 'Azure', 'Helpdesk support', 'ticketing systems', 'troubleshooting'],
    AVBaltic: ['technical documentation', 'Docker', 'Proxmox', 'Linux (basic)', 'Tailscale', 'Laravel / PHP', 'SQL / MariaDB', 'HTML / CSS', 'Git / GitHub'],
    OffSeq: ['technical documentation', 'C#', 'HTML / CSS', 'Git / GitHub'],
    'CTF 2026': ['CTF competitions'],
  };
  const rows = draw({ panel: 'skills', row: 0 }).match(/<tr.*?<\/tr>/g).slice(1);
  assert.equal(rows.length, 21);
  const marked = rows.flatMap((r) => [...r.matchAll(/data-place="([^"]+)"/g)].map((m) => [m[1], decode(r.match(/<\/td><td>[^<]*<\/td><td>([^<]+)/)[1])]));
  assert.equal(marked.length, 22);
  for (const [place, skills] of Object.entries(expected)) assert.deepEqual(marked.filter((m) => m[0] === place).map((m) => m[1]), skills);
  assert.equal(rows.filter((r) => r.includes('<input')).length, 19);
  for (const row of panels.rowsOf('skills')) {
    for (const place of rows[row].match(/data-place/g).keys()) {
      const to = panels.targetOf(row, place);
      assert.ok(cv[to.panel][to.row]);
      if (to.mark !== undefined) assert.ok(cv[to.panel][to.row].points[to.mark]);
    }
  }
});
