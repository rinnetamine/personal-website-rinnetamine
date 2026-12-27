import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createServer } from 'vite';

let vite, text, career, PROJECTS, FROM_CV, game;
before(async () => {
  vite = await createServer({ server: { middlewareMode: true, hmr: false, ws: false }, appType: 'custom', logLevel: 'error' });
  const { default: Cv } = await vite.ssrLoadModule('/src/desk/Cv.tsx');
  ({ career } = await vite.ssrLoadModule('/src/data/characterSheet.ts'));
  ({ PROJECTS } = await vite.ssrLoadModule('/src/data/projects.ts'));
  ({ FROM_CV } = await vite.ssrLoadModule('/src/desk/fromCv.ts'));
  game = await vite.ssrLoadModule('/src/desk/drive.ts');
  text = renderToStaticMarkup(createElement(Cv)).replace(/<[^>]+>/g, '\n').replaceAll('&amp;', '&').replaceAll('&#x27;', "'");
});
after(() => vite.close());
const has = (value) => assert.ok(text.includes(value), `missing on the printed CV: ${value}`);

test('every quest is on the printed CV', () => {
  for (const q of career.quests) {
    const cv = FROM_CV[q.title];
    has(q.organization.split(' · ')[0]);
    has(cv?.period ?? q.period);
    (cv?.points ?? [q.detail]).forEach(has);
  }
});
test('every CV override belongs to a real quest', () => {
  for (const title of Object.keys(FROM_CV)) assert.ok(career.quests.some((q) => q.title === title), title);
});
test('every skill, language and project is on the printed CV', () => {
  for (const s of career.skills) { has(s.name); has(s.detail); }
  for (const l of career.languages) has(l.name);
  for (const p of PROJECTS) { has(p.title); has(p.tech.join(', ')); has(p.github.replace('https://', '')); }
  has(career.email); has('linkedin.com/in/artjoms-dvils'); has('github.com/rinnetamine'); has(career.recommendation.author);
});
test('no phone number is published', () => assert.doesNotMatch(text, /\+371/));

function score(driver) {
  let trip = game.newTrip();
  let dial = 0;
  while (!trip.done) { dial = driver(trip, dial); trip = game.drive(trip, dial, 1 / 60); }
  return trip.score;
}
test('a gentle drive scores high and a jerky one scores low', () => {
  const gentle = score((trip, dial) => {
    const goal = Math.min(game.limitAt(trip.t), game.signAt(trip.t)?.limit ?? 90);
    return dial + Math.max(-0.25, Math.min(0.22, goal - dial));
  });
  const jerky = score((trip) => (Math.floor(trip.t) % 2 ? 90 : 0));
  assert.ok(gentle >= 90, `gentle ${gentle}`);
  assert.ok(jerky <= 20, `jerky ${jerky}`);
});
