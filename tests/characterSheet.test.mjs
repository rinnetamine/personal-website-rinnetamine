import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import ts from 'typescript';
const source = await readFile(new URL('../src/data/characterSheet.ts', import.meta.url), 'utf8');
const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext } });
const { experienceLevel, modifier, signed, races, classes, abilities } = await import(`data:text/javascript;base64,${Buffer.from(outputText).toString('base64')}`);

test('experience excludes future roles and education', () => {
  assert.deepEqual(experienceLevel(new Date('2023-01-01')), { level: 1, months: 0 });
  assert.deepEqual(experienceLevel(new Date('2024-05-09')), { level: 1, months: 1 });
});
test('overlapping LMT and Swedbank employment counts once', () => {
  // 31 OFFSEQ days + 155 AVBALTIC days + 129 unique days July 1–November 6.
  assert.deepEqual(experienceLevel(new Date('2026-11-06')), { level: 1, months: 10 });
});
test('level progresses by completed experience, then caps at 20', () => {
  assert.equal(experienceLevel(new Date('2026-12-25')).level, 1);
  assert.equal(experienceLevel(new Date('2026-12-27')).level, 2);
  assert.equal(experienceLevel(new Date('2100-01-01')).level, 20);
});
test('ability modifiers round down and every combination stays in bounds', () => {
  assert.equal(modifier(9), -1); assert.equal(modifier(13), 1); assert.equal(signed(0), '+0');
  for (const race of races) for (const cls of classes) for (const [key, ability] of Object.entries(abilities)) {
    const score = ability.base + (race.bonuses[key] ?? 0) + (cls.bonuses[key] ?? 0);
    assert.ok(score >= 1 && score <= 20);
  }
});
