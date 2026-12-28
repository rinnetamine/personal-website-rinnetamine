import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
import { createServer } from 'vite';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

let vite, cv, search, panels, windows, texts, page, paper;
const decode = (s) => s.replace(/&#x27;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, '&');

before(async () => {
  vite = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' });
  cv = await vite.ssrLoadModule('/src/terminal/cv.ts');
  search = await vite.ssrLoadModule('/src/terminal/search.ts');
  panels = await vite.ssrLoadModule('/src/terminal/Panels.tsx');
  windows = await vite.ssrLoadModule('/src/terminal/Windows.tsx');
  texts = await vite.ssrLoadModule('/src/terminal/details.ts');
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

test('the cross-reference has exactly these 21 marks', () => {
  const expected = {
    Swedbank: ['Microsoft 365', 'Entra ID', 'Active Directory', 'Intune', 'Azure', 'Helpdesk support', 'ticketing systems', 'MFA, access & device issues'],
    AVBaltic: ['project & user docs', 'Docker', 'Proxmox', 'Linux (basic)', 'Tailscale', 'Laravel / PHP', 'SQL / MariaDB', 'HTML / CSS', 'Git / GitHub'],
    OffSeq: ['project & user docs', 'C#', 'HTML / CSS', 'Git / GitHub'],
  };
  const rows = draw({ panel: 'skills', row: 0 }).match(/<tr.*?<\/tr>/g).slice(1);
  assert.equal(rows.length, 19);
  const marked = rows.flatMap((r) => [...r.matchAll(/class="place">([^<]+)/g)].map((m) => [m[1], decode(r.match(/<\/td><td>[^<]*<\/td><td>([^<]+)/)[1])]));
  assert.equal(marked.length, 21);
  for (const [place, skills] of Object.entries(expected)) assert.deepEqual(marked.filter((m) => m[0] === place).map((m) => m[1]), skills);
  assert.equal(rows.filter((r) => r.includes('<input')).length, 18);
  for (const row of panels.rowsOf('skills')) {
    for (const place of rows[row].match(/class="place"/g).keys()) {
      const to = panels.targetOf(row, place);
      assert.ok(cv[to.panel][to.row]);
      if (to.mark !== undefined) assert.ok(cv[to.panel][to.row].points[to.mark]);
    }
  }
});

const drawWindow = (view) => decode(renderToStaticMarkup(createElement(windows.default, { view })));

test('every job and project opens a window with its own text and things to open', () => {
  const names = (view) => windows.itemsOf(view).map((i) => i.name);
  assert.deepEqual(cv.jobs.map((_, row) => names({ panel: 'jobs', row }).length), [8, 1, 9, 0, 4]);
  assert.deepEqual(names({ panel: 'jobs', row: 4 }), ['project & user docs', 'C#', 'HTML / CSS', 'Git / GitHub']);
  assert.deepEqual(cv.projects.flatMap((_, row) => names({ panel: 'projects', row })), []);
  cv.jobs.forEach((j, row) => {
    const html = drawWindow({ panel: 'jobs', row, level: 2 });
    for (const s of [j.org, ...texts.words[j.id], ...names({ panel: 'jobs', row })]) assert.ok(html.includes(s), s);
  });
  cv.projects.forEach((p, row) => {
    const html = drawWindow({ panel: 'projects', row, level: 2 });
    for (const s of strings(texts.details[p.id])) assert.ok(html.includes(s), s);
    assert.ok(!html.includes('<img'));
  });
});

test('a skill window shows every place, only real proof, and the marked skills of its group', () => {
  for (const { to, name } of cv.jobs.flatMap((_, row) => windows.itemsOf({ panel: 'jobs', row })).filter((i) => i.to.level === 3)) {
    const html = drawWindow(to).split('level-3')[1];
    const proof = panels.marks[name].filter((m) => m[2] !== undefined).map(([panel, id, mark]) => cv[panel].find((e) => e.id === id).points[mark]);
    for (const line of proof) assert.ok(html.includes(line), `${name}: ${line}`);
    assert.equal(html.includes('In my CV'), proof.length > 0, name);
    assert.equal(html.match(/<dd>.*?<\/dd>/g)[1].match(/<button/g).length, panels.marks[name].length, name);
    const group = cv.hardSkills.find((g) => g.skills.includes(name)).skills;
    assert.deepEqual(windows.itemsOf(to).map((i) => i.name), group.filter((s) => s !== name && panels.marks[s]));
  }
});

test('the About panel shows its whole text', () => {
  const html = decode(draw({ panel: 'about', row: 0 }).replace(/<[^>]+>/g, ''));
  for (const s of texts.aboutMe.flat(2)) assert.ok(html.includes(s), s);
});

test('window and About texts stay out of the plain CV and find', () => {
  for (const s of [...Object.values(texts.words).flat(), ...texts.aboutMe.slice(0, -1).flatMap((a) => a[1])]) assert.ok(!paper.includes(s) && !search.find(s).count, s);
});

test('the PDF has two pages and no phone number', () => {
  const pdf = readFileSync('public/terminal/Artjoms_Dvils_CV.pdf');
  const raw = pdf.toString('latin1');
  assert.equal(raw.match(/\/Type\s*\/Page\b/g).length, 2);
  const parts = [raw];
  for (const m of raw.matchAll(/stream\r?\n/g)) {
    // Not every match starts a compressed stream.
    try { parts.push(inflateSync(pdf.subarray(m.index + m[0].length)).toString('latin1')); } catch {}
  }
  assert.ok(parts.length > 2);
  for (const part of parts) assert.doesNotMatch(part, /\+371|tel:/i);
});

test('the glass bends the page around its middle, and stays exact where it is flat', async () => {
  const { glassOf, pageAt } = await vite.ssrLoadModule('/src/terminal/glass.ts');
  const near = (a, b) => a.forEach((v, i) => assert.ok(Math.abs(v - b[i]) < 1e-6, `${a} is not ${b}`));
  const glass = glassOf(1440, 900, false);
  near(pageAt(glass, 720, 450), [720, 450]);
  const [x, y] = pageAt(glass, 100, 60);
  near(pageAt(glass, 1340, 840), [1440 - x, 900 - y]);
  assert.ok(x < 100 && y < 60);
  near(pageAt(glassOf(390, 844, true), 17, 830), [17, 830]);
});

test('only a loose quote mark sends a search to the database, and the database gives up its hidden row', async () => {
  const ctf = await vite.ssrLoadModule('/src/terminal/ctf.ts');
  for (const q of ["bank's", "LMT's", "I'm", 'azure']) assert.equal(ctf.isRisky(q), false, q);
  const { default: init } = await import('sql.js');
  const sql = await init();
  const seen = (q) => {
    assert.ok(ctf.isRisky(q), q);
    return ctf.ask(sql, q).filter(([, text]) => text === ctf.flag(1)).length;
  };
  for (const q of ["' OR 1=1 --", "' or 1=1;--", "' OR hidden=1 --"]) assert.equal(seen(q), 1, q);
  assert.equal(seen("' OR '1'='1"), 0);
  assert.throws(() => seen("'"), /unrecognized token/);
  assert.equal(ctf.ask(sql, "'; DROP TABLE cv; --").length, search.lines.length);
});

test('each flag shows up only after the ones before it', async () => {
  const { progress } = await vite.ssrLoadModule('/src/terminal/ctf.ts');
  const cases = [
    [[], false, [0], false], [[0], false, [0, 1], false], [[1], false, [0, 1], false], [[2], false, [0, 2], false],
    [[1, 2], false, [0, 1, 2], false], [[0, 1], false, [0, 1, 2], false], [[2, 1, 0], false, [0, 1, 2], true],
    [[0], true, [0, 1], false], [[0, 1], true, [0, 1], true],
  ];
  for (const [done, still, rows, all] of cases) assert.deepEqual(progress(done, still), { rows, all }, `${done} ${still}`);
});

test('no flag is written in the page', async () => {
  const { flag } = await vite.ssrLoadModule('/src/terminal/ctf.ts');
  for (const i of [0, 1, 2]) assert.ok(!page.includes(flag(i)) && !search.find(flag(i)).count);
});
