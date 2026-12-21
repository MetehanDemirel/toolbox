import { Presentation } from 'lucide-react';
import { defineTool } from '@/lib/types';

export default defineTool({
  id: 'deckcraft',
  category: 'craft',
  icon: Presentation,
  name: { tr: 'DeckCraft', en: 'DeckCraft' },
  desc: { tr: 'Sunum hazırlayıcı: temalar, düzenler, metin/görsel/şekil, sunum modu; PowerPoint (.pptx) ve PDF kaydet', en: 'Presentation maker: themes, layouts, text/images/shapes, present mode; save PowerPoint (.pptx) and PDF' },
  keywords: ['powerpoint', 'pptx', 'sunum', 'presentation', 'slayt', 'slide', 'keynote', 'google slides', 'deck', 'pitch', 'ödev sunumu'],
  inputs: ['image', 'text'],
  outputs: [],
  load: () => import('./Tool'),
});
