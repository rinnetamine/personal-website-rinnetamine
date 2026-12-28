import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'vite';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

let vite, cv, search, chart, dump, html, page;
const decode = (s) => s.replace(/&#x27;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, '&');

before(async () => {
  vite = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' });
  cv = await vite.ssrLoadModule('/src/terminal/cv.ts');
  search = await vite.ssrLoadModule('/src/terminal/search.ts');
  chart = await vite.ssrLoadModule('/src/terminal/Chart.tsx');
  dump = (await vite.ssrLoadModule('/src/terminal/xxd.ts')).xxd;
  const { default: Terminal } = await vite.ssrLoadModule('/src/terminal/Terminal.tsx');
  html = renderToStaticMarkup(createElement(Terminal));
  page = decode(html.replace(/<[^>]+>/g, ''));
});
after(() => vite.close());

/** Every string in the CV data, except ids. */
function strings(value, key = '') {
  if (key === 'id') return [];
  if (typeof value === 'string') return [value];
  return Object.entries(value).flatMap(([k, v]) => strings(v, k));
}

test('every entry in cv.ts is on the page and can be found with grep', () => {
  const all = strings({ ...cv });
  assert.ok(all.length > 80);
  assert.deepEqual(all.filter((s) => !page.includes(s)), []);
  assert.deepEqual(all.filter((s) => !search.grep(s).size), []);
});

test('there is no phone number on the page', () => {
  const withoutDump = html.replace(/<pre.*?<\/pre>/gs, '').replace(/<[^>]+>/g, '');
  assert.doesNotMatch(withoutDump, /\+\s?\d{3}|\d{8}/);
});

test('grep ignores case and accents', () => {
  assert.ok(search.grep('azure').get('experience/swedbank').some((t) => t.includes('Intune and Azure')));
  assert.ok(search.grep('martina').get('projects/martina-ctf').some((t) => t.includes('Mārtiņa CTF 2026')));
  assert.deepEqual(search.matches('Mārtiņa CTF', 'martina'), [[0, 7]]);
  assert.equal(search.grep('(').size > 0, true);
});

test('whole words do not match inside other words', () => {
  const twin = "Built a digital twin of LMT's optical network";
  assert.equal(search.matches(twin, 'Git').length, 1);
  assert.equal(search.matches(twin, 'Git', true).length, 0);
});

test('each job block shows the organisation, role, place, dates and every bullet', () => {
  for (const j of cv.jobs) {
    const block = decode(html.match(new RegExp(`<article id="experience-${j.id}".*?</article>`))[0].replace(/<[^>]+>/g, ''));
    for (const s of strings(j)) assert.ok(block.includes(s), `${j.id}: ${s}`);
  }
});

test('the splice chart connects exactly these 13 skills', () => {
  const expected = {
    swedbank: ['Microsoft 365', 'Entra ID', 'Active Directory', 'Intune', 'Azure', 'Helpdesk support', 'ticketing systems', 'troubleshooting'],
    avbaltic: ['technical documentation', 'Laravel / PHP', 'SQL / MariaDB'],
    offseq: ['C#'],
    'martina-ctf': ['CTF competitions'],
  };
  const drawn = [...html.matchAll(/<button class="skill">([^<]+)<\/button>.*?<a href="#(?:experience|projects)-([^"]+)"/g)].map((m) => [m[2], m[1]]);
  assert.deepEqual(drawn, Object.entries(expected).flatMap(([place, skills]) => skills.map((s) => [place, s])));
  for (const [place, i] of Object.values(chart.splices)) assert.ok(chart.entries.find((e) => e.key === place).points[i]);
});

test('the hex dump holds the UTF-8 bytes of the title', () => {
  const title = 'Mārtiņa CTF 2026';
  assert.equal(dump(title), '00000000: 4dc4 8172 7469 c586 6120 4354 4620 3230  M..rti..a CTF 20\n00000010: 3236                                     26');
  for (const columns of [16, 6]) {
    const hex = dump(title, columns).split('\n').map((l) => l.slice(10).split('  ')[0].replaceAll(' ', '')).join('');
    assert.equal(Buffer.from(hex, 'hex').toString('utf8'), title);
    assert.ok(page.includes(dump(title, columns)));
  }
});

test('the patch panel has a port for each challenge and plugs in the solved ones', () => {
  const ports = html.match(/<div class="panel".*?<\/div>/)[0];
  assert.equal(ports.match(/<i/g).length, 96);
  assert.equal(ports.match(/class="in"/g).length, 69);
});
