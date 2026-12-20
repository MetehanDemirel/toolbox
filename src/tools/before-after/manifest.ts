import { SplitSquareHorizontal } from 'lucide-react';
import { defineTool } from '@/lib/types';

export default defineTool({
  id: 'before-after',
  category: 'image',
  icon: SplitSquareHorizontal,
  name: { tr: 'Önce / Sonra Karşılaştır', en: 'Before / After' },
  desc: { tr: 'İki görseli kaydırıcı, yan yana veya fark modunda karşılaştır', en: 'Compare two images with a slider, side by side or as a difference map' },
  keywords: ['before after', 'önce sonra', 'compare', 'karşılaştır', 'diff', 'fark', 'slider'],
  inputs: ['image'],
  outputs: ['image'],
  detect: ({ files }) => (files?.length === 2 && files.every((f) => f.type.startsWith('image/')) ? 0.7 : 0),
  load: () => import('./Tool'),
});
