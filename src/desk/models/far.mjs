/** Makes the light copies in public/desk/far/ that the desk opens with: fewer triangles, and pictures as sharp as the desk shows them. Needs Playwright, and GLTF=/some/folder/x.js where @gltf-transform/cli@4 is installed in that folder.
 *  usage: node src/desk/models/far.mjs [camcorder po33 ...] */
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';

const { chromium } = createRequire(import.meta.url)('playwright');
const dir = new URL('../../../public/desk/', import.meta.url).pathname, far = `${dir}far/`;
const need = createRequire(process.env.GLTF ?? import.meta.url), use = (name) => import(pathToFileURL(need.resolve(name)));
const { Logger, NodeIO, Verbosity } = await use('@gltf-transform/core'), { ALL_EXTENSIONS } = await use('@gltf-transform/extensions');
const { compactPrimitive, dequantize, meshopt, prune, weld } = await use('@gltf-transform/functions'), { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } = await use('meshoptimizer');
const compactAll = (doc) => doc.getRoot().listMeshes().forEach((mesh) => mesh.listPrimitives().forEach((part) => compactPrimitive(part)));
const only = process.argv.slice(2);
mkdirSync(far, { recursive: true });
/** Pixels in a quarter millimetre: twice what a big screen shows of the desk. */
const SHARP = 2;
const scales = Object.fromEntries([...readFileSync(new URL('./prints.tsx', import.meta.url), 'utf8').matchAll(/name: '([\w-]+)', box: \[[^\]]+\], scale: (\d+)/g)].map(([, name, scale]) => [name, +scale]));
const files = readdirSync(dir);
const NORMAL = 0.2, ERROR = 0.0004;
/** Nobody sees these before the full copy is here: what lies inside a case, and the pictures on undersides. */
const INSIDE = /^(disc|label|battery|stick|sd|game|stylus|fill)/, UNDER = /^(ds|sw|po33|fl|psp)-back|^(cam|cy)-bottom/;
const spread = (part) => { const a = part.getAttribute('POSITION'); return { min: a.getMin([]), max: a.getMax([]) }; };
await MeshoptSimplifier.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });
for (const f of files.filter((name) => name.endsWith('.glb') && (!only.length || only.includes(name.slice(0, -4))))) {
  const doc = (await io.read(dir + f)).setLogger(new Logger(Verbosity.ERROR));
  await doc.transform(dequantize(), weld());
  const inside = new Set(doc.getRoot().listNodes().filter((node) => node.getMesh() && INSIDE.test(node.getName())).map((node) => node.getMesh()));
  // The simplifier measures by the size of each part, so without this a small key would keep far more detail than the case around it.
  const reach = (mesh) => Math.max(...mesh.listPrimitives().map((part) => { const { min, max } = spread(part); return Math.max(...max.map((v, i) => v - min[i])); })) * Math.max(...mesh.listParents().map((node) => node.getScale?.()[0] ?? 0));
  const largest = Math.max(...doc.getRoot().listMeshes().map(reach));
  for (const mesh of doc.getRoot().listMeshes()) for (const part of mesh.listPrimitives()) {
    const read = (name) => { const a = part.getAttribute(name), out = new Float32Array(a.getCount() * a.getElementSize()), row = []; for (let i = 0; i < a.getCount(); i++) out.set(a.getElement(i, row), i * a.getElementSize()); return out; };
    // Flat faces keep facing where they did, so that they mirror the same light as before. With less weight on that, star-shaped facets show around the holes in glossy cases.
    const [fewer] = MeshoptSimplifier.simplifyWithAttributes(new Uint32Array(part.getIndices().getArray()), read('POSITION'), 3, read('NORMAL'), 3, [NORMAL, NORMAL, NORMAL], null, 0, inside.has(mesh) ? 0.05 : Math.min(0.006, ERROR * largest / reach(mesh)));
    // Numbers with short tails pack better, and a grain that shifts by a hundredth of its tile looks the same.
    for (const name of ['TEXCOORD_0', 'TEXCOORD_1']) { const a = part.getAttribute(name); a?.setArray(a.getArray().map((v) => (Math.abs(v) > 1 ? Math.round(v * 128) / 128 : v))); }
    part.setIndices(part.getIndices().clone().setArray(fewer));
  }
  await doc.transform(compactAll, prune({ keepAttributes: true, keepLeaves: true }), meshopt({ encoder: MeshoptEncoder, level: 'high' }));
  await io.write(far + f, doc);
}
const browser = await chromium.launch(), page = await browser.newPage();
for (const f of files.filter((name) => name.endsWith('.webp') && !/contact/.test(name))) {
  const name = f.slice(0, -5), ratio = name.endsWith('-ao') ? 0.25 : Math.min(1, (UNDER.test(name) ? 0.6 : SHARP) / scales[name]);
  const small = await page.evaluate(async ([data, k, quality]) => {
    const image = await createImageBitmap(await (await fetch(`data:image/webp;base64,${data}`)).blob());
    const w = Math.max(1, Math.round(image.width * k)), h = Math.max(1, Math.round(image.height * k));
    const canvas = Object.assign(document.createElement('canvas'), { width: w, height: h }), g = canvas.getContext('2d');
    g.imageSmoothingQuality = 'high'; g.drawImage(image, 0, 0, w, h);
    return canvas.toDataURL('image/webp', quality).split(',')[1];
  }, [readFileSync(dir + f, 'base64'), ratio, name.endsWith('-ao') ? 0.8 : 0.88]);
  writeFileSync(far + f, Buffer.from(small, 'base64'));
}
await browser.close();
