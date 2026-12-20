import { Monitor } from 'lucide-react';
import { defineTool } from '@/lib/types';

export default defineTool({
  id: 'screen-calc',
  category: 'math',
  icon: Monitor,
  name: { tr: 'Ekran & En-Boy', en: 'Screen & Aspect' },
  desc: { tr: 'PPI, en-boy oranı, fiziksel boyut, ideal izleme mesafesi, orantılı boyutlandırma', en: 'PPI, aspect ratio, physical size, viewing distance, proportional resize' },
  keywords: ['ppi', 'dpi', 'aspect ratio', 'en boy', 'monitor', 'ekran', 'inç', 'resolution', 'çözünürlük', '16:9'],
  inputs: ['text'],
  outputs: [],
  detect: ({ text }) => (text && /^\s*\d{3,5}\s*[x×]\s*\d{3,5}\s*$/i.test(text) ? 0.8 : 0),
  load: () => import('./Tool'),
});
