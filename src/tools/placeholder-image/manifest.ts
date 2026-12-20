import { ImagePlus } from 'lucide-react';
import { defineTool } from '@/lib/types';

export default defineTool({
  id: 'placeholder-image',
  category: 'design',
  icon: ImagePlus,
  name: { tr: 'Yer Tutucu Görsel', en: 'Placeholder Image' },
  desc: { tr: 'İstenen boyut ve renkte boş görsel; PNG, JPG, WebP, SVG', en: 'Blank images at any size and colour; PNG, JPG, WebP, SVG' },
  keywords: ['placeholder', 'yer tutucu', 'dummy image', 'boş görsel', 'mockup', 'size'],
  inputs: [],
  outputs: ['image'],
  load: () => import('./Tool'),
});
