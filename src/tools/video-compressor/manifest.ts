import { Minimize2 } from 'lucide-react';
import { defineTool } from '@/lib/types';

export default defineTool({
  id: 'video-compressor',
  category: 'media',
  icon: Minimize2,
  name: { tr: 'Video Sıkıştırıcı', en: 'Video Compressor' },
  desc: { tr: 'Videoyu WhatsApp, Discord veya e-posta sınırına sığdır; MP4’e çevir', en: 'Fit videos under WhatsApp, Discord or email limits; convert to MP4' },
  keywords: ['compress video', 'video sıkıştır', 'video küçült', 'mp4', 'whatsapp', 'discord', 'convert', 'dönüştür', 'mov to mp4', 'mkv', 'avi', 'h264'],
  inputs: ['video'],
  outputs: ['video'],
  detect: ({ files }) => (files?.length === 1 && /\.(mov|mkv|avi|wmv)$/i.test(files[0].name) ? 0.6 : 0),
  load: () => import('./Tool'),
});
