// Craft apps smoke test against vite: node scripts/craft-smoke.mjs <outDir> [tool...]
import { chromium } from 'playwright';
const [out, ...ids] = process.argv.slice(2);
const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: 1400, height: 860 } });
const errs = [];
p.on('pageerror', (e) => errs.push(e.message));
p.on('console', (m) => m.type() === 'error' && !/502|Bad Gateway|Failed to load resource/.test(m.text()) && errs.push(m.text().slice(0, 200)));
await p.goto('http://localhost:5173/');
await p.evaluate((l) => localStorage.setItem('toolbox:settings', JSON.stringify({ theme: 'dark', lang: l })), process.env.UILANG ?? 'tr');
for (const id of ids) {
  await p.goto(`http://localhost:5173/t/${id}`);
  await p.waitForTimeout(1500);
  // open the second template (a filled example) when the start screen shows
  const cards = p.locator('main button:has(span[class*="aspect-"])');
  if ((await cards.count()) > 1) await cards.nth(1).click();
  await p.waitForTimeout(1500);
  await p.screenshot({ path: `${out}/${id}.png` });
}
console.log(errs.join('\n') || 'no errors');
await b.close();
