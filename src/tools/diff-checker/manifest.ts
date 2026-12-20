import { GitCompareArrows } from 'lucide-react';
import { defineTool } from '@/lib/types';

export default defineTool({
  id: 'diff-checker',
  category: 'text',
  icon: GitCompareArrows,
  name: { tr: 'Metin Karşılaştır', en: 'Diff Checker' },
  desc: { tr: 'İki metin arasındaki farkları satır, kelime veya harf düzeyinde göster', en: 'Show differences by line, word or character' },
  keywords: ['diff', 'compare', 'karşılaştır', 'fark', 'difference', 'değişiklik', 'patch'],
  inputs: ['text', 'json'],
  outputs: ['text'],
  load: () => import('./Tool'),
});
