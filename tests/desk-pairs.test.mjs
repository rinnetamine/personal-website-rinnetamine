import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import ts from 'typescript';

// just enough of a page: canvases that are half dark and half bright
const context = new Proxy({}, { get: (own, key) => own[key] ?? (key === 'getImageData' ? (_x, _y, w, h) => ({ data: Uint8ClampedArray.from({ length: w * h * 4 }, (_, i) => ((i >> 2) % w < w / 2 ? 20 : 230)) }) : () => ({ addColorStop() {} })) });
globalThis.document = { createElement: () => ({ width: 960, height: 540, getContext: () => context }) };
globalThis.requestAnimationFrame = (fn) => setTimeout(() => fn(performance.now()), 5);
globalThis.cancelAnimationFrame = clearTimeout;
const wait = (ms) => new Promise((done) => setTimeout(done, ms));

const urls = {};
const asUrl = (code) => `data:text/javascript;base64,${Buffer.from(code).toString('base64')}`;
async function load(path) {
  const { outputText } = ts.transpileModule(await readFile(new URL(`../src/desk/${path}.ts`, import.meta.url), 'utf8'), { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } });
  const name = path.split('/').pop();
  urls[name] = asUrl(outputText.replace(/from '\.[./]*(?:devices\/)?(\w+)'/g, (_, dep) => `from '${urls[dep]}'`));
  return import(urls[name]);
}
await load('pattern');
const { get, set, setCyber } = await load('store');
const { on, emit, eyes, flash } = await load('bus');
// Sound needs a browser. Here it only counts.
urls.audio = asUrl(`import { set } from '${urls.store}'; export const heard = []; export const deviceSound = (make) => heard.push(make.name); export const playTape = () => {}, record = () => {}, stopTape = () => {}, play = () => set({ playing: true }), stop = () => set({ playing: false });`);
const { gap, move, drop, nudge, NEAR, APART } = await load('place');
const { photos, reels } = await load('film');
const { photoSound } = await load('sounds');
await load('devices/control');
const camcorder = await load('devices/camcorder');
const cybershot = await load('devices/cybershot');
const { PAIRS, watchPairs, columns } = await load('pairs');

let shots = 0;
eyes.shoot = async () => { shots++; return document.createElement('canvas'); };
watchPairs();

const FAR = { po33: [1160, 200], camcorder: [1730, 320], flipper: [900, 400], switch: [360, 1000], cybershot: [1340, 1080], psp: [950, 900], '3ds': [300, 520] };
const truthy = (o) => Object.fromEntries(Object.entries(o).filter(([, v]) => v));
const cool = ({ at, pairs, dragging, open, yaw, camcorder: { clips: _, stills: __, at: ___, ...cam }, cybershot: { photos: ____, at: _____, ...cyber }, ...rest }) => ({ ...rest, open: truthy(open), yaw: truthy(yaw), camcorder: cam, cybershot: cyber, readout: null, beat: null });
const beside = { 'music video': ['camcorder', 1160 + 90 + 39 * 3 + 45, 260], 'photo sound': ['cybershot', 1160 - 90 - 45 * 3 - 45, 200], 'film each other': ['camcorder', 1340 + 135 + 39 * 3 + 45, 900] };
const bring = (name) => { const [id, x, y] = beside[name]; move(id, x, y); drop(id); };
const part = (name) => { const [id] = beside[name]; move(id, ...FAR[id]); drop(id); };
/** Runs one pair from start to end, and checks that everything is as it was. */
async function through(name, check) {
  set({ at: FAR, dragging: null });
  const before = cool(get());
  bring(name);
  assert.deepEqual(get().pairs, [name]);
  await check();
  part(name);
  await wait(20);
  assert.deepEqual(get().pairs, []);
  assert.deepEqual(cool(get()), before);
}

test('every two of the finished devices have exactly one pair, with an effect described', () => {
  const done = ['po33', 'camcorder', 'cybershot'];
  for (const a of done) for (const b of done) if (a < b) assert.equal(PAIRS.filter(({ of }) => of.includes(a) && of.includes(b)).length, 1, `${a} + ${b}`);
  assert.equal(PAIRS.length, 3);
  for (const { does } of PAIRS) assert.ok(does.length > 20);
});

test('PO-33 + camcorder: the music starts, and each hit cuts the picture', () => through('music video', async () => {
  assert.ok(get().playing && get().lid === 1 && camcorder.powered());
  const { n } = get().camcorder.cut;
  emit('beat', { step: 0, hits: [2] });
  emit('beat', { step: 1, hits: [] });
  assert.equal(get().camcorder.cut.n, n + 1);
}));

test('PO-33 + camcorder: with clips on the card, each sound has its own clip', async () => {
  camcorder.swing(true);
  for (let i = 0; i < 2; i++) { camcorder.startRecording(); camcorder.seen(document.createElement('canvas')); camcorder.stopRecording(); }
  camcorder.swing(false);
  await through('music video', async () => {
    emit('beat', { step: 0, hits: [0] });
    assert.equal(get().camcorder.cut.clip, 0);
    emit('beat', { step: 4, hits: [1] });
    assert.equal(get().camcorder.cut.clip, 1);
  });
});

test('music that was already playing goes on when the pair ends', () => {
  set({ at: FAR, playing: true });
  bring('music video'); part('music video');
  assert.equal(get().playing, true);
  set({ playing: false });
});

test('PO-33 + Cyber-shot: a photo is read into a sound slot, and so is every new one', () => through('photo sound', async () => {
  const sounds = [], deaf = on('sound', (s) => sounds.push(s));
  await wait(60);
  emit('photo', { from: 'cybershot', id: get().cybershot.photos.at(-1) });
  await wait(60);
  deaf();
  assert.ok(sounds.length >= 1 && sounds[0].samples.length > 1000);
  assert.ok(get().cybershot.scan > 0);
}));

test('camcorder + Cyber-shot: they film each other, and a flash cuts the clip and leaves the photo in it', () => through('film each other', async () => {
  assert.ok(get().camcorder.recording);
  assert.notEqual(get().yaw.cybershot, undefined);
  const before = shots;
  await wait(1100);
  assert.equal(shots, before + 1);
  camcorder.seen(document.createElement('canvas'));
  part('film each other');
  const clip = get().camcorder.clips.at(-1);
  assert.equal(clip.cuts.length, 1);
  assert.ok(reels.get(clip.id).frames.length > 0);
}));

test('all three run at once, and one ending leaves the others alone', () => {
  set({ at: { ...FAR, po33: [1160, 600], cybershot: [1160, 900], camcorder: [1420, 720] }, dragging: null });
  drop('flipper');
  assert.equal(get().pairs.length, 3, get().pairs.join());
  const [x, y] = get().at.cybershot;
  set({ dragging: 'cybershot' }); move('cybershot', 300, 300);
  assert.deepEqual(get().pairs, ['music video']);
  assert.ok(get().playing && get().lid === 1);
  move('cybershot', x, y); drop('cybershot');
  set({ at: FAR });
  assert.deepEqual(get().pairs, []);
  assert.ok(!get().playing && get().lid === 0 && !get().open.cybershot);
});

test('side by side starts nearer than it ends, and nothing starts while a device is still held', () => {
  assert.ok(NEAR < APART);
  set({ at: FAR, dragging: 'camcorder' });
  move('camcorder', 1420, 260);
  assert.ok(gap('po33', 'camcorder') <= NEAR);
  assert.deepEqual(get().pairs, []);
  set({ at: FAR, dragging: null });
});

test('devices never lie in each other after being put down', () => {
  const ids = Object.keys(FAR);
  for (let i = 0; i < 60; i++) {
    const id = ids[i % 7];
    move(id, (i * 397) % 1920, (i * 263) % 1200); drop(id);
    for (const a of ids) for (const b of ids) if (a !== b && gap(a, b) === 0) assert.fail(`${a} in ${b} after ${id} (${i})`);
  }
  set({ at: FAR });
});

test('arrow keys carry a device past the ones in its way', () => {
  set({ at: FAR });
  for (let i = 0; i < 60; i++) nudge('cybershot', -15, 0);
  assert.ok(get().at.cybershot[0] < 700, String(get().at.cybershot));
  set({ at: FAR });
});

test('the flash never fires more than three times in a second, whoever asks', () => {
  let fired = 0;
  for (let ms = 0; ms < 5000; ms += 10) if (flash('cybershot', 1e6 + ms)) fired++;
  assert.ok(fired <= 15 && fired > 10, String(fired));
});

test('brighter columns of a photo sound higher', () => {
  const light = columns(document.createElement('canvas'));
  assert.ok(light[0] < 0.2 && light.at(-1) > 0.8);
  const samples = photoSound(light), half = samples.length / 2;
  const crossings = (from, to) => { let n = 0; for (let i = from + 1; i < to; i++) if (samples[i - 1] < 0 !== samples[i] < 0) n++; return n; };
  assert.ok(crossings(half | 0, samples.length) > crossings(0, half | 0) * 1.3);
  assert.ok(samples.every((v) => Math.abs(v) <= 1));
});

test('with the lamp off, an idle camera sleeps, and one in use does not', () => {
  set({ at: FAR, lamp: false });
  camcorder.swing(true);
  assert.equal(camcorder.looking(), false);
  set({ held: 'camcorder' });
  assert.equal(camcorder.looking(), true);
  camcorder.swing(false);
  set({ held: null, lamp: true });
});

test('a full album lets go of its oldest photo', async () => {
  cybershot.slide(true); setCyber({ flash: 'off' });
  for (let i = 0; i < 14; i++) await cybershot.shoot();
  assert.equal(get().cybershot.photos.length, 12);
  assert.ok(get().cybershot.photos.every((id) => photos.has(id)));
});
