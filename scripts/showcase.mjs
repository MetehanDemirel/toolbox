// Screenshots + GIF frames for the README. Usage: node scripts/showcase.mjs <fixturesDir>  (vite dev server on :5173)
import { chromium } from 'playwright';
import { mkdirSync, rmSync } from 'node:fs';

const fx = process.argv[2];
const base = 'http://localhost:5173';
const out = 'docs/screenshots';
const frames = `${process.env.TEMP ?? '/tmp'}/tb-frames`;
rmSync(frames, { recursive: true, force: true });
mkdirSync(frames, { recursive: true });
mkdirSync(out, { recursive: true });

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1360, height: 820 }, deviceScaleFactor: 1.5 });
const set = (s) => page.evaluate((v) => localStorage.setItem('toolbox:settings', JSON.stringify({ lang: 'en', usage: { 'json-studio': 9, 'pdf-organizer': 8, 'image-studio': 7, 'qr-studio': 6 }, ...v })), s);
const shot = async (name, wait = 900) => {
  await page.waitForTimeout(wait);
  await page.screenshot({ path: `${out}/${name}.png` });
};
const go = async (route, files) => {
  await page.goto(base + route);
  await page.waitForTimeout(600);
  if (files) await page.locator('input[type=file]').first().setInputFiles(files);
};

await page.goto(base);
await set({ theme: 'dark' });
await go('/');
await shot('home');

await page.keyboard.press('Control+k');
await page.waitForTimeout(500);
await page.keyboard.type('pdf', { delay: 60 });
await shot('palette', 600);
await page.keyboard.press('Escape');

await go('/t/screenshot-beautifier', `${out}/home.png`);
await shot('screenshot-beautifier', 1500);
await go('/t/code-screenshot');
await shot('code-screenshot', 2500);
await go('/t/color-toolkit/palette');
await shot('color-palette');
await go('/t/pdf-organizer', [`${fx}/sample.pdf`, `${fx}/sample.pdf`]);
await shot('pdf-organizer', 2000);
await go('/t/invoice-maker');
await shot('invoice-maker', 2000);
await go('/t/qr-studio');
await page.locator('textarea').first().fill('https://github.com/MetehanDemirel/toolbox');
await shot('qr-studio', 1000);

await set({ theme: 'light' });
await go('/');
await shot('home-light');
await go('/t/json-studio');
await shot('json-light', 1200);

// GIF: palette → QR tool → typing → back to home.
await set({ theme: 'dark' });
await go('/');
let n = 0;
const frame = async (hold = 1) => {
  const path = `${frames}/${String(n).padStart(4, '0')}.png`;
  await page.screenshot({ path });
  n++;
  for (let i = 1; i < hold; i++) n++;
};
await frame(8);
await page.keyboard.press('Control+k');
await page.waitForTimeout(250);
await frame(3);
for (const ch of 'qr code') {
  await page.keyboard.type(ch);
  await page.waitForTimeout(80);
  await frame();
}
await frame(5);
await page.keyboard.press('Enter');
await page.waitForTimeout(700);
await frame(4);
const ta = page.locator('textarea').first();
await ta.fill('');
for (const ch of 'Merhaba from toolbox!') {
  await ta.type(ch);
  await page.waitForTimeout(40);
  await frame();
}
await frame(10);
await go('/t/color-toolkit/palette');
await page.waitForTimeout(600);
await frame(8);
await go('/t/pdf-organizer', [`${fx}/sample.pdf`, `${fx}/sample.pdf`]);
await page.waitForTimeout(1800);
await frame(10);
console.log('frames', n);
await browser.close();
