import { FileImage } from 'lucide-react';
import { defineTool } from '@/lib/types';

export default defineTool({
  id: 'pdf-images',
  category: 'pdf',
  icon: FileImage,
  name: { tr: 'PDF ↔ Görsel', en: 'PDF ↔ Images' },
  desc: { tr: 'Fotoğrafları/taramaları PDF yap; PDF sayfalarını JPG/PNG’ye çevir', en: 'Turn photos and scans into a PDF; export PDF pages as JPG/PNG' },
  keywords: ['jpg to pdf', 'image to pdf', 'görsel pdf', 'resimden pdf', 'pdf to jpg', 'pdf to png', 'pdf görsel', 'scan', 'tarama'],
  inputs: ['image', 'pdf'],
  outputs: ['pdf', 'image'],
  sections: [
    { id: 'to-pdf', name: { tr: 'Görsel → PDF', en: 'Images → PDF' }, detect: ({ files }) => ((files?.length ?? 0) > 1 && files!.every((f) => f.type.startsWith('image/')) ? 0.6 : 0) },
    { id: 'to-images', name: { tr: 'PDF → Görsel', en: 'PDF → Images' }, keywords: ['pdf to jpg', 'pdf jpg'] },
  ],
  load: () => import('./Tool'),
});
