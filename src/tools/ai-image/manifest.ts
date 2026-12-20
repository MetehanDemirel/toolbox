import { Sparkles } from 'lucide-react';
import { defineTool } from '@/lib/types';

export default defineTool({
  id: 'ai-image',
  category: 'image',
  icon: Sparkles,
  name: { tr: 'Yapay Zekâ Görsel', en: 'AI Image Tools' },
  desc: { tr: 'Arka plan sil, 2× büyüt, yüzleri bulanıklaştır, nesne sil — cihazda çalışır', en: 'Remove backgrounds, upscale 2×, blur faces, erase objects — on device' },
  keywords: ['ai', 'yapay zeka', 'remove background', 'arka plan sil', 'upscale', 'büyüt', 'face blur', 'yüz bulanıklaştır', 'object eraser', 'nesne sil', 'inpaint', 'remove.bg'],
  inputs: ['image'],
  outputs: ['image'],
  sections: [
    { id: 'remove-bg', name: { tr: 'Arka plan sil', en: 'Remove background' }, keywords: ['remove.bg', 'transparent', 'saydam', 'dekupe'] },
    { id: 'upscale', name: { tr: 'Büyüt (2×)', en: 'Upscale (2×)' }, keywords: ['upscaler', 'super resolution', 'çözünürlük artır', 'netleştir'] },
    { id: 'faces', name: { tr: 'Yüzleri gizle', en: 'Blur faces' }, keywords: ['face blur', 'anonymize', 'kvkk', 'privacy'] },
    { id: 'erase', name: { tr: 'Nesne sil', en: 'Erase objects' }, keywords: ['inpaint', 'cleanup', 'magic eraser', 'leke'] },
  ],
  load: () => import('./Tool'),
});
