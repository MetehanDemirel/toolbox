import { Smartphone } from 'lucide-react';
import { defineTool } from '@/lib/types';

export default defineTool({
  id: 'device-mockups',
  category: 'design',
  icon: Smartphone,
  name: { tr: 'Cihaz Maketi', en: 'Device Mockups' },
  desc: { tr: 'Ekran görüntüsünü telefon, tablet, laptop veya tarayıcı çerçevesine yerleştir', en: 'Place a screenshot in a phone, tablet, laptop or browser frame' },
  keywords: ['mockup', 'maket', 'device', 'cihaz', 'iphone', 'macbook', 'frame', 'çerçeve', 'app store'],
  inputs: ['image'],
  outputs: ['image'],
  load: () => import('./Tool'),
});
