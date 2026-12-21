import { Map } from 'lucide-react';
import { defineTool } from '@/lib/types';
import { parseLatLon } from './core';

export default defineTool({
  id: 'offline-map',
  category: 'daily',
  icon: Map,
  name: { tr: 'Harita & Rota', en: 'Maps & Routes' },
  desc: { tr: 'Dünya haritası, adres arama, araç/bisiklet/yürüyüş rotası; bölgeleri çevrimdışı indir', en: 'World map, address search, car/bike/walking routes; download regions for offline use' },
  keywords: ['map', 'harita', 'offline map', 'route', 'rota', 'yol tarifi', 'directions', 'navigasyon', 'navigation', 'yolculuk', 'trip', 'seyahat', 'travel', 'gpx', 'mesafe', 'yakıt', 'distance', 'adres', 'address', 'konum', 'location'],
  inputs: ['text'],
  outputs: ['text'],
  detect: ({ text }) => (text && text.length < 60 && parseLatLon(text) ? 0.7 : 0),
  load: () => import('./Tool'),
});
