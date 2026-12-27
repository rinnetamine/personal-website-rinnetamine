import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'vite';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

let vite, cv, printed;
const decode = (s) => s.replace(/&#x27;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, '&');

before(async () => {
  vite = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' });
  cv = await vite.ssrLoadModule('/src/desk/cv.ts');
  const { default: PrintedCv } = await vite.ssrLoadModule('/src/desk/PrintedCv.tsx');
  printed = decode(renderToStaticMarkup(createElement(PrintedCv)).replace(/<[^>]+>/g, ''));
});
after(() => vite.close());

/** Every string in the CV data, except ids and the card back references. */
function strings(value, key = '') {
  if (key === 'id' || key === 'used') return [];
  if (typeof value === 'string') return [value];
  return Object.entries(value).flatMap(([k, v]) => strings(v, k));
}

test('every entry in cv.ts is on the printed CV', () => {
  const all = strings({ ...cv });
  assert.ok(all.length > 100);
  assert.deepEqual(all.filter((s) => !printed.includes(s)), []);
});

test('all five soft skills and their proof are on the printed CV', () => {
  assert.equal(cv.softSkills.length, 5);
  for (const s of cv.softSkills) for (const text of [s.name, ...s.proof]) assert.ok(printed.includes(text), text);
});

test('every hard skill card points at real bullets', () => {
  const entries = Object.fromEntries([...cv.jobs, ...cv.projects].map((e) => [e.id, e]));
  for (const s of cv.hardSkills) for (const [id, i] of s.used) assert.ok(entries[id].points[i], `${s.id} ${id} ${i}`);
});

test('there is no phone number in the CV', () => {
  assert.doesNotMatch(printed, /\+\s?\d{3}|\d{8}/);
});
