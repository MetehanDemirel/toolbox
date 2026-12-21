import { chromium } from 'playwright';
const out = process.argv[2];
const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: 1400, height: 860 } });
await p.goto('http://localhost:5173/?app=1');
await p.evaluate(() => localStorage.setItem('toolbox:settings', JSON.stringify({ theme: 'dark', lang: 'tr' })));
await p.goto('http://localhost:5173/t/filmcraft?app=1');
await p.waitForTimeout(1500);
await p.locator('main button:has(span[class*="aspect-"]):visible').first().click();
for (const id of ['photocraft', 'gridcraft', 'json-studio', 'markdown-studio', 'qr-studio', 'regex-lab', 'unit-converter', 'wordcraft', 'deckcraft', 'cadcraft']) {
  await p.keyboard.press('Control+t');
  await p.waitForTimeout(150);
  await p.locator(`aside a[href="/t/${id}"]`).first().click().catch(() => {});
}
await p.locator('[role=tab]').first().click();
await p.waitForTimeout(1200);
await p.screenshot({ path: out + '/tabs.png' });
await b.close();
