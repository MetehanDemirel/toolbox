import { Map } from 'lucide-react';
import { defineTool } from '@/lib/types';

export default defineTool({
  id: 'offline-map',
  category: 'daily',
  icon: Map,
  name: { tr: 'Çevrimdışı Harita & Yolculuk', en: 'Offline Map & Trip Planner' },
  desc: { tr: 'Çevrimdışı harita dosyası aç; durak ekle, mesafe ve yakıt masrafı hesapla, GPX al', en: 'Open an offline map file; add stops, estimate distance and fuel cost, export GPX' },
  keywords: ['map', 'harita', 'offline map', 'route', 'rota', 'yolculuk', 'trip', 'seyahat', 'travel', 'gpx', 'mesafe', 'yakıt', 'distance', 'pmtiles'],
  inputs: ['files'],
  outputs: ['text'],
  detect: ({ files }) => (files?.some((f) => /\.pmtiles$/i.test(f.name)) ? 0.95 : 0),
  load: () => import('./Tool'),
});
