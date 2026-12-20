// Screenshot tool routes against a running dev server: node scripts/shots.mjs <outDir> <route...>
import { chromium } from 'playwright';

const [outDir, ...routes] = process.argv.slice(2);
const base = process.env.BASE ?? 'http://localhost:5173';
const theme = process.env.THEME ?? 'dark';
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1400, height: 880 }, deviceScaleFactor: 1 });
const errors = [];
page.on('pageerror', (e) => errors.push(`${page.url()}: ${e.message}`));
page.on('console', (m) => m.type() === 'error' && errors.push(`${page.url()}: ${m.text()}`));
await page.goto(base);
await page.evaluate((t) => localStorage.setItem('toolbox:settings', JSON.stringify({ theme: t, lang: 'tr' })), theme);
for (const r of routes) {
  await page.goto(base + r);
  await page.waitForTimeout(700);
  const name = r.replace(/^\//, '').replace(/\//g, '_') || 'home';
  await page.screenshot({ path: `${outDir}/${name}-${theme}.png` });
}
console.log(errors.length ? errors.join('\n') : 'no console errors');
await browser.close();
