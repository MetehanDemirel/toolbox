export interface V4Info {
  network: string;
  broadcast: string;
  mask: string;
  wildcard: string;
  prefix: number;
  firstHost: string;
  lastHost: string;
  hosts: number;
  total: number;
  cls: string;
  privateRange: string | null;
  binary: string;
}

export const ipToInt = (ip: string): number | null => {
  const p = ip.trim().split('.');
  if (p.length !== 4 || p.some((x) => !/^\d{1,3}$/.test(x) || +x > 255)) return null;
  return p.reduce((a, x) => a * 256 + +x, 0);
};
export const intToIp = (n: number) => [24, 16, 8, 0].map((s) => (n >>> s) & 255).join('.');
const maskOf = (prefix: number) => (prefix === 0 ? 0 : (0xffffffff << (32 - prefix)) >>> 0);

/** Accepts "192.168.1.10/24", "192.168.1.10 255.255.255.0" or a bare IP (/32). */
export function parseV4(s: string): { ip: number; prefix: number } | null {
  const [a, b] = s.trim().split(/\s*\/\s*|\s+/);
  const ip = ipToInt(a ?? '');
  if (ip === null) return null;
  if (b === undefined) return { ip, prefix: 32 };
  if (/^\d{1,2}$/.test(b) && +b <= 32) return { ip, prefix: +b };
  const m = ipToInt(b);
  if (m === null) return null;
  const bits = m.toString(2).padStart(32, '0');
  if (!/^1*0*$/.test(bits)) return null;
  return { ip, prefix: bits.indexOf('0') === -1 ? 32 : bits.indexOf('0') };
}

export function v4Info(ip: number, prefix: number): V4Info {
  const mask = maskOf(prefix);
  const net = (ip & mask) >>> 0;
  const bc = (net | (~mask >>> 0)) >>> 0;
  const total = 2 ** (32 - prefix);
  const hosts = prefix >= 31 ? total : total - 2;
  const first = prefix >= 31 ? net : net + 1;
  const last = prefix >= 31 ? bc : bc - 1;
  const o1 = ip >>> 24;
  const cls = o1 < 128 ? 'A' : o1 < 192 ? 'B' : o1 < 224 ? 'C' : o1 < 240 ? 'D (multicast)' : 'E';
  const inR = (cidr: string) => {
    const p = parseV4(cidr)!;
    const m = maskOf(p.prefix);
    return ((ip & m) >>> 0) === ((p.ip & m) >>> 0);
  };
  const privateRange = ['10.0.0.0/8', '172.16.0.0/12', '192.168.0.0/16'].find(inR) ?? (inR('127.0.0.0/8') ? 'loopback' : inR('169.254.0.0/16') ? 'link-local' : inR('100.64.0.0/10') ? 'CGNAT' : null);
  return {
    network: intToIp(net),
    broadcast: intToIp(bc),
    mask: intToIp(mask),
    wildcard: intToIp(~mask >>> 0),
    prefix,
    firstHost: intToIp(first),
    lastHost: intToIp(last),
    hosts,
    total,
    cls,
    privateRange,
    binary: [24, 16, 8, 0].map((s) => ((ip >>> s) & 255).toString(2).padStart(8, '0')).join('.'),
  };
}

/** Split a network into 2^bits equal subnets. */
export function split(ip: number, prefix: number, newPrefix: number, limit = 256): string[] {
  if (newPrefix <= prefix || newPrefix > 32) return [];
  const net = (ip & maskOf(prefix)) >>> 0;
  const size = 2 ** (32 - newPrefix);
  const n = Math.min(2 ** (newPrefix - prefix), limit);
  return Array.from({ length: n }, (_, i) => `${intToIp(net + i * size)}/${newPrefix}`);
}

/** IPv6: expand, compress, and compute the network for a prefix. */
export function expandV6(s: string): string | null {
  const t = s.trim().split('/')[0].toLowerCase();
  if (!/^[0-9a-f:]+$/.test(t) || (t.match(/::/g) ?? []).length > 1) return null;
  const [head, tail] = t.split('::');
  const h = head ? head.split(':') : [];
  const tl = tail !== undefined && tail ? tail.split(':') : [];
  const missing = 8 - h.length - tl.length;
  if ((tail === undefined && h.length !== 8) || missing < 0) return null;
  const parts = [...h, ...Array(tail === undefined ? 0 : missing).fill('0'), ...tl];
  if (parts.length !== 8 || parts.some((p) => !/^[0-9a-f]{1,4}$/.test(p))) return null;
  return parts.map((p) => p.padStart(4, '0')).join(':');
}

export function compressV6(full: string): string {
  const parts = full.split(':').map((p) => p.replace(/^0+(?=.)/, ''));
  let best = [-1, 0];
  for (let i = 0; i < 8; ) {
    if (parts[i] !== '0') {
      i++;
      continue;
    }
    let j = i;
    while (j < 8 && parts[j] === '0') j++;
    if (j - i > best[1] && j - i > 1) best = [i, j - i];
    i = j;
  }
  if (best[0] < 0) return parts.join(':');
  return `${parts.slice(0, best[0]).join(':')}::${parts.slice(best[0] + best[1]).join(':')}`;
}

export function v6Network(full: string, prefix: number): string {
  const big = BigInt('0x' + full.replace(/:/g, ''));
  const mask = prefix === 0 ? 0n : ((1n << 128n) - 1n) ^ ((1n << BigInt(128 - prefix)) - 1n);
  const hex = (big & mask).toString(16).padStart(32, '0');
  return compressV6(hex.match(/.{4}/g)!.join(':'));
}
