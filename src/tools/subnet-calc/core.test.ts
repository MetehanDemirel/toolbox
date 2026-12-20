import { describe, expect, it } from 'vitest';
import { compressV6, expandV6, parseV4, split, v4Info, v6Network } from './core';

describe('subnet-calc', () => {
  it('computes IPv4 ranges', () => {
    const p = parseV4('192.168.1.130/26')!;
    const i = v4Info(p.ip, p.prefix);
    expect([i.network, i.broadcast, i.firstHost, i.lastHost, i.hosts, i.mask]).toEqual(['192.168.1.128', '192.168.1.191', '192.168.1.129', '192.168.1.190', 62, '255.255.255.192']);
    expect(i.privateRange).toBe('192.168.0.0/16');
    expect(parseV4('10.0.0.1 255.255.0.0')?.prefix).toBe(16);
    expect(parseV4('10.0.0.1 255.0.255.0')).toBeNull();
    expect(v4Info(parseV4('1.2.3.4/31')!.ip, 31).hosts).toBe(2);
  });

  it('splits', () => {
    expect(split(parseV4('10.0.0.0/24')!.ip, 24, 26)).toEqual(['10.0.0.0/26', '10.0.0.64/26', '10.0.0.128/26', '10.0.0.192/26']);
  });

  it('handles IPv6', () => {
    expect(expandV6('2001:db8::1')).toBe('2001:0db8:0000:0000:0000:0000:0000:0001');
    expect(compressV6(expandV6('2001:db8:0:0:1:0:0:1')!)).toBe('2001:db8::1:0:0:1');
    expect(v6Network(expandV6('2001:db8:abcd:12::1')!, 48)).toBe('2001:db8:abcd::');
    expect(expandV6('1::2::3')).toBeNull();
  });
});
