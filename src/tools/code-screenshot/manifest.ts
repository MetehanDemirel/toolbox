import { FileCode2 } from 'lucide-react';
import { defineTool } from '@/lib/types';

export default defineTool({
  id: 'code-screenshot',
  category: 'developer',
  icon: FileCode2,
  name: { tr: 'Kod Görseli', en: 'Code Screenshot' },
  desc: { tr: 'Kodu renklendirilmiş, paylaşılabilir bir görsele dönüştür', en: 'Turn code into a highlighted, shareable image' },
  keywords: ['code screenshot', 'kod görseli', 'carbon', 'ray.so', 'syntax highlight', 'shiki', 'snippet'],
  inputs: ['text'],
  outputs: ['image'],
  load: () => import('./Tool'),
});
