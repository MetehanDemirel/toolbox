import { Laugh } from 'lucide-react';
import { defineTool } from '@/lib/types';

export default defineTool({
  id: 'meme',
  category: 'image',
  icon: Laugh,
  name: { tr: 'Caps & Meme Yapıcı', en: 'Meme Maker' },
  desc: { tr: 'Görsele klasik üst/alt yazı veya beyaz başlık bandı ekle', en: 'Classic top/bottom text or a white caption bar' },
  keywords: ['meme', 'caps', 'capsle', 'caption', 'yazı ekle', 'impact', 'mizah'],
  inputs: ['image'],
  outputs: ['image'],
  load: () => import('./Tool'),
});
