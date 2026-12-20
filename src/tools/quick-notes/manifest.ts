import { NotebookPen } from 'lucide-react';
import { defineTool } from '@/lib/types';

export default defineTool({
  id: 'quick-notes',
  category: 'daily',
  icon: NotebookPen,
  name: { tr: 'Hızlı Notlar', en: 'Quick Notes' },
  desc: { tr: 'Markdown notlar; otomatik kaydedilir, tüm pencerelerde aynı', en: 'Markdown notes; autosaved and shared across windows' },
  keywords: ['not', 'note', 'notes', 'notepad', 'defter', 'markdown', 'yapılacak', 'memo'],
  inputs: ['text'],
  outputs: ['text'],
  load: () => import('./Tool'),
});
