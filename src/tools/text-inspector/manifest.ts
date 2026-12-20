import { ScanText } from 'lucide-react';
import { defineTool } from '@/lib/types';

export default defineTool({
  id: 'text-inspector',
  category: 'text',
  icon: ScanText,
  name: { tr: 'Metin Analizi', en: 'Text Inspector' },
  desc: { tr: 'Karakter, kelime, okuma süresi ve sıklık', en: 'Characters, words, reading time and frequency' },
  keywords: ['count', 'word', 'character', 'sayaç', 'kelime', 'karakter', 'reading', 'okuma', 'frequency', 'sıklık'],
  inputs: ['text'],
  outputs: ['text'],
  detect: ({ text }) => (text && text.trim().split(/\s+/).length > 12 && /\p{L}{3}/u.test(text) ? 0.35 : 0),
  load: () => import('./Tool'),
});
