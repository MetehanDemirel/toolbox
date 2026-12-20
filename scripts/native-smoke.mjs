// Hit the read-only native endpoints of a running `tauri dev` app and report status + a short summary.
// Usage: node scripts/native-smoke.mjs   (dev mode skips the token for loopback requests)
const base = process.env.BASE ?? 'http://127.0.0.1:47800/api/native/';
const get = (p) => fetch(base + p).then(async (r) => [r.status, await r.text()]);
const post = (p, b) => fetch(base + p, { method: 'POST', headers: { 'content-type': 'application/json', host: '127.0.0.1:47800' }, body: JSON.stringify(b) }).then(async (r) => [r.status, await r.text()]);

const checks = [
  ['sysinfo', () => get('sysinfo')],
  ['processes', () => get('processes')],
  ['ports', () => get('ports')],
  ['interfaces', () => get('interfaces')],
  ['env', () => get('env')],
  ['battery', () => get('battery')],
  ['keepawake', () => get('keepawake')],
  ['clipboard', () => get('clipboard')],
  ['static', () => get('static')],
  ['dns', () => get('dns?name=localhost&kind=A')],
  ['ping', () => post('ping', { host: '127.0.0.1', count: 1 })],
  ['portscan', () => post('portscan', { host: '127.0.0.1', ports: [47800, 1] })],
  ['list', () => post('list', { path: '.' })],
  ['du', () => post('du', { path: 'src', depth: 1 })],
  ['voices', () => get('voices')],
  ['screenshot', () => fetch(base + 'screenshot').then(async (r) => [r.status, `${(await r.arrayBuffer()).byteLength} bytes`])],
  ['bad host rejected', () => post('ping', { host: 'a & calc' })],
];
for (const [name, fn] of checks) {
  try {
    const [s, t] = await fn();
    console.log(String(s).padEnd(4), name.padEnd(18), t.replace(/\s+/g, ' ').slice(0, 110));
  } catch (e) {
    console.log('ERR ', name, e.message);
  }
}
