import { Camera } from 'lucide-react';
import { defineTool } from '@/lib/types';

export default defineTool({
  id: 'screenshot',
  category: 'system',
  icon: Camera,
  name: { tr: 'Ekran Görüntüsü & Not', en: 'Screenshot & Annotate' },
  desc: { tr: 'Ekranı yakala (Ctrl+Shift+S); ok, kutu, yazı, adım no ve sansür ekle', en: 'Capture the screen (Ctrl+Shift+S); add arrows, boxes, text, steps and blur' },
  keywords: ['screenshot', 'ekran görüntüsü', 'snip', 'annotate', 'işaretle', 'ok', 'arrow', 'lightshot', 'greenshot', 'sharex'],
  inputs: ['image'],
  outputs: ['image'],
  load: () => import('./Tool'),
});
