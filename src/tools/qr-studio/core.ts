/** Builders for structured QR payloads that phone cameras understand. */

const esc = (s: string) => s.replace(/([\\;,:"])/g, '\\$1');

export interface Wifi {
  ssid: string;
  password: string;
  auth: 'WPA' | 'WEP' | 'nopass';
  hidden: boolean;
}
export const wifiPayload = (w: Wifi) =>
  `WIFI:T:${w.auth};S:${esc(w.ssid)};${w.auth === 'nopass' ? '' : `P:${esc(w.password)};`}${w.hidden ? 'H:true;' : ''};`;

export interface Contact {
  name: string;
  phone: string;
  email: string;
  org: string;
  url: string;
}
export function vcardPayload(c: Contact) {
  const v = (s: string) => s.replace(/([\\;,])/g, '\\$1').replace(/\n/g, '\\n');
  const [first, ...rest] = c.name.trim().split(/\s+/);
  const last = rest.join(' ');
  return [
    'BEGIN:VCARD',
    'VERSION:3.0',
    `N:${v(last)};${v(first ?? '')};;;`,
    `FN:${v(c.name.trim())}`,
    c.org && `ORG:${v(c.org)}`,
    c.phone && `TEL;TYPE=CELL:${c.phone.replace(/\s/g, '')}`,
    c.email && `EMAIL:${c.email}`,
    c.url && `URL:${c.url}`,
    'END:VCARD',
  ]
    .filter(Boolean)
    .join('\n');
}

export const mailPayload = (to: string, subject: string, body: string) => {
  const q = [subject && `subject=${encodeURIComponent(subject)}`, body && `body=${encodeURIComponent(body)}`].filter(Boolean).join('&');
  return `mailto:${to}${q ? '?' + q : ''}`;
};
export const smsPayload = (to: string, body: string) => `SMSTO:${to.replace(/\s/g, '')}:${body}`;
export const telPayload = (to: string) => `tel:${to.replace(/\s/g, '')}`;

/** Recognise what a decoded QR contains, for the reader tab. */
export function describe(text: string): { kind: string; fields: [string, string][] } {
  if (/^WIFI:/i.test(text)) {
    const get = (k: string) => text.match(new RegExp(`[:;]${k}:((?:\\\\.|[^;])*)`, 'i'))?.[1]?.replace(/\\(.)/g, '$1') ?? '';
    return { kind: 'wifi', fields: [['SSID', get('S')], ['Password', get('P')], ['Auth', get('T') || 'nopass']] };
  }
  if (/^BEGIN:VCARD/i.test(text)) {
    const get = (k: string) => text.match(new RegExp(`^${k}[^:]*:(.*)$`, 'im'))?.[1] ?? '';
    return { kind: 'vcard', fields: [['Name', get('FN')], ['Phone', get('TEL')], ['Email', get('EMAIL')], ['Org', get('ORG')]].filter((f) => f[1]) as [string, string][] };
  }
  if (/^otpauth:\/\//i.test(text)) return { kind: 'otp', fields: [] };
  if (/^https?:\/\//i.test(text)) return { kind: 'url', fields: [['URL', text]] };
  if (/^mailto:/i.test(text)) return { kind: 'email', fields: [['To', text.slice(7).split('?')[0]]] };
  if (/^(tel|smsto):/i.test(text)) return { kind: 'phone', fields: [['Phone', text.split(':')[1]]] };
  return { kind: 'text', fields: [] };
}
