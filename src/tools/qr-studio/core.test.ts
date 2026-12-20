import { describe as d, expect, it } from 'vitest';
import { describe, vcardPayload, wifiPayload } from './core';

d('qr payloads', () => {
  it('escapes Wi-Fi fields and reads them back', () => {
    const p = wifiPayload({ ssid: 'Ev;Ağı', password: 'a:b\\c', auth: 'WPA', hidden: false });
    expect(p).toBe('WIFI:T:WPA;S:Ev\\;Ağı;P:a\\:b\\\\c;;');
    expect(describe(p).fields).toEqual([['SSID', 'Ev;Ağı'], ['Password', 'a:b\\c'], ['Auth', 'WPA']]);
  });

  it('builds a vCard with split name', () => {
    const v = vcardPayload({ name: 'Ayşe Nur Yılmaz', phone: '+90 555 000 00 00', email: '', org: 'A, B', url: '' });
    expect(v).toContain('N:Nur Yılmaz;Ayşe;;;');
    expect(v).toContain('ORG:A\\, B');
    expect(v).toContain('TEL;TYPE=CELL:+905550000000');
    expect(v).not.toContain('EMAIL');
  });
});
