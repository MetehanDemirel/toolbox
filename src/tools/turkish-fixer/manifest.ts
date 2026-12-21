import { SpellCheck } from 'lucide-react';
import { defineTool } from '@/lib/types';
import { detectEncodingIssue, looksLikeWrongLayout } from './core';

/** Long-ish Turkish-looking text that has no Turkish letters at all. */
const asciiTurkish = (t?: string) =>
  !!t && t.length > 25 && !/[çğışöüÇĞİŞÖÜ]/.test(t) && /\b(ve|bir|bu|icin|ile|cok|gibi|degil|olarak|daha)\b/i.test(t);

export default defineTool({
  id: 'turkish-fixer',
  category: 'text',
  icon: SpellCheck,
  name: { tr: 'Türkçe Düzeltici', en: 'Turkish Fixer' },
  desc: {
    tr: 'Türkçe karakterleri geri getir, yanlış klavyeyi ve bozuk kodlamayı düzelt',
    en: 'Restore Turkish letters, fix wrong keyboard layout and broken encoding',
  },
  keywords: ['türkçe', 'turkce', 'karakter', 'deasciify', 'klavye', 'keyboard', 'encoding', 'kodlama', 'altyazı', 'srt', 'mojibake'],
  inputs: ['text'],
  outputs: ['text'],
  sections: [
    {
      id: 'restore',
      name: { tr: 'Türkçe karakterleri ekle', en: 'Restore Turkish letters' },
      keywords: ['deasciify', 'turkce karakter', 'ascii'],
      detect: ({ text }) => (asciiTurkish(text) ? 0.85 : 0),
    },
    {
      id: 'keyboard',
      name: { tr: 'Yanlış klavye', en: 'Wrong keyboard layout' },
      keywords: ['klavye', 'keyboard', 'layout', 'q', 'f'],
      // structured text (CSV, HTML, code) is never a mistyped sentence
      detect: ({ text }) => (text && text.length < 400 && !/[<>{}=;\n]|,.*,/.test(text) && looksLikeWrongLayout(text) ? 0.85 : 0),
    },
    {
      id: 'encoding',
      name: { tr: 'Bozuk kodlama', en: 'Broken encoding' },
      keywords: ['encoding', 'kodlama', 'mojibake', 'srt', 'altyazı', 'utf-8', '1254'],
      detect: ({ text, files }) =>
        (text && detectEncodingIssue(text) ? 0.95 : 0) || (files?.some((f) => /\.(srt|sub|txt)$/i.test(f.name)) ? 0.45 : 0),
    },
    { id: 'ascii', name: { tr: 'Türkçe karakterleri kaldır', en: 'Remove Turkish letters' }, keywords: ['ascii', 'kaldır', 'remove'] },
  ],
  load: () => import('./Tool'),
});
