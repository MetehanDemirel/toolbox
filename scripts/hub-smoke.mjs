// Hub end-to-end against `cargo run` + vite: host (this PC), a phone on the LAN, and a second "PC"
// joining through the local relay. Checks chat both ways, attachments, voice peers and screen share.
// usage: node scripts/hub-smoke.mjs <lanHost:port> <token> <outDir>
import { chromium, devices } from 'playwright';
const [lan, token, out] = process.argv.slice(2);
const b = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--auto-accept-this-tab-capture', '--auto-select-desktop-capture-source=Entire screen'] });
const errs = [];
const page = async (ctxOpts, url, label) => {
  const ctx = await b.newContext(ctxOpts);
  await ctx.grantPermissions(['microphone', 'camera'], { origin: new URL(url).origin }).catch(() => {});
  const p = await ctx.newPage();
  p.on('pageerror', (e) => errs.push(`${label} PAGEERROR ${e.message}`));
  p.on('console', (m) => m.type() === 'error' && !/Cross-Origin|502|Failed to load/.test(m.text()) && errs.push(`${label} ${m.text().slice(0, 200)}`));
  await p.goto(url);
  await p.waitForTimeout(1500);
  await p.evaluate(() => document.querySelector('[aria-labelledby=onb-title]')?.closest('.fixed')?.remove());
  return p;
};
const name = async (p, n) => {
  await p.locator('main input:visible').first().fill(n);
};

const host = await page({ viewport: { width: 1400, height: 860 } }, 'http://localhost:5173/t/hub', 'host');
await name(host, 'Host');
await host.getByRole('button', { name: /Hub’ı başlat|Start the hub|Hub’a gir|Enter the hub/ }).click();
await host.waitForTimeout(1500);

const phone = await page({ ...devices['Pixel 7'] }, `http://${lan}/t/hub?t=${token}`, 'phone');
await name(phone, 'Telefon');
await phone.getByRole('button', { name: /^Katıl$|^Join$/ }).click();
await phone.waitForTimeout(1500);

const pc2 = await page({ viewport: { width: 1300, height: 820 } }, 'http://localhost:5173/t/hub', 'pc2');
await name(pc2, 'PC2');
await pc2.getByPlaceholder(/47800/).fill(`http://${lan}/t/hub?t=${token}`);
await pc2.getByRole('button', { name: /^Katıl$|^Join$/ }).click();
await pc2.waitForTimeout(2500);

const say = async (p, text) => {
  if (!(await p.locator('textarea').count())) { for (const [n, q] of [['host', host], ['phone', phone], ['pc2', pc2]]) await q.screenshot({ path: `${out}/fail-${n}.png` }); console.log('no composer;', errs.join(' | ')); process.exit(1); }
  await p.locator('textarea').last().fill(text);
  await p.keyboard.press('Enter');
  await p.waitForTimeout(800);
};
await say(host, 'merhaba from host');
await say(phone, 'selam from phone');
await say(pc2, 'hi from pc2 via relay');
const seen = async (p, t) => (await p.getByText(t).count()) > 0;
console.log('host sees phone', await seen(host, 'selam from phone'), '| phone sees pc2', await seen(phone, 'hi from pc2 via relay'), '| pc2 sees host', await seen(pc2, 'merhaba from host'));

// attachment from pc2 through the relay
await pc2.setInputFiles('input[type=file][multiple]', { name: 'note.txt', mimeType: 'text/plain', buffer: Buffer.from('hello file') });
await pc2.waitForTimeout(1200);
await pc2.keyboard.press('Enter');
await pc2.locator('textarea').last().press('Enter');
await host.waitForTimeout(1200);
console.log('host sees attachment', await seen(host, 'note.txt'));

// voice: host and pc2 join; each should get one peer
for (const p of [host, pc2]) {
  await p.getByRole('button', { name: /Sesli sohbet/ }).first().click();
  await p.waitForTimeout(1500);
}
await host.waitForTimeout(4000);
const peers = (p) => p.evaluate(() => document.querySelectorAll('audio').length);
console.log('online members (host view)', await host.getByText(/Çevrimiçi —|Online —/).innerText());
await host.getByRole('button', { name: /Ekranı paylaş|Share screen/ }).last().click().catch((e) => errs.push('share click ' + e.message.slice(0, 80)));
await pc2.waitForTimeout(6000);
console.log('pc2 receives screen', await pc2.evaluate(() => [...document.querySelectorAll('video')].map((v) => `${v.videoWidth}x${v.videoHeight} rs${v.readyState}`).join(', ') || 'none'));
await host.screenshot({ path: `${out}/hub-host.png` });
await phone.screenshot({ path: `${out}/hub-phone.png` });
await pc2.screenshot({ path: `${out}/hub-pc2.png` });
console.log(errs.slice(0, 10).join('\n') || 'no errors');
await b.close();
