import { Regex } from 'lucide-react';
import { defineTool } from '@/lib/types';

export default defineTool({
  id: 'regex-lab',
  category: 'developer',
  icon: Regex,
  name: { tr: 'Regex Laboratuvarı', en: 'Regex Lab' },
  desc: { tr: 'Düzenli ifadeleri canlı test et, açıklamasını gör, değiştir', en: 'Test regular expressions live, see an explanation, replace' },
  keywords: ['regex', 'regexp', 'düzenli ifade', 'pattern', 'match', 'eşleşme', 'replace'],
  inputs: ['text'],
  outputs: ['text'],
  detect: ({ text }) => {
    const t = text?.trim() ?? '';
    return /^\/.+\/[dgimsuyv]*$/.test(t) || (t.length < 200 && /(\\[dwsb]|\[[^\]]+\][+*?]|\(\?[:=!<])/.test(t)) ? 0.85 : 0;
  },
  load: () => import('./Tool'),
});
