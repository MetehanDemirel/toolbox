import { Gift } from 'lucide-react';
import { defineTool } from '@/lib/types';

export default defineTool({
  id: 'giveaway',
  category: 'daily',
  icon: Gift,
  name: { tr: 'Çekiliş Yap', en: 'Giveaway Picker' },
  desc: { tr: 'Instagram/YouTube yorumlarından kurallara göre kazanan ve yedek seç', en: 'Pick winners and backups from Instagram/YouTube comments by rules' },
  keywords: ['çekiliş', 'giveaway', 'kura', 'kazanan', 'winner', 'instagram', 'youtube', 'yorum', 'raffle', 'random'],
  inputs: ['text'],
  outputs: ['text'],
  load: () => import('./Tool'),
});
