import { ListChecks } from 'lucide-react';
import { defineTool } from '@/lib/types';

export default defineTool({
  id: 'checklists',
  category: 'daily',
  icon: ListChecks,
  name: { tr: 'Kontrol Listeleri', en: 'Checklists' },
  desc: { tr: 'Alışveriş, bavul, taşınma listeleri; hazır şablonlar, otomatik kayıt', en: 'Shopping, packing, moving lists; templates, autosaved' },
  keywords: ['liste', 'list', 'checklist', 'alışveriş', 'shopping', 'bavul', 'packing', 'yapılacaklar', 'todo', 'taşınma'],
  inputs: ['text'],
  outputs: ['text'],
  load: () => import('./Tool'),
});
