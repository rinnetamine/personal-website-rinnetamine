import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import ts from 'typescript';

const load = async (name) => {
  const source = await readFile(new URL(`../src/desk/${name}.ts`, import.meta.url), 'utf8');
  const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } });
  return outputText.replace(/from '\.\/(\w+)'/g, (_, dep) => `from '${urls[dep]}'`);
};
const urls = {};
for (const name of ['pattern', 'store'])
  urls[name] = `data:text/javascript;base64,${Buffer.from(await load(name)).toString('base64')}`;
const p = await import(urls.pattern);
const { get, set, rollPattern, undoRoll, toggle, setTempo, chainKey, nextBar, lockStep, toneAt, pastePattern, clearPattern } = await import(urls.store);

test('a step toggles on with its note, off again, and leaves the source pattern alone', () => {
  const empty = p.emptyPattern();
  const on = p.toggleStep(empty, 2, 7, 11);
  assert.equal(on[2][7], 11);
  assert.equal(p.countHits(on), 1);
  assert.equal(p.countHits(empty), 0);
  assert.equal(p.countHits(p.toggleStep(on, 2, 7, 4)), 0);
});

test('editing changes only the current pattern', () => {
  set({ pattern: 5 });
  const before = get().patterns;
  toggle(9, 4);
  assert.notEqual(get().patterns[5][9][4], null);
  assert.equal(get().patterns[4], before[4]);
});

test('tempo stays between 60 and 240', () => {
  for (const [input, want] of [[10, 60], [60, 60], [140.4, 140], [240, 240], [999, 240]]) {
    setTempo(input);
    assert.equal(get().bpm, want);
  }
  assert.deepEqual(p.TEMPO_PRESETS, [80, 120, 140]);
});

test('starter pattern is loaded and complete', () => {
  const [first] = p.starterPatterns();
  assert.ok(p.countHits(first) > 30);
  for (const row of p.starterPatterns().flat()) assert.equal(row.length, 16);
});

test('every key stays in A minor pentatonic', () => {
  for (let key = 0; key < 16; key++)
    assert.ok([0, 3, 5, 7, 10].includes(((p.keyToSemitones(key) % 12) + 12) % 12));
  assert.equal(p.keyToSemitones(p.ROOT_KEY), 0);
});

test('d20: 1 leaves almost nothing, 20 fills it, each number is fuller than the last', () => {
  const [source] = p.starterPatterns();
  const used = source.filter((row) => row.some((c) => c !== null)).length;
  const hits = Array.from({ length: 20 }, (_, i) => p.countHits(p.reshuffle(source, i + 1)));
  assert.equal(hits[0], 1);
  assert.ok(hits[19] >= used * 16 * 0.85);
  for (let i = 1; i < 20; i++) assert.ok(hits[i] > hits[i - 1]);
  assert.ok(p.countHits(p.reshuffle(p.emptyPattern(), 20)) > 60);
});

test('one undo restores the pattern from before the roll, even from another pattern', () => {
  set({ pattern: 0 });
  const before = get().patterns[0];
  rollPattern(17);
  assert.notDeepEqual(get().patterns[0], before);
  set({ pattern: 3 });
  undoRoll();
  assert.deepEqual(get().patterns[0], before);
  assert.equal(get().undo, null);
});

test('patterns chain in order, and a chain made while playing waits for the next bar', () => {
  set({ playing: false, used: false });
  for (const i of [0, 0, 2]) chainKey(i);
  assert.deepEqual(get().chain, [0, 0, 2]);
  const heard = Array.from({ length: 4 }, () => { nextBar(); return get().pattern; });
  assert.deepEqual(heard, [0, 2, 0, 0]);
  set({ playing: true, used: false });
  chainKey(7);
  assert.equal(get().pattern, 0);
  nextBar();
  assert.equal(get().pattern, 7);
  set({ playing: false });
});

test('a lock changes one step, and travels with a pasted pattern along with its effects', () => {
  set({ pattern: 1, locks: {}, stepFx: { '1.3': 6, '11.5': 2 } });
  lockStep(1, 4, 3, { filter: -0.5 });
  assert.equal(toneAt(4, 3).filter, -0.5);
  assert.equal(toneAt(4, 2).filter, 0);
  pastePattern(10);
  assert.equal(toneAt(4, 3, 10).filter, -0.5);
  assert.equal(get().stepFx['10.3'], 6);
  clearPattern();
  assert.equal(toneAt(4, 3).filter, 0);
  assert.deepEqual(get().stepFx, { '10.3': 6, '11.5': 2 });
});
