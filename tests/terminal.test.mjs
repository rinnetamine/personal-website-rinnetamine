import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'vite';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

let vite, cv, search, html, page;
const decode = (s) => s.replace(/&#x27;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, '&');

before(async () => {
  vite = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' });
  cv = await vite.ssrLoadModule('/src/terminal/cv.ts');
  search = await vite.ssrLoadModule('/src/terminal/search.ts');
  const { default: Terminal } = await vite.ssrLoadModule('/src/terminal/Terminal.tsx');
  html = renderToStaticMarkup(createElement(Terminal));
  page = decode(html.replace(/<[^>]+>/g, ''));
});
after(() => vite.close());

/** Every string in the CV data, except ids and the references of the desk site. */
function strings(value, key = '') {
  if (key === 'id' || key === 'used') return [];
  if (typeof value === 'string') return [value];
  return Object.entries(value).flatMap(([k, v]) => strings(v, k));
}

test('every entry in cv.ts is on the page and can be found with grep', () => {
  const all = strings({ ...cv });
  assert.ok(all.length > 100);
  assert.deepEqual(all.filter((s) => !page.includes(s)), []);
  assert.deepEqual(all.filter((s) => !search.grep(s).size), []);
});

test('there is no phone number on the page', () => {
  assert.doesNotMatch(page, /\+\s?\d{3}|\d{8}/);
});

test('every soft skill proof has a source', () => {
  assert.equal(cv.softSkills.length, 5);
  for (const s of cv.softSkills) assert.equal(search.proofSources[s.id].length, s.proof.length);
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
  assert.equal(search.usedElsewhere('Git'), false);
});

test('only skills used outside the skills list are links', () => {
  const links = [...html.matchAll(/class="link"[^>]*>([^<]+)</g)].map((m) => m[1]);
  assert.deepEqual(links, ['Microsoft 365', 'Entra ID', 'Active Directory', 'Intune', 'Azure', 'Docker', 'Proxmox', 'Tailscale', 'Laravel', 'MariaDB', 'C#']);
});
