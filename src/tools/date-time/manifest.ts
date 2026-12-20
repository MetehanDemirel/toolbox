import { CalendarDays } from 'lucide-react';
import { defineTool } from '@/lib/types';

export default defineTool({
  id: 'date-time',
  category: 'math',
  icon: CalendarDays,
  name: { tr: 'Tarih & Saat', en: 'Date & Time' },
  desc: { tr: 'Tarih farkı, iş günü (TR tatilleri), tarih ekle, yaş, dünya saatleri', en: 'Date difference, working days (TR holidays), add dates, age, world clock' },
  keywords: ['date', 'tarih', 'gün', 'fark', 'iş günü', 'workday', 'yaş', 'age', 'saat dilimi', 'timezone', 'tatil', 'holiday', 'bayram'],
  inputs: ['text'],
  outputs: ['text'],
  sections: [
    { id: 'diff', name: { tr: 'Tarih farkı', en: 'Difference' }, keywords: ['fark', 'difference', 'arası', 'between'] },
    { id: 'add', name: { tr: 'Tarih ekle', en: 'Add / subtract' }, keywords: ['ekle', 'add', 'sonra', 'later', 'vade'] },
    { id: 'age', name: { tr: 'Yaş', en: 'Age' }, keywords: ['yaş', 'age', 'doğum', 'birthday'] },
    { id: 'holidays', name: { tr: 'Resmi tatiller', en: 'Public holidays' }, keywords: ['tatil', 'bayram', 'holiday'] },
    { id: 'zones', name: { tr: 'Dünya saatleri', en: 'World clock' }, keywords: ['saat dilimi', 'timezone', 'world clock', 'toplantı', 'meeting'] },
  ],
  load: () => import('./Tool'),
});
