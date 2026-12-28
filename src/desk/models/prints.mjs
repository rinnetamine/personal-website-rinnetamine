/** Draws the printed matter of the models: starts Vite, opens prints.html and saves each sheet as WebP in public/desk/. Needs Playwright. */
import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
import { createServer } from 'vite';

const { chromium } = createRequire(import.meta.url)('playwright');
const root = new URL('../../../', import.meta.url).pathname;
const server = await createServer({ root, server: { port: 5207 }, logLevel: 'error' });
await server.listen();
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 2700, height: 1400 } });
await page.goto('http://localhost:5207/src/desk/models/prints.html');
await page.waitForSelector('svg');
await page.addStyleTag({ content: 'html, body, #root { overflow: visible !important; height: auto !important; background: transparent !important; }' });
await page.evaluate(() => Promise.all([...document.fonts].map((f) => f.load())));
await page.waitForTimeout(500);
const only = process.argv[2];
for (const svg of await page.$$('svg[id]')) {
  const name = await svg.getAttribute('id');
  if (only && !name.startsWith(only)) continue;
  const png = await svg.screenshot({ omitBackground: true });
  // The browser itself packs the picture as WebP.
  const packed = await page.evaluate(async ([data, quality]) => {
    const image = await createImageBitmap(await (await fetch(`data:image/png;base64,${data}`)).blob());
    const canvas = Object.assign(document.createElement('canvas'), { width: image.width, height: image.height });
    canvas.getContext('2d').drawImage(image, 0, 0);
    return canvas.toDataURL('image/webp', quality).split(',')[1];
  }, [png.toString('base64'), 0.9]);
  const file = Buffer.from(packed, 'base64');
  writeFileSync(`${root}public/desk/${name}.webp`, file);
  console.log(name, Math.round(file.length / 1024), 'KB');
}
await browser.close();
await server.close();
