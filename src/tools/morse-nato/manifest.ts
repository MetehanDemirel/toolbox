import { Radio } from 'lucide-react';
import { defineTool } from '@/lib/types';
import { looksLikeMorse } from './core';

export default defineTool({
  id: 'morse-nato',
  category: 'text',
  icon: Radio,
  name: { tr: 'Mors & Kodlu Alfabe', en: 'Morse & NATO' },
  desc: { tr: 'Mors kodu çevir ve çal; NATO ve Türkçe kodlu kodlama', en: 'Translate and play Morse; NATO and Turkish spelling alphabets' },
  keywords: ['morse', 'mors', 'nato', 'alfabe', 'spelling', 'kodlu', 'adana bolu', 'phonetic'],
  inputs: ['text'],
  outputs: ['text'],
  sections: [
    { id: 'morse', name: { tr: 'Mors kodu', en: 'Morse code' }, keywords: ['morse', 'mors'], detect: ({ text }) => (text && looksLikeMorse(text) ? 0.95 : 0) },
    { id: 'spelling', name: { tr: 'Kodlu kodlama', en: 'Spelling alphabet' }, keywords: ['nato', 'adana', 'bolu', 'kodla', 'spell'] },
  ],
  load: () => import('./Tool'),
});
