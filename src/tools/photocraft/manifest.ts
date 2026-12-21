import { Image } from 'lucide-react';
import { defineTool } from '@/lib/types';

export default defineTool({
  id: 'photocraft',
  category: 'craft',
  icon: Image,
  name: { tr: 'PhotoCraft', en: 'PhotoCraft' },
  desc: { tr: 'Katmanlı fotoğraf düzenleyici: fırça, silgi, seçim, metin, şekil, ayarlar, karışım modları, AI arka plan silme', en: 'Layered photo editor: brush, eraser, selection, text, shapes, adjustments, blend modes, AI background removal' },
  keywords: ['photoshop', 'photo editor', 'fotoğraf düzenle', 'resim düzenle', 'katman', 'layers', 'brush', 'fırça', 'paint', 'çizim', 'gimp', 'photopea', 'collage', 'retouch', 'rötuş'],
  inputs: ['image'],
  outputs: ['image'],
  detect: ({ files }) => (files?.length === 1 && files[0].type.startsWith('image/') ? 0.55 : 0),
  load: () => import('./Tool'),
});
