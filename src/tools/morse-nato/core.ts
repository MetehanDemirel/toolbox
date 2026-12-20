export const MORSE: Record<string, string> = {
  A: '.-', B: '-...', C: '-.-.', D: '-..', E: '.', F: '..-.', G: '--.', H: '....', I: '..', J: '.---', K: '-.-', L: '.-..', M: '--',
  N: '-.', O: '---', P: '.--.', Q: '--.-', R: '.-.', S: '...', T: '-', U: '..-', V: '...-', W: '.--', X: '-..-', Y: '-.--', Z: '--..',
  '0': '-----', '1': '.----', '2': '..---', '3': '...--', '4': '....-', '5': '.....', '6': '-....', '7': '--...', '8': '---..', '9': '----.',
  '.': '.-.-.-', ',': '--..--', '?': '..--..', "'": '.----.', '!': '-.-.--', '/': '-..-.', '(': '-.--.', ')': '-.--.-', '&': '.-...',
  ':': '---...', ';': '-.-.-.', '=': '-...-', '+': '.-.-.', '-': '-....-', _: '..--.-', '"': '.-..-.', $: '...-..-', '@': '.--.-.',
  // Turkish letters (ITU extensions as used in Turkey)
  Ç: '-.-..', Ğ: '--.-.', Ş: '.--..', Ö: '---.', Ü: '..--', İ: '..',
};

const REVERSE: Record<string, string> = {};
for (const [k, v] of Object.entries(MORSE)) if (!(v in REVERSE) && k !== 'İ') REVERSE[v] = k;

const up = (s: string) => s.toLocaleUpperCase('tr');

export function toMorse(text: string): { code: string; unknown: string[] } {
  const unknown = new Set<string>();
  const code = up(text)
    .split(/\s+/)
    .filter(Boolean)
    .map((w) =>
      [...w]
        .map((c) => {
          const m = MORSE[c];
          if (!m) unknown.add(c);
          return m ?? '';
        })
        .filter(Boolean)
        .join(' '),
    )
    .join(' / ');
  return { code, unknown: [...unknown] };
}

export function fromMorse(code: string): string {
  return code
    .trim()
    .replace(/[·•]/g, '.')
    .replace(/[−–—_]/g, '-')
    .split(/\s*[/|]\s*|\s{3,}/)
    .map((w) =>
      w
        .split(/\s+/)
        .map((c) => REVERSE[c] ?? (c ? '�' : ''))
        .join(''),
    )
    .join(' ');
}

export const looksLikeMorse = (s: string) => /^[.\-·•−\s/|]+$/.test(s.trim()) && /[.·•]/.test(s) && /[-−]/.test(s);

export const NATO: Record<string, string> = {
  A: 'Alfa', B: 'Bravo', C: 'Charlie', D: 'Delta', E: 'Echo', F: 'Foxtrot', G: 'Golf', H: 'Hotel', I: 'India', J: 'Juliett', K: 'Kilo',
  L: 'Lima', M: 'Mike', N: 'November', O: 'Oscar', P: 'Papa', Q: 'Quebec', R: 'Romeo', S: 'Sierra', T: 'Tango', U: 'Uniform',
  V: 'Victor', W: 'Whiskey', X: 'X-ray', Y: 'Yankee', Z: 'Zulu',
  '0': 'Zero', '1': 'One', '2': 'Two', '3': 'Three', '4': 'Four', '5': 'Five', '6': 'Six', '7': 'Seven', '8': 'Eight', '9': 'Nine',
};

/** Turkish phonetic alphabet (city names), as used on the phone and by public services. */
export const TURKISH: Record<string, string> = {
  A: 'Adana', B: 'Bolu', C: 'Ceyhan', Ç: 'Çanakkale', D: 'Denizli', E: 'Edirne', F: 'Fatsa', G: 'Giresun', Ğ: 'Yumuşak G',
  H: 'Hatay', I: 'Isparta', İ: 'İzmir', J: 'Jandarma', K: 'Kars', L: 'Lüleburgaz', M: 'Muş', N: 'Niğde', O: 'Ordu', Ö: 'Ödemiş',
  P: 'Polatlı', Q: 'Kuyu', R: 'Rize', S: 'Sinop', Ş: 'Şırnak', T: 'Tokat', U: 'Uşak', Ü: 'Ünye', V: 'Van', W: 'Çift V',
  X: 'İks', Y: 'Yozgat', Z: 'Zonguldak',
  '0': 'Sıfır', '1': 'Bir', '2': 'İki', '3': 'Üç', '4': 'Dört', '5': 'Beş', '6': 'Altı', '7': 'Yedi', '8': 'Sekiz', '9': 'Dokuz',
};

export function spell(text: string, table: Record<string, string>): { ch: string; word: string | null }[] {
  return [...up(text)].map((ch) => ({ ch, word: /\s/.test(ch) ? null : (table[ch] ?? ch) }));
}

/** Timeline of [on, durationUnits] segments for playback/flashing. Dot = 1, dash = 3, gaps 1/3/7. */
export function morseTimeline(code: string): [boolean, number][] {
  const out: [boolean, number][] = [];
  const words = code.split(' / ');
  words.forEach((w, wi) => {
    w.split(' ').forEach((letter, li) => {
      [...letter].forEach((sym, si) => {
        out.push([true, sym === '.' ? 1 : 3]);
        if (si < letter.length - 1) out.push([false, 1]);
      });
      if (li < w.split(' ').length - 1) out.push([false, 3]);
    });
    if (wi < words.length - 1) out.push([false, 7]);
  });
  return out;
}
