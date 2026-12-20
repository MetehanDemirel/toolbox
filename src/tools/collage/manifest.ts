import { LayoutGrid } from 'lucide-react';
import { defineTool } from '@/lib/types';

export default defineTool({
  id: 'collage',
  category: 'image',
  icon: LayoutGrid,
  name: { tr: 'Kolaj & Bölme', en: 'Collage & Split' },
  desc: { tr: 'Fotoğraf kolajı; panoramayı Instagram kaydırmalı gönderi için böl', en: 'Photo collages; split a panorama into an Instagram carousel or grid' },
  keywords: ['collage', 'kolaj', 'grid', 'ızgara', 'split', 'böl', 'instagram', 'carousel', 'panorama', 'puzzle'],
  inputs: ['image'],
  outputs: ['image'],
  sections: [
    { id: 'grid', name: { tr: 'Kolaj', en: 'Collage' }, detect: ({ files }) => ((files?.length ?? 0) >= 3 && files!.every((f) => f.type.startsWith('image/')) ? 0.5 : 0) },
    { id: 'split', name: { tr: 'Instagram bölme', en: 'Instagram split' }, keywords: ['carousel', 'grid split', 'panorama'] },
  ],
  load: () => import('./Tool'),
});
