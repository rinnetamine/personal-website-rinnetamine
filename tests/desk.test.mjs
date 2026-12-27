import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import ts from 'typescript';
const load = async (name) => {
  const source = await readFile(new URL(`../src/desk/${name}.ts`, import.meta.url), 'utf8');
  const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } });
  return import(`data:text/javascript;base64,${Buffer.from(outputText).toString('base64')}`);
};
const { clampBpm, stepSeconds, emptyPattern, toggleStep, editBank, rollBank, undoRoll, reshuffle, stepAt, newBank } = await load('pattern');
const { FACES, dot, resting, topFace } = await load('die');

const filled = (pattern) => pattern.filter((step) => step.length).length;

test('writing a step twice clears it and leaves the other steps alone', () => {
  const once = toggleStep(emptyPattern(), 4, { slot: 8, key: 0 });
  assert.deepEqual(once[4], [{ slot: 8, key: 0 }]);
  assert.equal(filled(once), 1);
  assert.deepEqual(toggleStep(once, 4, { slot: 8, key: 0 }), emptyPattern());
});
test('drum slots stack keys on a step, melodic slots replace the note', () => {
  const add = (slot) => toggleStep(toggleStep(emptyPattern(), 0, { slot, key: 0 }), 0, { slot, key: 3 })[0];
  assert.equal(add(8).length, 2);
  assert.deepEqual(add(0), [{ slot: 0, key: 3 }]);
});
test('tempo stays between 60 and 240', () => {
  assert.equal(clampBpm(12), 60);
  assert.equal(clampBpm(900), 240);
  assert.equal(clampBpm(139.6), 140);
  assert.equal(stepSeconds(120), 0.125);
});
test('a 1 leaves one step, a 20 fills all sixteen, and more is never less', () => {
  const beat = newBank().patterns[0];
  let last = 0;
  for (let roll = 1; roll <= 20; roll++) {
    const next = reshuffle(beat, roll);
    assert.ok(filled(next) >= last);
    last = filled(next);
    for (const note of next.flat()) assert.ok(beat.flat().some((n) => n.slot === note.slot && n.key === note.key));
  }
  assert.equal(filled(reshuffle(beat, 1)), 1);
  assert.equal(last, 16);
  assert.equal(filled(reshuffle(emptyPattern(), 20)), 16);
});
test('each undo takes back one roll, on the pattern that was rolled', () => {
  const start = newBank();
  const twice = rollBank(rollBank(start, 1), 20);
  const back = undoRoll(undoRoll({ ...twice, current: 5 }));
  assert.deepEqual(back, start);
  assert.equal(undoRoll(start), start);
  assert.equal(editBank(start, emptyPattern()).patterns[1], start.patterns[1]);
});
test('effects move the playhead', () => {
  const run = (effect, from = 0) => Array.from({ length: 6 }, (_, i) => stepAt(from + i, effect, from));
  assert.deepEqual(run(null, 14), [14, 15, 0, 1, 2, 3]);
  assert.deepEqual(run('loop', 15), [15, 0, 15, 0, 15, 0]);
  assert.deepEqual(run('retrigger', 9), [0, 1, 2, 3, 0, 1]);
  assert.deepEqual(run('reverse'), [15, 14, 13, 12, 11, 10]);
});
test('the d20 has every number once, opposite faces add up to 21, and any number can land on top', () => {
  assert.deepEqual(FACES.map((f) => f.value).sort((a, b) => a - b), Array.from({ length: 20 }, (_, i) => i + 1));
  for (const face of FACES) {
    assert.equal(face.value + FACES.find((f) => dot(f.normal, face.normal) < -0.99).value, 21);
    assert.equal(topFace(resting(face.value)).value, face.value);
  }
});
