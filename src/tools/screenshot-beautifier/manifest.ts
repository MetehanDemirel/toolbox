import { AppWindow } from 'lucide-react';
import { defineTool } from '@/lib/types';

export default defineTool({
  id: 'screenshot-beautifier',
  category: 'image',
  icon: AppWindow,
  name: { tr: 'Ekran Görüntüsü Güzelleştirici', en: 'Screenshot Beautifier' },
  desc: { tr: 'Gradyan arka plan, pencere çerçevesi, gölge ve köşe; paylaşmaya hazır', en: 'Gradient background, window frame, shadow and corners; ready to share' },
  keywords: ['screenshot', 'ekran görüntüsü', 'beautify', 'mockup', 'frame', 'çerçeve', 'shadow', 'gölge', 'tweet'],
  inputs: ['image'],
  outputs: ['image'],
  load: () => import('./Tool'),
});
