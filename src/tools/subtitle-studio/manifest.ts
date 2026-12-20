import { Captions } from 'lucide-react';
import { defineTool } from '@/lib/types';

export default defineTool({
  id: 'subtitle-studio',
  category: 'media',
  icon: Captions,
  name: { tr: 'Altyazı Stüdyosu', en: 'Subtitle Studio' },
  desc: { tr: 'SRT/VTT düzenle, kaydır, FPS’e uyarla, Türkçe karakter düzelt, videoya göm', en: 'Edit, shift and re-time SRT/VTT; fix encodings; burn into video' },
  keywords: ['subtitle', 'altyazı', 'srt', 'vtt', 'sync', 'senkron', 'kaydır', 'fps', 'burn', 'göm', 'türkçe karakter'],
  inputs: ['text', 'video', 'files'],
  outputs: ['text', 'video'],
  detect: ({ files, text }) => (files?.some((f) => /\.(srt|vtt)$/i.test(f.name)) ? 0.95 : text && /^\d+\s*\n\d{2}:\d{2}:\d{2},\d{3} -->/.test(text.trim()) ? 0.9 : 0),
  load: () => import('./Tool'),
});
