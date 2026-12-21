import { Film } from 'lucide-react';
import { defineTool } from '@/lib/types';

export default defineTool({
  id: 'filmcraft',
  category: 'craft',
  icon: Film,
  name: { tr: 'FilmCraft', en: 'FilmCraft' },
  desc: { tr: 'Video düzenleyici: çok izli zaman çizelgesi, kes/böl, geçişler, başlık ve altyazı, resim içinde resim; MP4 dışa aktar', en: 'Video editor: multi-track timeline, trim/split, fades, titles and subtitles, picture-in-picture; export MP4' },
  keywords: ['premiere', 'video editor', 'video düzenle', 'montaj', 'kurgu', 'timeline', 'zaman çizelgesi', 'kes', 'cut', 'trim', 'altyazı', 'subtitle', 'title', 'reels', 'tiktok', 'youtube', 'capcut', 'davinci'],
  inputs: ['video', 'audio', 'image'],
  outputs: [],
  detect: ({ files }) => (files && files.length > 1 && files.some((f) => f.type.startsWith('video/')) ? 0.6 : 0),
  load: () => import('./Tool'),
});
