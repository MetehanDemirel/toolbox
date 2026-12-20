import { Film } from 'lucide-react';
import { defineTool } from '@/lib/types';

export default defineTool({
  id: 'video-to-gif',
  category: 'media',
  icon: Film,
  name: { tr: 'Videodan GIF', en: 'Video → GIF' },
  desc: { tr: 'Videonun bir bölümünü yüksek kaliteli GIF veya animasyonlu WebP’ye çevir', en: 'Turn part of a video into a high-quality GIF or animated WebP' },
  keywords: ['gif', 'video to gif', 'videodan gif', 'webp', 'animation', 'animasyon', 'meme'],
  inputs: ['video'],
  outputs: ['image'],
  load: () => import('./Tool'),
});
