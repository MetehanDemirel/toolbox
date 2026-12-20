/**
 * Unicode "font" styles built from the Mathematical Alphanumeric Symbols block and friends.
 * Only A–Z, a–z, 0–9 have styled forms; other characters (incl. Turkish ç ğ ı ö ş ü) pass through,
 * with combining-mark styles (strike/underline) applying to everything.
 */
export interface FancyStyle {
  id: string;
  name: { tr: string; en: string };
  convert: (s: string) => string;
}

const A = 65;
const a = 97;
const ZERO = 48;

/** Holes in the math alphabet that live elsewhere in Unicode (pre-existing letterlike symbols). */
const EXCEPTIONS: Record<number, Record<string, string>> = {
  0x1d434: { h: 'ℎ' }, // italic
  0x1d49c: { B: 'ℬ', E: 'ℰ', F: 'ℱ', H: 'ℋ', I: 'ℐ', L: 'ℒ', M: 'ℳ', R: 'ℛ', e: 'ℯ', g: 'ℊ', o: 'ℴ' }, // script
  0x1d504: { C: 'ℭ', H: 'ℌ', I: 'ℑ', R: 'ℜ', Z: 'ℨ' }, // fraktur
  0x1d538: { C: 'ℂ', H: 'ℍ', N: 'ℕ', P: 'ℙ', Q: 'ℚ', R: 'ℝ', Z: 'ℤ' }, // double-struck
};

function mathAlpha(upperBase: number, digitBase?: number) {
  const ex = EXCEPTIONS[upperBase] ?? {};
  return (s: string) =>
    [...s]
      .map((c) => {
        if (ex[c]) return ex[c];
        const code = c.charCodeAt(0);
        if (code >= A && code <= 90) return String.fromCodePoint(upperBase + code - A);
        if (code >= a && code <= 122) return String.fromCodePoint(upperBase + 26 + code - a);
        if (digitBase && code >= ZERO && code <= 57) return String.fromCodePoint(digitBase + code - ZERO);
        return c;
      })
      .join('');
}

function offsetMap(upper: number | null, lower: number | null, digits: number | null) {
  return (s: string) =>
    [...s]
      .map((c) => {
        const code = c.charCodeAt(0);
        if (upper !== null && code >= A && code <= 90) return String.fromCodePoint(upper + code - A);
        if (lower !== null && code >= a && code <= 122) return String.fromCodePoint(lower + code - a);
        if (digits !== null && code >= ZERO && code <= 57) return String.fromCodePoint(digits + code - ZERO);
        return c;
      })
      .join('');
}

const charMap = (from: string, to: string[]) => {
  const m = new Map([...from].map((c, i) => [c, to[i]]));
  return (s: string) => [...s].map((c) => m.get(c) ?? m.get(c.toLowerCase()) ?? c).join('');
};

const combining = (mark: string) => (s: string) => [...s].map((c) => (/\s/.test(c) ? c : c + mark)).join('');

const SMALL_CAPS = charMap('abcdefghijklmnopqrstuvwxyz', [...'ᴀʙᴄᴅᴇꜰɢʜɪᴊᴋʟᴍɴᴏᴘǫʀꜱᴛᴜᴠᴡxʏᴢ']);
const SUPERSCRIPT = charMap('abcdefghijklmnoprstuvwxyz0123456789+-=()', [...'ᵃᵇᶜᵈᵉᶠᵍʰⁱʲᵏˡᵐⁿᵒᵖʳˢᵗᵘᵛʷˣʸᶻ⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻⁼⁽⁾']);
const FLIP: Record<string, string> = Object.fromEntries(
  [...'abcdefghijklmnopqrstuvwxyz'].map((c, i) => [c, [...'ɐqɔpǝɟƃɥᴉɾʞlɯuodbɹsʇnʌʍxʎz'][i]]),
);
Object.assign(FLIP, { '.': '˙', ',': "'", '?': '¿', '!': '¡', "'": ',', '(': ')', ')': '(', '[': ']', ']': '[', '<': '>', '>': '<', _: '‾' });

export const styles: FancyStyle[] = [
  { id: 'bold', name: { tr: 'Kalın', en: 'Bold' }, convert: mathAlpha(0x1d400, 0x1d7ce) },
  { id: 'italic', name: { tr: 'İtalik', en: 'Italic' }, convert: mathAlpha(0x1d434) },
  { id: 'boldItalic', name: { tr: 'Kalın italik', en: 'Bold italic' }, convert: mathAlpha(0x1d468) },
  { id: 'script', name: { tr: 'El yazısı', en: 'Script' }, convert: mathAlpha(0x1d49c) },
  { id: 'boldScript', name: { tr: 'Kalın el yazısı', en: 'Bold script' }, convert: mathAlpha(0x1d4d0) },
  { id: 'fraktur', name: { tr: 'Gotik', en: 'Fraktur' }, convert: mathAlpha(0x1d504) },
  { id: 'boldFraktur', name: { tr: 'Kalın gotik', en: 'Bold fraktur' }, convert: mathAlpha(0x1d56c) },
  { id: 'double', name: { tr: 'Çift çizgi', en: 'Double-struck' }, convert: mathAlpha(0x1d538, 0x1d7d8) },
  { id: 'sans', name: { tr: 'Sans', en: 'Sans' }, convert: mathAlpha(0x1d5a0, 0x1d7e2) },
  { id: 'sansBold', name: { tr: 'Sans kalın', en: 'Sans bold' }, convert: mathAlpha(0x1d5d4, 0x1d7ec) },
  { id: 'sansItalic', name: { tr: 'Sans italik', en: 'Sans italic' }, convert: mathAlpha(0x1d608) },
  { id: 'mono', name: { tr: 'Daktilo', en: 'Monospace' }, convert: mathAlpha(0x1d670, 0x1d7f6) },
  { id: 'circled', name: { tr: 'Daire içinde', en: 'Circled' }, convert: offsetMap(0x24b6, 0x24d0, null) },
  { id: 'negCircled', name: { tr: 'Dolu daire', en: 'Negative circled' }, convert: offsetMap(0x1f150, 0x1f150, null) },
  { id: 'squared', name: { tr: 'Kare içinde', en: 'Squared' }, convert: offsetMap(0x1f130, 0x1f130, null) },
  { id: 'negSquared', name: { tr: 'Dolu kare', en: 'Negative squared' }, convert: offsetMap(0x1f170, 0x1f170, null) },
  { id: 'fullwidth', name: { tr: 'Geniş', en: 'Fullwidth' }, convert: offsetMap(0xff21, 0xff41, 0xff10) },
  { id: 'smallCaps', name: { tr: 'Küçük büyük harf', en: 'Small caps' }, convert: SMALL_CAPS },
  { id: 'super', name: { tr: 'Üst simge', en: 'Superscript' }, convert: SUPERSCRIPT },
  {
    id: 'flip',
    name: { tr: 'Ters', en: 'Upside down' },
    convert: (s) =>
      [...s]
        .reverse()
        .map((c) => FLIP[c] ?? FLIP[c.toLowerCase()] ?? c)
        .join(''),
  },
  { id: 'strike', name: { tr: 'Üstü çizili', en: 'Strikethrough' }, convert: combining('̶') },
  { id: 'underline', name: { tr: 'Altı çizili', en: 'Underline' }, convert: combining('̲') },
  { id: 'spaced', name: { tr: 'Aralıklı', en: 'Spaced' }, convert: (s) => [...s].join(' ') },
];
