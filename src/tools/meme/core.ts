/** Greedy word wrap using a width-measuring callback (canvas measureText in the app). */
export function wrap(text: string, maxW: number, measure: (s: string) => number): string[] {
  const lines: string[] = [];
  for (const para of text.split('\n')) {
    let line = '';
    for (const word of para.split(/\s+/).filter(Boolean)) {
      const next = line ? `${line} ${word}` : word;
      if (measure(next) <= maxW || !line) line = next;
      else {
        lines.push(line);
        line = word;
      }
    }
    lines.push(line);
  }
  return lines;
}

/** Turkish-aware uppercase (i → İ, ı → I). */
export const upper = (s: string, lang: 'tr' | 'en') => s.toLocaleUpperCase(lang === 'tr' ? 'tr-TR' : 'en-US');
