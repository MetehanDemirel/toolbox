import { Power } from 'lucide-react';
import { defineTool } from '@/lib/types';

export default defineTool({
  id: 'power-timer',
  category: 'system',
  icon: Power,
  name: { tr: 'Uyanık Tut & Kapatma Zamanlayıcı', en: 'Keep Awake & Shutdown Timer' },
  desc: { tr: 'Bilgisayarın uyumasını engelle; belirli süre sonra kapat veya yeniden başlat', en: 'Stop the PC from sleeping; shut down or restart after a delay' },
  keywords: ['keep awake', 'uyku', 'sleep', 'caffeine', 'shutdown', 'kapat', 'zamanlayıcı', 'timer', 'restart', 'amphetamine'],
  inputs: [],
  outputs: [],
  requires: ['native'],
  load: () => import('./Tool'),
});
