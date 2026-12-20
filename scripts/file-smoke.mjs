// Feed sample files into file-based tools and report page errors.
// Usage: node scripts/file-smoke.mjs <outDir> [route=fixture ...]   (dev server must run)
// Fixtures are generated on the fly: png, jpg, svg, txt; or pass a path.
import { chromium } from 'playwright';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { PDFDocument, StandardFonts } from '@cantoo/pdf-lib';

const [outDir, ...pairs] = process.argv.slice(2);
const base = process.env.BASE ?? 'http://localhost:5173';
mkdirSync(outDir, { recursive: true });

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1400, height: 880 } });
const errors = [];
page.on('pageerror', (e) => errors.push(`${page.url()}: ${e.message}`));
page.on('console', (m) => m.type() === 'error' && !/502|Bad Gateway/.test(m.text()) && errors.push(`${page.url()}: ${m.text()}`));
await page.goto(base);

// Make fixtures in the browser so no image library is needed here.
const fixtures = {};
for (const [name, type] of [['sample.png', 'image/png'], ['sample.jpg', 'image/jpeg']]) {
  const b64 = await page.evaluate(async (t) => {
    const c = document.createElement('canvas');
    c.width = 640;
    c.height = 420;
    const x = c.getContext('2d');
    const g = x.createLinearGradient(0, 0, 640, 420);
    g.addColorStop(0, '#b4e33d');
    g.addColorStop(1, '#1f5f8a');
    x.fillStyle = g;
    x.fillRect(0, 0, 640, 420);
    x.fillStyle = '#fff';
    x.font = 'bold 60px sans-serif';
    x.fillText('toolbox', 160, 230);
    const blob = await new Promise((r) => c.toBlob(r, t, 0.9));
    const buf = new Uint8Array(await blob.arrayBuffer());
    let s = '';
    for (const b of buf) s += String.fromCharCode(b);
    return btoa(s);
  }, type);
  fixtures[name] = join(outDir, name);
  writeFileSync(fixtures[name], Buffer.from(b64, 'base64'));
}
fixtures['sample.svg'] = join(outDir, 'sample.svg');
writeFileSync(fixtures['sample.svg'], '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10" fill="#b4e33d"/></svg>');

{
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  for (let i = 1; i <= 3; i++) doc.addPage([595, 842]).drawText(`Sample page ${i} - IBAN TR33 0006 1005 1978 6457 8413 26`, { x: 50, y: 760, size: 14, font });
  fixtures['sample.pdf'] = join(outDir, 'sample.pdf');
  writeFileSync(fixtures['sample.pdf'], await doc.save());
  const fdoc = await PDFDocument.create();
  const page = fdoc.addPage([595, 842]);
  const form = fdoc.getForm();
  form.createTextField('ad_soyad').addToPage(page, { x: 50, y: 700, width: 300, height: 24 });
  form.createCheckBox('onay').addToPage(page, { x: 50, y: 650, width: 16, height: 16 });
  fixtures['form.pdf'] = join(outDir, 'form.pdf');
  writeFileSync(fixtures['form.pdf'], await fdoc.save());
}

for (const pair of pairs) {
  const [route, fx = 'sample.png'] = pair.split('=');
  const files = fx.split(',').map((f) => fixtures[f] ?? f).filter((f) => existsSync(f));
  await page.goto(base + route);
  await page.waitForTimeout(500);
  const input = page.locator('input[type=file]').first();
  if (await input.count()) await input.setInputFiles(files);
  await page.waitForTimeout(Number(process.env.WAIT ?? 1500));
  await page.screenshot({ path: join(outDir, route.replace(/^\//, '').replace(/\//g, '_') + '.png') });
}
console.log(errors.length ? errors.join('\n') : 'no errors');
await browser.close();
