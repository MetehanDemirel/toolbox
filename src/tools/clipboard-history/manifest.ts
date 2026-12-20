import { ClipboardList } from 'lucide-react';
import { defineTool } from '@/lib/types';

export default defineTool({
  id: 'clipboard-history',
  category: 'system',
  icon: ClipboardList,
  name: { tr: 'Pano Geçmişi', en: 'Clipboard History' },
  desc: { tr: 'Kopyaladıklarını geri getir, sabitle (isteğe bağlı, Alt+Shift+V)', en: 'Bring back earlier copies and pin favourites (opt-in, Alt+Shift+V)' },
  keywords: ['clipboard', 'pano', 'kopyala', 'copy history', 'ditto', 'win+v', 'yapıştır'],
  inputs: [],
  outputs: ['text'],
  requires: ['native'],
  load: () => import('./Tool'),
});
