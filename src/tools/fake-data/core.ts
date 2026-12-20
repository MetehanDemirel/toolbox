import { fakerEN, fakerTR, type Faker } from '@faker-js/faker';
import { formatIban, tcknFrom9, trIban } from '@/lib/validators';

export type FieldId =
  | 'id'
  | 'uuid'
  | 'firstName'
  | 'lastName'
  | 'fullName'
  | 'email'
  | 'phone'
  | 'tckn'
  | 'iban'
  | 'city'
  | 'address'
  | 'zip'
  | 'company'
  | 'birthDate'
  | 'plate'
  | 'card'
  | 'amount'
  | 'bool'
  | 'createdAt';

export interface FieldDef {
  id: FieldId;
  key: string;
  name: { tr: string; en: string };
  gen: (f: Faker, i: number, row: Record<string, unknown>) => unknown;
}

const digits = (f: Faker, n: number) => f.string.numeric({ length: n, allowLeadingZeros: true });
const BANKS = ['00010', '00012', '00015', '00046', '00062', '00064', '00067', '00111', '00134', '00205'];
/** Turkish plate: province code + letters + digits ("34 ABC 123"). */
const PLATE_LETTERS = 'ABCDEFGHIJKLMNOPRSTUVYZ';

const asciiLower = (s: string) =>
  s
    .toLocaleLowerCase('tr')
    .replace(/[çğıöşü]/g, (c) => ({ ç: 'c', ğ: 'g', ı: 'i', ö: 'o', ş: 's', ü: 'u' })[c]!)
    .replace(/[^a-z0-9]/g, '');

export const FIELDS: FieldDef[] = [
  { id: 'id', key: 'id', name: { tr: 'Sıra no', en: 'ID' }, gen: (_f, i) => i + 1 },
  { id: 'uuid', key: 'uuid', name: { tr: 'UUID', en: 'UUID' }, gen: (f) => f.string.uuid() },
  { id: 'firstName', key: 'ad', name: { tr: 'Ad', en: 'First name' }, gen: (f) => f.person.firstName() },
  { id: 'lastName', key: 'soyad', name: { tr: 'Soyad', en: 'Last name' }, gen: (f) => f.person.lastName() },
  {
    id: 'fullName',
    key: 'ad_soyad',
    name: { tr: 'Ad soyad', en: 'Full name' },
    gen: (f, _i, row) => `${row.ad ?? f.person.firstName()} ${row.soyad ?? f.person.lastName()}`,
  },
  {
    id: 'email',
    key: 'eposta',
    name: { tr: 'E-posta', en: 'Email' },
    gen: (f, _i, row) => {
      const [first, last] = String(row.ad_soyad ?? `${row.ad ?? f.person.firstName()} ${row.soyad ?? f.person.lastName()}`).split(' ');
      return `${asciiLower(first)}.${asciiLower(last ?? '')}${f.number.int({ min: 1, max: 99 })}@${f.helpers.arrayElement(['ornek.com', 'test.com.tr', 'mail.test'])}`;
    },
  },
  {
    id: 'phone',
    key: 'telefon',
    name: { tr: 'Cep telefonu', en: 'Mobile phone' },
    gen: (f) => `05${f.helpers.arrayElement(['30', '32', '33', '35', '42', '44', '52', '54', '55', '06'])} ${digits(f, 3)} ${digits(f, 2)} ${digits(f, 2)}`,
  },
  { id: 'tckn', key: 'tckn', name: { tr: 'TC kimlik no', en: 'Turkish ID' }, gen: (f) => tcknFrom9(String(f.number.int({ min: 1, max: 9 })) + digits(f, 8)) },
  { id: 'iban', key: 'iban', name: { tr: 'IBAN', en: 'IBAN' }, gen: (f) => formatIban(trIban(f.helpers.arrayElement(BANKS), digits(f, 16))) },
  { id: 'city', key: 'sehir', name: { tr: 'Şehir', en: 'City' }, gen: (f) => f.location.city() },
  {
    id: 'address',
    key: 'adres',
    name: { tr: 'Adres', en: 'Address' },
    gen: (f) => `${f.location.street()} No: ${f.number.int({ min: 1, max: 180 })}/${f.number.int({ min: 1, max: 24 })}`,
  },
  { id: 'zip', key: 'posta_kodu', name: { tr: 'Posta kodu', en: 'Postal code' }, gen: (f) => f.location.zipCode('#####') },
  { id: 'company', key: 'sirket', name: { tr: 'Şirket', en: 'Company' }, gen: (f) => f.company.name() },
  {
    id: 'birthDate',
    key: 'dogum_tarihi',
    name: { tr: 'Doğum tarihi', en: 'Birth date' },
    gen: (f) => f.date.birthdate({ min: 18, max: 80, mode: 'age', refDate: '2027-01-01' }).toISOString().slice(0, 10),
  },
  {
    id: 'plate',
    key: 'plaka',
    name: { tr: 'Araç plakası', en: 'Licence plate' },
    gen: (f) =>
      `${String(f.number.int({ min: 1, max: 81 })).padStart(2, '0')} ${f.string.fromCharacters(PLATE_LETTERS, { min: 1, max: 3 })} ${f.number.int({ min: 10, max: 9999 })}`,
  },
  {
    id: 'card',
    key: 'kart_no',
    name: { tr: 'Kart no (test)', en: 'Card no. (test)' },
    gen: (f) => f.finance.creditCardNumber({ issuer: f.helpers.arrayElement(['visa', 'mastercard']) }).replace(/-/g, ' '),
  },
  { id: 'amount', key: 'tutar', name: { tr: 'Tutar', en: 'Amount' }, gen: (f) => f.number.float({ min: 10, max: 25000, fractionDigits: 2 }) },
  { id: 'bool', key: 'aktif', name: { tr: 'Aktif mi', en: 'Active' }, gen: (f) => f.datatype.boolean() },
  {
    id: 'createdAt',
    key: 'olusturma',
    name: { tr: 'Oluşturma zamanı', en: 'Created at' },
    gen: (f) => f.date.between({ from: '2025-01-01', to: '2026-12-31' }).toISOString(),
  },
];

/** Generate rows; field order matters (names before email), so generate in FIELDS order then reorder. */
export function generateRows(fieldIds: FieldId[], count: number, opts: { seed: number; locale: 'tr' | 'en' }): Record<string, unknown>[] {
  const f = opts.locale === 'tr' ? fakerTR : fakerEN;
  f.seed(opts.seed);
  const ordered = FIELDS.filter((d) => fieldIds.includes(d.id));
  const rows: Record<string, unknown>[] = [];
  for (let i = 0; i < count; i++) {
    const row: Record<string, unknown> = {};
    for (const d of ordered) row[d.key] = d.gen(f, i, row);
    rows.push(Object.fromEntries(fieldIds.map((id) => FIELDS.find((d) => d.id === id)!.key).map((k) => [k, row[k]])));
  }
  return rows;
}

export type OutFormat = 'json' | 'csv' | 'sql' | 'ndjson';

export function serialize(rows: Record<string, unknown>[], fmt: OutFormat, table = 'kisiler'): string {
  if (!rows.length) return '';
  const keys = Object.keys(rows[0]);
  if (fmt === 'json') return JSON.stringify(rows, null, 2);
  if (fmt === 'ndjson') return rows.map((r) => JSON.stringify(r)).join('\n');
  if (fmt === 'csv') {
    const cell = (v: unknown) => {
      const s = String(v ?? '');
      return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };
    return [keys.join(','), ...rows.map((r) => keys.map((k) => cell(r[k])).join(','))].join('\n');
  }
  const lit = (v: unknown) => (typeof v === 'number' ? String(v) : typeof v === 'boolean' ? (v ? 'TRUE' : 'FALSE') : `'${String(v).replace(/'/g, "''")}'`);
  return rows.map((r) => `INSERT INTO ${table} (${keys.join(', ')}) VALUES (${keys.map((k) => lit(r[k])).join(', ')});`).join('\n');
}

/* ── Placeholder text ────────────────────────────────────── */

const TR_WORDS =
  'bir ve bu da ile için gibi çok daha sonra ancak hem kadar şimdi yeni eski güzel büyük küçük zaman gün yıl yol ev şehir insan dünya hayat iş su ışık renk ses söz kitap kalem masa pencere kapı deniz dağ orman ağaç çiçek rüzgar yağmur güneş ay yıldız sabah akşam gece öğle bahar yaz kış sonbahar çocuk aile arkadaş öğrenci öğretmen dost komşu sokak meydan çarşı pazar köprü liman tren otobüs vapur yolculuk hikaye fikir düşünce duygu umut sevgi merak cesaret sabır özgürlük bilgi deneyim tasarım proje fikir sistem araç veri ekran dosya bağlantı adım parça bütün sessiz sakin hızlı yavaş derin açık kapalı sıcak soğuk yumuşak sert hafif ağır yakın uzak geniş dar uzun kısa temiz taze tatlı acı görmek bakmak okumak yazmak gitmek gelmek kalmak başlamak bitirmek anlatmak dinlemek düşünmek bulmak aramak sevmek beklemek yürümek koşmak oturmak'.split(
    ' ',
  );

export function placeholder(kind: 'tr' | 'lorem', paragraphs: number, seed: number): string {
  const f = fakerEN;
  f.seed(seed);
  if (kind === 'lorem') return f.lorem.paragraphs(paragraphs, '\n\n');
  const sentence = () => {
    const words = Array.from({ length: f.number.int({ min: 6, max: 14 }) }, () => f.helpers.arrayElement(TR_WORDS));
    const s = words.join(' ');
    return s.charAt(0).toLocaleUpperCase('tr') + s.slice(1) + f.helpers.arrayElement(['.', '.', '.', '?', '!']);
  };
  return Array.from({ length: paragraphs }, () => Array.from({ length: f.number.int({ min: 3, max: 6 }) }, sentence).join(' ')).join('\n\n');
}
