import { Clapperboard } from 'lucide-react';
import { defineTool } from '@/lib/types';

export default defineTool({
  id: 'video-edit',
  category: 'media',
  icon: Clapperboard,
  name: { tr: 'Video Birleştir & Hız', en: 'Video Join & Speed' },
  desc: { tr: 'Klipleri birleştir; hızlandır/yavaşlat, döndür, sesi kaldır, tersten oynat', en: 'Join clips; speed up or slow down, rotate, mute, reverse' },
  keywords: ['merge video', 'video birleştir', 'join', 'concat', 'speed', 'hızlandır', 'yavaşlat', 'slow motion', 'timelapse', 'rotate', 'döndür', 'mute', 'sessiz', 'reverse'],
  inputs: ['video'],
  outputs: ['video'],
  sections: [
    { id: 'merge', name: { tr: 'Birleştir', en: 'Join' }, detect: ({ files }) => ((files?.length ?? 0) > 1 && files!.every((f) => f.type.startsWith('video/')) ? 0.8 : 0) },
    { id: 'speed', name: { tr: 'Hız, döndür, sessiz', en: 'Speed, rotate, mute' } },
  ],
  load: () => import('./Tool'),
});
