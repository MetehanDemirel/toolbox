// Open every tool + section against a running server and report runtime errors.
import { chromium } from 'playwright';
import { readdirSync, readFileSync, existsSync } from 'node:fs';

const base = process.env.BASE ?? 'http://localhost:5173';
const routes = ['/', '/settings'];
for (const d of readdirSync('src/tools', { withFileTypes: true })) {
  const f = `src/tools/${d.name}/manifest.ts`;
  if (!d.isDirectory() || !existsSync(f)) continue;
  const src = readFileSync(f, 'utf8');
  const id = /id: '([^']+)'/.exec(src)[1];
  routes.push(`/t/${id}`);
  const secs = src.split('sections:')[1];
  if (secs) for (const m of secs.matchAll(/\{\s*id: '([^']+)'/g)) routes.push(`/t/${id}/${m[1]}`);
}
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1400, height: 880 } });
const errors = [];
let cur = '';
page.on('pageerror', (e) => errors.push(`${cur}: ${e.message}`));
page.on('console', (m) => m.type() === 'error' && !/502|Bad Gateway|api\//.test(m.text()) && errors.push(`${cur}: ${m.text()}`));
for (const r of routes) {
  cur = r;
  await page.goto(base + r);
  await page.waitForTimeout(450);
  const crashed = await page.evaluate(() => !document.querySelector('main')?.textContent?.trim());
  if (crashed) errors.push(`${r}: empty main (render crash?)`);
}
console.log(`${routes.length} routes checked`);
console.log(errors.length ? errors.join('\n') : 'no errors');
await browser.close();
