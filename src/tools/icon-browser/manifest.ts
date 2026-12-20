import { Shapes } from 'lucide-react';
import { defineTool } from '@/lib/types';

export default defineTool({
  id: 'icon-browser',
  category: 'design',
  icon: Shapes,
  name: { tr: 'Simge Kütüphanesi', en: 'Icon Library' },
  desc: { tr: '2.500+ açık kaynak simge; SVG, PNG ve React olarak kopyala', en: '2,500+ open-source icons; copy as SVG, PNG or React' },
  keywords: ['icon', 'simge', 'ikon', 'lucide', 'svg icons', 'feather'],
  inputs: [],
  outputs: ['text', 'image'],
  load: () => import('./Tool'),
});
