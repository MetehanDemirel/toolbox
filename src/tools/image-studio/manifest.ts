import { ImageIcon } from 'lucide-react';
import { defineTool } from '@/lib/types';

const isImg = (f: File) => f.type.startsWith('image/') || /\.(heic|heif)$/i.test(f.name);

export default defineTool({
  id: 'image-studio',
  category: 'image',
  icon: ImageIcon,
  name: { tr: 'Görsel Stüdyosu', en: 'Image Studio' },
  desc: { tr: 'Kırp, döndür, boyutlandır, ayarla, dönüştür; sosyal medya boyutları', en: 'Crop, rotate, resize, adjust, convert; social media sizes' },
  keywords: ['image', 'görsel', 'resim', 'fotoğraf', 'crop', 'kırp', 'resize', 'boyutlandır', 'rotate', 'döndür', 'convert', 'webp', 'avif', 'jpg', 'png'],
  inputs: ['image'],
  outputs: ['image'],
  sections: [
    { id: 'edit', name: { tr: 'Düzenle', en: 'Edit' }, keywords: ['crop', 'kırp', 'rotate', 'resize', 'flip', 'parlaklık'], detect: ({ files }) => (files?.length === 1 && isImg(files[0]) ? 0.6 : 0) },
    { id: 'social', name: { tr: 'Sosyal medya boyutları', en: 'Social sizes' }, keywords: ['instagram', 'story', 'youtube thumbnail', 'kapak', 'twitter', 'linkedin', 'profil'] },
  ],
  load: () => import('./Tool'),
});
