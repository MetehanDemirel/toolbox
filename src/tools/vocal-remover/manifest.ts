import { MicOff } from 'lucide-react';
import { defineTool } from '@/lib/types';

export default defineTool({
  id: 'vocal-remover',
  category: 'media',
  icon: MicOff,
  name: { tr: 'Vokal Silici (Karaoke)', en: 'Vocal Remover (Karaoke)' },
  desc: { tr: 'Şarkılardan vokali azalt, karaoke altyapısı çıkar', en: 'Reduce vocals in songs to make karaoke backing tracks' },
  keywords: ['vocal remover', 'vokal sil', 'karaoke', 'altyapı', 'instrumental', 'enstrümantal', 'stems'],
  inputs: ['audio', 'video'],
  outputs: ['audio'],
  load: () => import('./Tool'),
});
