import { Layers } from 'lucide-react';
import { defineTool } from '@/lib/types';

const heic = (f: File) => /\.(heic|heif)$/i.test(f.name) || /image\/hei[cf]/.test(f.type);

export default defineTool({
  id: 'batch-optimizer',
  category: 'image',
  icon: Layers,
  name: { tr: 'Toplu Görsel Sıkıştırıcı', en: 'Batch Image Optimiser' },
  desc: { tr: 'Çok sayıda görseli küçült ve dönüştür (WebP, AVIF, JPG); HEIC → JPG; ZIP', en: 'Shrink and convert many images (WebP, AVIF, JPG); HEIC → JPG; ZIP' },
  keywords: ['compress', 'sıkıştır', 'optimize', 'küçült', 'batch', 'toplu', 'webp', 'avif', 'tinypng', 'squoosh'],
  inputs: ['image', 'files'],
  outputs: ['image'],
  sections: [
    { id: 'optimize', name: { tr: 'Sıkıştır', en: 'Optimise' }, detect: ({ files }) => ((files?.length ?? 0) > 1 && files!.every((f) => f.type.startsWith('image/')) ? 0.8 : 0) },
    { id: 'heic', name: { tr: 'HEIC → JPG', en: 'HEIC → JPG' }, keywords: ['heic', 'heif', 'iphone', 'jpg'], detect: ({ files }) => (files?.some(heic) ? 0.95 : 0) },
  ],
  load: () => import('./Tool'),
});
