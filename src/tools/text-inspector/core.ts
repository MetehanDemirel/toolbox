export interface TextStats {
  chars: number;
  charsNoSpaces: number;
  words: number;
  sentences: number;
  paragraphs: number;
  lines: number;
  bytes: number;
  readingMin: number;
  speakingMin: number;
  topWords: [string, number][];
  topLetters: [string, number][];
}

const segmenter = typeof Intl !== 'undefined' && 'Segmenter' in Intl ? new Intl.Segmenter('tr', { granularity: 'word' }) : null;

function words(text: string, lang: string): string[] {
  if (segmenter) {
    return [...segmenter.segment(text)].filter((s) => s.isWordLike).map((s) => s.segment.toLocaleLowerCase(lang));
  }
  return (text.toLocaleLowerCase(lang).match(/[\p{L}\p{N}'’-]+/gu) ?? []);
}

const top = (m: Map<string, number>, n: number) => [...m].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, n);

export function analyze(text: string, lang = 'tr', minWordLen = 3): TextStats {
  const ws = words(text, lang);
  const wc = new Map<string, number>();
  for (const w of ws) if (w.length >= minWordLen) wc.set(w, (wc.get(w) ?? 0) + 1);
  const lc = new Map<string, number>();
  for (const ch of text.toLocaleLowerCase(lang)) if (/\p{L}/u.test(ch)) lc.set(ch, (lc.get(ch) ?? 0) + 1);

  const trimmed = text.trim();
  return {
    chars: [...text].length,
    charsNoSpaces: [...text.replace(/\s/g, '')].length,
    words: ws.length,
    sentences: trimmed ? (trimmed.match(/[^.!?…]+(?:[.!?…]+|$)/g) ?? []).filter((s) => /\p{L}/u.test(s)).length : 0,
    paragraphs: trimmed ? trimmed.split(/\n\s*\n/).length : 0,
    lines: text ? text.split('\n').length : 0,
    bytes: new TextEncoder().encode(text).length,
    readingMin: ws.length / 220,
    speakingMin: ws.length / 140,
    topWords: top(wc, 12),
    topLetters: top(lc, 29),
  };
}
