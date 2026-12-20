import { RectangleHorizontal } from 'lucide-react';
import { defineTool } from '@/lib/types';

export default defineTool({
  id: 'og-card',
  category: 'design',
  icon: RectangleHorizontal,
  name: { tr: 'Paylaşım Kartı (OG)', en: 'Social Card (OG)' },
  desc: { tr: 'Bağlantı önizlemeleri için 1200×630 görsel ve meta etiketleri', en: '1200×630 link-preview images and the meta tags' },
  keywords: ['og image', 'open graph', 'social card', 'twitter card', 'paylaşım', 'önizleme', 'meta', 'thumbnail', 'blog'],
  inputs: [],
  outputs: ['image'],
  load: () => import('./Tool'),
});
