import { ListOrdered } from 'lucide-react';
import { defineTool } from '@/lib/types';

export default defineTool({
  id: 'line-toolkit',
  category: 'text',
  icon: ListOrdered,
  name: { tr: 'Satır Araçları', en: 'Line Toolkit' },
  desc: { tr: 'Sırala, tekrarları sil, karıştır, numarala, bul-değiştir', en: 'Sort, dedupe, shuffle, number, find & replace' },
  keywords: ['sort', 'sırala', 'unique', 'tekrar', 'duplicate', 'shuffle', 'karıştır', 'replace', 'değiştir', 'bul', 'find', 'clean', 'temizle', 'boşluk', 'lines', 'satır'],
  inputs: ['text', 'table'],
  outputs: ['text'],
  detect: ({ text }) => (text && text.split('\n').length >= 4 ? 0.4 : 0),
  load: () => import('./Tool'),
});
