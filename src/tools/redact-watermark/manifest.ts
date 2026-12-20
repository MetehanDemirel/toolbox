import { EyeOff } from 'lucide-react';
import { defineTool } from '@/lib/types';

export default defineTool({
  id: 'redact-watermark',
  category: 'image',
  icon: EyeOff,
  name: { tr: 'Sansürle & Filigran', en: 'Redact & Watermark' },
  desc: { tr: 'Ekran görüntüsünde bilgileri pikselleştir/kapat; toplu filigran ekle', en: 'Pixelate or black out details in screenshots; batch watermarking' },
  keywords: ['redact', 'sansür', 'blur', 'bulanık', 'pixelate', 'piksel', 'watermark', 'filigran', 'gizle', 'logo'],
  inputs: ['image'],
  outputs: ['image'],
  sections: [
    { id: 'redact', name: { tr: 'Sansürle', en: 'Redact' }, keywords: ['blur', 'pixelate', 'mask', 'kapat'] },
    { id: 'watermark', name: { tr: 'Filigran', en: 'Watermark' }, keywords: ['watermark', 'logo', 'copyright', 'telif'] },
  ],
  load: () => import('./Tool'),
});
