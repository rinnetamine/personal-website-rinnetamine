import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import ts from 'typescript';

// just enough of a page: canvases that are half dark and half bright
const context = new Proxy({}, { get: (own, key) => own[key] ?? (key === 'getImageData' ? (_x, _y, w, h) => ({ data: Uint8ClampedArray.from({ length: w * h * 4 }, (_, i) => ((i >> 2) % w < w / 2 ? 20 : 230)) }) : key === 'createImageData' ? (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }) : () => ({ addColorStop() {} })) });
globalThis.document = { createElement: () => ({ width: 960, height: 540, getContext: () => context }) };
globalThis.requestAnimationFrame = (fn) => setTimeout(() => fn(performance.now()), 5);
globalThis.cancelAnimationFrame = clearTimeout;
globalThis.addEventListener = globalThis.removeEventListener = () => {};
const wait = (ms) => new Promise((done) => setTimeout(done, ms));

const urls = {};
const asUrl = (code) => `data:text/javascript;base64,${Buffer.from(code).toString('base64')}`;
async function load(path) {
  const { outputText } = ts.transpileModule(await readFile(new URL(`../src/desk/${path}.ts`, import.meta.url), 'utf8'), { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } });
  const name = path.split('/').pop();
  urls[name] = asUrl(outputText.replace(/(from |import\()'\.[./]*(?:devices\/)?(\w+)'/g, (_, how, dep) => `${how}'${urls[dep] ?? dep}'`));
  return import(urls[name]);
}
await load('pattern');
const { get, set, setCyber, setFlipper, setPsp, setDs, setLite } = await load('store');
const { on, emit, eyes, flash } = await load('bus');
// Sound needs a browser. Here it only counts.
urls.audio = asUrl(`import { set } from '${urls.store}'; export const heard = []; export const deviceSound = (make) => heard.push(make.name); export const playTape = () => {}, record = () => {}, stopTape = () => {}, playSong = async () => {}, stopSong = () => 0, songLevel = () => {}, songSeconds = () => 0, spectrum = () => new Uint8Array(128), hum = () => {}, lampClick = () => {}, play = () => set({ playing: true }), stop = () => set({ playing: false });`);
const { gap, move, drop, nudge, keepFree, covers, MM, NEAR, APART } = await load('place');
const { photos, reels, keep } = await load('film');
const { photoSound } = await load('sounds');
await load('devices/control');
const cards = await load('cards');
const camcorder = await load('devices/camcorder');
const cybershot = await load('devices/cybershot');
const flipper = await load('devices/flipper');
await load('songs');
// The game knows the PSP and the PSP fetches the game, so here the game gets a PSP without it.
urls.race = asUrl(`import { get, setPsp } from '${urls.store}'; export const reset = () => {}, tick = () => {}, field = () => [], boost = () => {}, draw = () => {}; export const heard = (name) => setPsp({ unlocked: [...new Set([...get().psp.unlocked, name])] });`);
// The games of the Switch and the devices know each other too, so whoever fetches a game gets a stand-in that asks the real one.
const late = (name) => `new Proxy({}, { get: (_, key) => globalThis.apps.${name}[key] })`;
urls.liteapps = asUrl(`export const kite = ${late('kite')}, steps = ${late('steps')}, gapball = ${late('gapball')}, draw = () => {}, blow = () => 0, report = () => {};`);
urls.gapball = asUrl('export const press = () => {}, draw = () => {};');
const switchLite = await load('devices/switch');
const psp = await load('devices/psp');
// The apps of the 3DS fetch the 3DS and it fetches them, so here it gets a camera without them.
urls.ds3apps = asUrl(`import { keep } from '${urls.film}'; export const stereoShot = async () => keep(document.createElement('canvas')), tune = () => {}, forget = () => {}, top = () => {}, low = () => {};`);
const ds3 = await load('devices/ds3');
const { PAIRS, watchPairs, columns } = await load('pairs');
const apps = (globalThis.apps = { kite: await load('devices/kite'), steps: await load('devices/steps'), gapball: await load('devices/gapball') });
const { kite, steps, gapball } = apps;
const { keysOf, join } = await load('devices/ds3apps');
const race = await load('devices/race');

let shots = 0;
eyes.shoot = async () => { shots++; return document.createElement('canvas'); };
watchPairs();

// The Switch is out of the way, below the desk, until its own pairs need it.
const FAR = { po33: [1160, 200], camcorder: [1730, 320], flipper: [730, 600], switch: [360, 4000], cybershot: [1480, 1080], psp: [950, 900], '3ds': [240, 520] };
const truthy = (o) => Object.fromEntries(Object.entries(o).filter(([, v]) => v));
const cool = ({ at, pairs, dragging, open, yaw, cards: { video, duo }, camcorder: { clips: _, stills: __, at: ___, ...cam }, cybershot: { photos: ____, at: _____, ...cyber }, flipper: { saved, mood, since, meals, xp, souvenir, calls, ...flip }, psp: { written, unlocked, track, weather, car, paint, ...portable }, ds: { info, cell, spot, ...handheld }, lite: { shots: _5, at: _6, cuts, hero, feathers, hearts, end, pocket, won, rally, good, miss, stray, streak, ...games }, ...rest }) => ({ ...rest, cards: [video.in, duo.in], lite: games, ds: handheld, flipper: flip, psp: portable, open: truthy(open), yaw: truthy(yaw), camcorder: cam, cybershot: cyber, readout: null, beat: null });
const beside = { 'music video': ['camcorder', 1160 + 90 + 39 * 3 + 45, 260], 'photo sound': ['cybershot', 1160 - 90 - 45 * 3 - 45, 200], 'film each other': ['camcorder', 1480 + 135 + 39 * 3 + 45, 900], 'buzzer beat': ['flipper', 1070 - 150 - 45, 200], 'song to disc': ['psp', 960, 600 + 186 + 108 + 45], 'tune garage': ['flipper', 950, 792 - 45 - 60],
  'piano roll': ['po33', 240 + 201 + 90 + 45, 520], 'dolphin visit': ['flipper', 240 + 201 + 150 + 45, 520], 'live map': ['psp', 240 + 201 + 255 + 45, 520], 'fisheye depth': ['camcorder', 960 + 201 + 117 + 45, 600], '3d photo': ['cybershot', 240 + 201 + 135 + 45, 520],
  'rhythm game': ['po33', 513, 600], 'item tap': ['flipper', 453, 600], 'hero falls over': ['3ds', 402, 600], 'gap ball': ['psp', 348, 600], 'film level': ['camcorder', 486, 600], 'photo hero': ['cybershot', 468, 600],
  'hidden light': ['camcorder', 1286, 600], 'pixel photo': ['cybershot', 1290, 600], 'slow motion': ['camcorder', 1377, 600], 'photo paint': ['cybershot', 1395, 600] };
/** One device in the middle, and everything else below the desk. */
const round = (middle) => Object.fromEntries(Object.keys(FAR).map((id, i) => [id, id === middle ? [960, 600] : [i * 1000, 5000]]));
const ROUND = round('switch');
const middle = (name) => ({ 'hidden light': 'flipper', 'pixel photo': 'flipper', 'slow motion': 'psp', 'photo paint': 'psp', 'song to disc': 'po33', 'fisheye depth': '3ds' })[name] ?? (beside[name][2] === 600 && 'switch');
/** Puts devices down one by one, as a visitor does. */
const lay = (places) => { for (const [id, [x, y]] of Object.entries(places)) { move(id, x, y); drop(id); } };
const bring = (name) => { const [id, x, y] = beside[name]; move(id, x, y); drop(id); };
const part = (name) => { const [id] = beside[name]; move(id, ...(middle(name) ? [1700, 1000] : FAR[id])); drop(id); };
/** Runs one pair from start to end, and checks that everything is as it was. */
async function through(name, check) {
  set({ moved: null, at: middle(name) ? round(middle(name)) : beside[name][2] === 520 && name !== 'dolphin visit' ? { ...FAR, flipper: [1400, 700], switch: [360, 4000], po33: [1300, 200] } : FAR, dragging: null });
  const before = cool(get());
  bring(name);
  assert.deepEqual(get().pairs, [name]);
  await check();
  part(name);
  await wait(20);
  assert.deepEqual(get().pairs, []);
  assert.deepEqual(cool(get()), before);
  set({ at: FAR, moved: null });
}

test('every two of the finished devices have exactly one pair, with an effect described', () => {
  const done = ['3ds', 'camcorder', 'cybershot', 'flipper', 'po33', 'psp', 'switch'];
  for (const a of done) for (const b of done) if (a < b) assert.equal(PAIRS.filter(({ of }) => of.includes(a) && of.includes(b)).length, 1, `${a} + ${b}`);
  assert.equal(PAIRS.length, 21);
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

const bar = () => { for (let step = 0; step < 16; step++) emit('beat', { step, hits: [] }); };

test('PO-33 + Flipper: a bar is caught, saved and sung back, and another pattern is caught anew', () => through('buzzer beat', async () => {
  const { melody } = await import(urls.pattern), n = get().flipper.saved.length;
  assert.ok(get().playing && get().flipper.page === 'beat' && !get().flipper.playing);
  bar();
  assert.equal(get().flipper.saved.length, n);
  bar();
  assert.equal(get().flipper.saved.length, n + 1);
  assert.deepEqual(get().flipper.saved.at(-1).notes, melody(get().patterns[0]));
  assert.equal(get().flipper.playing.step, 15);
  bar();
  assert.equal(get().flipper.saved.length, n + 1);
  const was = get().pattern;
  set({ pattern: 1 }); bar(); bar(); bar();
  assert.deepEqual(get().flipper.saved.at(-1).notes, melody(get().patterns[1]));
  set({ pattern: was });
}));

test('PO-33 + PSP: the chain is written to the disc, which turns with the beat', () => through('song to disc', async () => {
  assert.ok(get().playing && get().psp.app === 'music' && get().psp.writing === 0);
  const { chain } = get();
  set({ chain: [0, 2] });
  bar();
  assert.ok(get().psp.writing > 0.4 && get().psp.writing < 0.5, String(get().psp.writing));
  assert.equal(psp.turning(get()), get().bpm / 60);
  bar(); bar();
  assert.equal(get().psp.writing, null);
  assert.deepEqual(get().psp.written.bars, [get().patterns[0], get().patterns[2]]);
  set({ chain });
}));

test('Flipper + PSP: the PSP hears a tune, and it opens a part of the game', () => through('tune garage', async () => {
  assert.ok(get().psp.app === 'race' && get().flipper.page === 'tunes');
  emit('tune', { from: 'flipper', name: 'comet', notes: [] });
  await wait(30);
  assert.ok(psp.has('comet') && !psp.has('frost'));
}));

test('PO-33 + 3DS: a line of the pen on the lower screen is a row of notes in the pattern', () => through('piano roll', async () => {
  const { slot, pattern, patterns } = get();
  assert.ok(get().playing && ds3.powered() && get().ds.page === 'roll');
  setDs({ page: 'roll' });
  const { x, y, w, h } = ds3.ROLL, blank = patterns[pattern][slot].findIndex((n) => n === null), at = [x + blank * w + 3, y + 5 * h + 3];
  ds3.pen(...at, 'down'); ds3.pen(0, 0, 'up');
  assert.equal(get().patterns[pattern][slot][blank], 10);
  ds3.pen(...at, 'down'); ds3.pen(0, 0, 'up');
  assert.equal(get().patterns[pattern][slot][blank], null);
  set({ patterns });
}));

test('Flipper + 3DS: the dolphin is away, hears a call, and comes home changed', async () => {
  const was = get().flipper.souvenir;
  await through('dolphin visit', async () => {
    assert.ok(flipper.away() && get().flipper.page === 'home' && get().ds.page === 'pond');
    let called = 0; const deaf = on('call', () => called++);
    flipper.press('up'); deaf();
    assert.equal(called, 1);
  });
  assert.ok(!flipper.away() && get().flipper.souvenir !== was);
});

test('3DS + PSP: what is drawn on the map stands on the track, and lifts or slows the car', () => through('live map', async () => {
  assert.ok(get().ds.page === 'map' && get().psp.app === 'race');
  const { length } = get().ds.hurdles;
  ds3.pen(...ds3.loop(get().psp.track, 0.6), 'down'); ds3.pen(0, 0, 'up');
  assert.equal(get().ds.hurdles.length, length + 1);
  assert.ok(Math.abs(get().ds.hurdles.at(-1).z - 0.6 * 2600) < 30);
  for (const kind of ['ramp', 'crate']) {
    race.reset(); let now = 1000, air = 0, slow = 1; race.tick(get(), now, new Set());
    setDs({ hurdles: [-0.8, -0.4, 0, 0.4, 0.8].map((x) => ({ z: 300, x, kind })) });
    for (let i = 0; i < 160; i++) { race.tick(get(), (now += 50), new Set()); air = Math.max(air, race.standing().air); if (race.standing().z > 300 && race.standing().z < 330) slow = Math.min(slow, race.standing().speed); }
    assert.ok(race.standing().z > 300, `${kind} was reached`);
    assert.ok(kind === 'ramp' ? air > 0.5 : air === 0 && slow < 0.7, `${kind} ${air} ${slow}`);
  }
}));

test('3DS + camcorder: the 3DS shows its picture, and touching it moves the bulge', () => through('fisheye depth', async () => {
  assert.ok(camcorder.looking() && get().ds.page === 'eye');
  ds3.pen(80, 50, 'down'); ds3.pen(0, 0, 'up');
  assert.deepEqual(get().ds.bulge, [0.25, 0.25]);
}));

test('3DS + Cyber-shot: two photos from two spots, taken without help', () => through('3d photo', async () => {
  assert.equal(get().ds.page, 'stereo');
  const from = get().ds.aside;
  await wait(2900);
  assert.equal(get().ds.pair.length, 2);
  assert.notEqual(get().ds.aside, from);
}));

/** Lets the game run by itself for so many seconds, or until it ends. */
let clock = 1000;
const run = (seconds, until = () => get().lite.end, frame = () => 1000 / 60) => { for (const end = clock + seconds * 1000; clock < end && !until(); ) kite.tick((clock += frame()), 0); return get().lite.end; };

test('PO-33 + Switch: the pattern is the chart, and a missed note rests for one bar', () => through('rhythm game', async () => {
  await wait(20);
  assert.ok(get().playing && get().lite.page === 'beat' && get().lite.run);
  emit('beat', { step: 0, hits: [] });
  assert.ok(steps.chartNow().notes.length > 0);
}));

test('Flipper + Switch: a tap on the right stick drops a saved item into the game', () => through('item tap', async () => {
  await wait(20);
  assert.ok(get().lite.page === 'kite' && get().flipper.page === 'saved' && get().flipper.saved.length);
  const { drops } = kite.standing();
  switchLite.press('right stick');
  await wait(20);
  assert.ok(kite.standing().drops > drops);
}));

test('3DS + Switch: the hero falls onto the 3DS, goes on there, and comes back when they part', async () => {
  setLite({ page: 'home' }); kite.enter(0);
  let at = 0;
  await through('hero falls over', async () => {
    await wait(20);
    assert.ok(get().ds.page === 'hero' && get().lite.page === 'kite');
    run(60, () => get().lite.over);
    assert.ok(get().lite.over && !get().lite.end);
    run(1, () => false);
    at = kite.standing().x;
    part('hero falls over');
    assert.ok(!get().lite.over && get().lite.page === 'kite' && kite.standing().x === at);
    switchLite.go('home');
  });
});

test('3DS + Switch: the level can be finished across both screens', () => through('hero falls over', async () => {
  await wait(20);
  kite.enter(1);
  assert.equal(run(120), 'won');
  kite.enter(0);
}));

test('a pair at the edge of side by side goes on when the camera turns to its partner', () => {
  set({ at: FAR });
  const x = covers('po33')[0] - (NEAR - 1) * MM - 45 * MM;
  move('cybershot', x, 250); drop('cybershot');
  assert.ok(gap('po33', 'cybershot') > APART && get().pairs.includes('photo sound'));
  move('cybershot', x - 15 * MM, 250); drop('cybershot');
  assert.ok(!get().pairs.includes('photo sound'));
  // With its screen open the camcorder is wide on that side, until it turns.
  set({ at: { ...FAR, camcorder: [1500, 600], cybershot: [200, 1000] }, lid: 1 });
  move('flipper', covers('camcorder')[0] - 60 * MM, 600); drop('flipper');
  assert.ok(gap('flipper', 'camcorder') > APART && get().pairs.includes('hidden light'));
  move('flipper', 300, 1000); drop('flipper');
  assert.ok(!get().pairs.includes('hidden light'));
  set({ lid: 0, at: FAR });
});
test('stop all pauses the games, and they go on with the next pair', () => through('gap ball', async () => {
  setPsp({ app: 'race', paused: false }); setDs({ boat: { ...get().ds.boat, run: true } });
  emit('hush', {});
  assert.deepEqual([get().lite.paused, get().psp.paused, get().ds.boat.run], [true, true, false]);
  move('psp', 948, 1000); drop('psp');
  assert.ok(!get().pairs.includes('gap ball'));
  move('psp', 348, 600); drop('psp');
  assert.deepEqual([get().pairs.includes('gap ball'), get().lite.paused, get().psp.paused], [true, false, false]);
}));
test('PSP + Switch: one ball crosses both screens and the gap between them', () => through('gap ball', async () => {
  await wait(20);
  assert.ok(get().lite.page === 'ball' && get().psp.app === 'ball');
  const seen = new Set();
  let now = 1000;
  for (let i = 0; i < 2000; i++) { gapball.tick(get(), (now += 16)); const { u } = gapball.where(); seen.add(u < 1 ? 'switch' : u > gapball.long() - 1 ? 'psp' : 'gap'); }
  assert.deepEqual([...seen].sort(), ['gap', 'psp', 'switch']);
}));

test('camcorder + Switch: a still becomes a level that can be finished', () => through('film level', async () => {
  await wait(1400);
  assert.notEqual(get().lite.film, null);
  assert.ok(kite.standing().level.ground.length > 40);
  assert.equal(run(120), 'won');
}));

test('Cyber-shot + Switch: the first photo becomes a hero, the next one an item', () => through('photo hero', async () => {
  const { cuts } = get().lite, own = switchLite.CAST.length;
  await wait(1500);
  assert.equal(get().lite.cuts.length, cuts.length + 1);
  assert.equal(get().lite.hero, own + cuts.length);
  await cybershot.shoot(); await wait(20);
  assert.equal(get().lite.cuts.length, cuts.length + 1);
}));

test('Flipper + camcorder: the light is only on the camcorder, and a clip spells the message', () => through('hidden light', async () => {
  assert.equal(get().flipper.page, 'ir');
  assert.ok(camcorder.hidden.on);
  camcorder.hidden.at = { x: 0.5, y: 0.5, size: 0.1 };
  const film = document.createElement('canvas'), now = performance.now.bind(performance);
  camcorder.startRecording();
  let late = 0;
  performance.now = () => now() + late;
  try { for (; late < 5900; late += 90) camcorder.seen(film); camcorder.stopRecording(); } finally { performance.now = now; }
  assert.equal(camcorder.hidden.found.size, 1);
}));
test('Flipper + Cyber-shot: a photo becomes dots, and a smile takes the next one', () => through('pixel photo', async () => {
  assert.equal(get().flipper.page, 'photo');
  await cybershot.shoot();
  const { length } = get().cybershot.photos;
  flipper.press('up');
  await wait(20);
  assert.ok(get().cybershot.photos.length > length || length === 12);
}));
test('PSP + camcorder: a clip is ready, and the card carries it over and comes home', () => through('slow motion', async () => {
  await wait(20);
  assert.ok(get().camcorder.clips.length > 0);
  assert.ok(cards.isLoose('video'));
  assert.equal(get().psp.app, 'clips');
  cards.swap('video');
  assert.deepEqual([get().cards.video.in, get().camcorder.card, get().psp.stick, psp.guest()], ['psp', false, false, 'video']);
  psp.press('down'); psp.press('down');
  assert.equal(get().psp.slow, 2);
  emit('hush', {});
  assert.deepEqual([get().cards.video.in, get().camcorder.card, get().psp.stick, psp.guest()], ['home', true, true, null]);
  cards.swap('video');
}));
test('PSP + Cyber-shot: its card brings photos, and lies free wherever it is dropped', () => through('photo paint', async () => {
  assert.equal(get().psp.app, 'race');
  for (let i = 0; i < 300; i++) {
    cards.letGo('duo', Math.random() * 1920, Math.random() * 1200);
    if (get().cards.duo.in !== 'desk') continue;
    const [x, y] = get().cards.duo.at;
    for (const id of Object.keys(FAR)) { const [l, t, r, b] = covers(id); assert.ok(x < l || x > r || y < t || y > b, `under the ${id}`); }
  }
  // by key it gets into the PSP from anywhere, and out again
  cards.letGo('duo', 960, 60);
  for (let i = 0; i < 80 && get().cards.duo.in !== 'psp'; i++) cards.step('duo', 0, 15);
  assert.equal(get().cards.duo.in, 'psp');
  cards.step('duo', -15, 0);
  assert.equal(get().cards.duo.in, 'desk');
  // a device put down on it pushes it aside
  const [x, y] = get().cards.duo.at;
  move('flipper', x, y); drop('flipper');
  const [l, t, r, b] = covers('flipper'), [nx, ny] = get().cards.duo.at;
  assert.ok(nx < l || nx > r || ny < t || ny > b);
  move('flipper', 200, 1000); drop('flipper');
}));

test('a missed note is silent for exactly one bar, and then it comes back', () => {
  const before = get(), { patterns, pattern } = before, row = 0, silent = [];
  // One drum on the first step of the bar, and nobody presses.
  set({ held: 'switch', playing: true, patterns: patterns.map((p, i) => (i === pattern ? p.map((_, slot) => Array.from({ length: 16 }, (__, step) => (slot === row && step === 0 ? 5 : null))) : p)) });
  steps.play(true);
  for (let bar = 0; bar < 5; bar++) for (let step = 0; step < 16; step++) { emit('beat', { step, hits: [] }); if (step === 0) silent.push(get().rests.includes(`${row}.0`)); }
  steps.play(false);
  // Missed, silent, back and missed again, silent, back.
  assert.deepEqual(silent, [false, true, false, true, false]);
  assert.deepEqual(get().rests, []);
  set({ ...before, moved: null });
});

test('all five levels, and 200 random ones, can be finished without a scratch from the ground', () => {
  switchLite.go('home');
  let seed = 7;
  const luck = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  // On a fast computer, and on slow ones whose pictures come unevenly.
  for (const slow of [0, 20, 120]) for (let i = 0; i < kite.LEVELS.length * (slow ? 20 : 1); i++) { kite.enter(i % 5); assert.equal(run(90, undefined, () => 1000 / 60 + luck() * slow), 'won', kite.LEVELS[i % 5].name); }
  const blank = { name: 'luck', boards: [], clouds: [], feathers: [], beetles: [], moths: [], thorns: [], springs: [], sky: 0 };
  for (let n = 0; n < 200; n++) {
    let h = 5;
    const wild = Array.from({ length: 60 }, () => (n % 4 === 0 ? luck() * 24 : n % 4 === 1 ? (luck() < 0.3 ? 0 : luck() * 20) : n % 4 === 2 ? (h = Math.max(0, h + (luck() - 0.5) * 12)) : luck() < 0.6 ? 0 : 24));
    kite.begin({ ...blank, ground: kite.tame(wild) });
    assert.equal(run(60), 'won', kite.standing().level.ground.join());
  }
  kite.enter(0);
});

test('every key of the Switch changes something on every page', async () => {
  const before = get(), photo = keep(document.createElement('canvas'));
  set({ held: 'switch' }); await switchLite.loadApps();
  const start = get().lite, snap = () => { const { x, ...rest } = kite.standing(); return JSON.stringify([get(), [...switchLite.down], rest.level.name, rest.drops, Math.round(x)]); };
  for (const page of ['home', 'kite', 'beat', 'ball', 'heroes', 'album', 'settings', 'keys']) for (const full of [true, false])
    for (const key of ['up', 'down', 'left', 'right', 'a', 'b', 'x', 'y', 'l', 'r', 'zl', 'zr', 'plus', 'minus', 'capture', 'home', 'left stick', 'right stick']) {
      setLite({ ...start, page, on: true, sd: full, game: full || page === 'kite', shots: full ? [photo, photo + 1] : [], run: full, good: 3, hero: full ? 3 : 0, cuts: full ? [photo] : [], pocket: full ? 'shield' : null });
      const steers = (page === 'kite' && ['left', 'right', 'a', 'b', 'y', 'zr'].includes(key)) || (page === 'ball' && ['up', 'down'].includes(key)), control = switchLite.CONTROLS.find(({ id }) => id === key);
      if (page === 'kite') { kite.enter(0); setLite({ drive: false }); run(0.5); setLite({ drive: start.drive }); }   // so that a restart is a change
      const was = snap();
      if (steers) control.held(true);
      switchLite.press(key);
      await wait(2);
      const is = snap();
      if (steers) control.held(false);
      assert.notEqual(is, was, `${key} on ${page} (${full})`);
    }
  steps.play(false);
  set({ ...before, moved: null });
});

test('three devices together with the Switch: each screen shows its newest pair, and goes back to the one before', () => {
  set({ at: ROUND, moved: null });
  lay({ '3ds': [402, 600], po33: [1407, 600] });
  assert.deepEqual([get().pairs.join(), get().ds.page, get().lite.page], ['hero falls over,rhythm game', 'hero', 'beat']);
  lay({ po33: [1700, 1000] });
  assert.deepEqual([get().pairs.join(), get().ds.page, get().lite.page], ['hero falls over', 'hero', 'kite']);
  lay({ '3ds': [1600, 200] });
  assert.deepEqual([get().pairs.join(), get().ds.page], ['', 'home']);
  set({ at: FAR, moved: null });
});

test('a device that is pushed aside starts nothing, also when it ends up beside a partner', () => {
  const ids = Object.keys(FAR);
  let pushed = 0;
  for (let i = 0; i < 400; i++) {
    const id = ids[i % 7], before = get().at;
    move(id, (i * 397) % 1920, (i * 263) % 1200);
    const running = get().pairs;
    drop(id);
    for (const name of get().pairs) if (!running.includes(name)) assert.ok(PAIRS.find((p) => p.name === name).of.includes(id), `${name} after ${id}`);
    for (const { name, of: [a, b] } of PAIRS) if (a !== id && b !== id && !get().pairs.includes(name) && gap(a, b) <= NEAR && (before[a] !== get().at[a] || before[b] !== get().at[b])) pushed++;
  }
  assert.ok(pushed > 0, 'it did happen that two partners were pushed together');
  set({ at: FAR, moved: null });
  assert.deepEqual(get().pairs, []);
});

test('the 3DS and the PSP with Flipper: each screen shows only its newest pair, and goes back to the one before', () => {
  set({ at: { ...FAR, '3ds': [240, 520], psp: [741, 520], flipper: [1500, 700], switch: [360, 4000] }, moved: null });
  drop('psp');
  assert.deepEqual([get().pairs.join(), get().ds.page, get().psp.app], ['live map', 'map', 'race']);
  lay({ po33: [741, 520 + 108 + 45 + 186] });
  assert.deepEqual([get().pairs.join(), get().ds.page, get().psp.app], ['live map,song to disc', 'map', 'music']);
  lay({ po33: [1300, 200] });
  assert.deepEqual([get().pairs.join(), get().ds.page, get().psp.app], ['live map', 'map', 'race']);
  set({ at: FAR, moved: null });
  assert.ok(!get().pairs.length && get().ds.page === 'home' && get().psp.app === null);
});

test('no device comes to rest under the sound buttons', () => {
  set({ at: { ...FAR, switch: [360, 1000] } });
  const ids = Object.keys(FAR), tall = { po33: 18, camcorder: 76, flipper: 26, switch: 14, cybershot: 56, psp: 19, '3ds': 30 };
  for (const panel of [[1650, 0, 1920, 120], [900, 0, 1420, 190]]) {
    keepFree(panel);
    for (let i = 0; i < 80; i++) {
      const id = ids[i % 7];
      move(id, panel[0] + ((i * 97) % 400) - 60, (i * 53) % 300); drop(id);
      for (const a of ids) { const [l, t, r, b] = covers(a); assert.ok(l >= panel[2] || r <= panel[0] || t >= panel[3] + tall[a] * 0.3 * MM || b <= panel[1], `${a} after ${id} (${i}) ${covers(a)}`); }
    }
  }
  keepFree([0, 0, 0, 0]); set({ at: FAR, moved: null });
});

test('every key of the 3DS changes something on every page', async () => {
  const before = get(), photo = keep(document.createElement('canvas'));
  setDs({ on: true }); set({ open: { ...get().open, '3ds': true }, dragging: null }); camcorder.swing(true);
  const start = get().ds;
  for (const page of ['home', 'sketch', 'camera', 'album', 'boat', 'pond', 'settings', 'roll', 'map', 'eye', 'stereo']) for (const full of [true, false])
    for (const key of ['up', 'down', 'left', 'right', 'a', 'b', 'x', 'y', 'l', 'r', 'select', 'home', 'start']) {
      setDs({ ...start, page, sd: full, photos: full ? [photo, photo + 1] : [], strokes: full ? [{ points: [[10, 10], [200, 90]], colour: 0, thick: false }] : [], boat: { ...start.boat, run: full }, hurdles: full ? [{ z: 900, x: 0, kind: 'ramp' }] : [], pair: full ? [photo, photo] : [] });
      const was = JSON.stringify(get());
      ds3.press(key);
      await wait(4);
      assert.notEqual(JSON.stringify(get()), was, `${key} on ${page} (${full})`);
    }
  camcorder.stopRecording(); camcorder.swing(false);
  set({ ...before, moved: null });
});

test('shutting the lid puts the 3DS to sleep, and it goes on where it was', () => {
  const before = get();
  setDs({ on: true, page: 'sketch' }); ds3.lid(true);
  assert.ok(ds3.powered());
  ds3.lid(false);
  assert.ok(!ds3.powered());
  ds3.press('b'); ds3.pen(50, 50, 'down');
  assert.deepEqual([get().ds.page, get().ds.strokes.length], ['sketch', before.ds.strokes.length]);
  ds3.lid(true);
  assert.ok(ds3.powered() && get().ds.page === 'sketch');
  set({ ...before, moved: null });
});

test('a drawn line is a melody: high is high, and a gap is silent', () => {
  const keys = keysOf([[0, 200], [160, 0]]);
  assert.ok(keys[0] < keys[3] && keys[3] < keys[7]);
  assert.deepEqual(keys.slice(8), Array(8).fill(null));
  assert.equal(join(document.createElement('canvas'), document.createElement('canvas')).length, 4);
});

test('the sampler, Flipper and the PSP together run their three pairs, and end one by one', () => {
  set({ at: { ...FAR, po33: [1160, 260] }, dragging: null });
  lay({ flipper: [875, 400], psp: [1160, 590] });
  assert.deepEqual([...get().pairs].sort(), ['buzzer beat', 'song to disc', 'tune garage']);
  assert.ok(get().flipper.page === 'tunes' && get().psp.app === 'race' && get().psp.writing !== null);
  move('po33', 1160, 200); set({ at: { ...get().at, po33: [1800, 1000] } });
  assert.deepEqual(get().pairs, ['tune garage']);
  assert.ok(!get().playing && get().flipper.page === 'tunes' && get().psp.writing === null);
  set({ at: FAR });
  assert.deepEqual(get().pairs, []);
  assert.ok(get().flipper.page === 'home' && get().psp.app === null);
});

test('every key of Flipper and the PSP changes something on every page', () => {
  const pages = ['home', 'menu', 'sub', 'nfc', 'ir', 'gpio', 'key', 'tunes', 'saved', 'settings', 'passport', 'beat'], before = get();
  for (const page of pages) for (const key of ['up', 'down', 'left', 'right', 'ok', 'back']) {
    flipper.hush();
    setFlipper({ page, row: 0, on: true, catching: null });
    const was = JSON.stringify([get().flipper, get().lamp]);
    flipper.press(key);
    assert.notEqual(JSON.stringify([get().flipper, get().lamp]), was, `${key} on ${page}`);
  }
  flipper.hush();
  for (const app of [null, 'music', 'video', 'photo', 'near', 'race']) for (const drive of app === 'race' ? [false, true] : [false]) for (const disc of [true, false])
    for (const key of ['up', 'down', 'left', 'right', 'cross', 'circle', 'square', 'triangle', 'start', 'select', 'home']) {
      if (drive && ['up', 'down', 'left', 'right', 'cross', 'square'].includes(key)) continue;   // they steer, which the game knows and the state does not
      setPsp({ ...before.psp, app, drive, disc, stick: disc, playing: false });
      const was = JSON.stringify(get().psp);
      psp.press(key);
      if (!disc && (app === 'music' || (app === null && ['square', 'start'].includes(key)) || (app === 'video' && ['cross', 'start'].includes(key)))) continue;   // nothing to play
      assert.notEqual(JSON.stringify(get().psp), was, `${key} in ${app} ${drive} ${disc}`);
    }
  set({ flipper: before.flipper, psp: before.psp, lamp: before.lamp });
});

test('without its battery and mains the PSP goes dark and the music stops', () => {
  const before = get().psp;
  setPsp({ app: 'music', playing: true, song: 'desk' });
  setPsp({ battery: false });
  assert.ok(!psp.powered() && !get().psp.playing);
  setPsp({ dc: true });
  assert.ok(psp.powered());
  setPsp(before);
});

test('all three run at once, and one ending leaves the others alone', () => {
  set({ at: { ...FAR, psp: [775, 280], po33: [1160, 600], cybershot: [1700, 1080] }, dragging: null });
  lay({ camcorder: [1420, 720], cybershot: [1160, 900] });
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

test('with the lamp off, a camera that is switched on still shows its picture, and a closed one does not', () => {
  set({ at: FAR, lamp: false });
  camcorder.swing(true);
  assert.equal(camcorder.looking(), true);
  camcorder.swing(false);
  assert.equal(camcorder.looking(), false);
  set({ lamp: true });
});

test('a full album lets go of its oldest photo', async () => {
  cybershot.slide(true); setCyber({ flash: 'off' });
  for (let i = 0; i < 14; i++) await cybershot.shoot();
  assert.equal(get().cybershot.photos.length, 12);
  assert.ok(get().cybershot.photos.every((id) => photos.has(id)));
});
