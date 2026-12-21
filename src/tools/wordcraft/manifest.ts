import { FileText } from 'lucide-react';
import { defineTool } from '@/lib/types';

export default defineTool({
  id: 'wordcraft',
  category: 'craft',
  icon: FileText,
  name: { tr: 'WordCraft', en: 'WordCraft' },
  desc: { tr: 'Kelime işlemci: zengin metin, tablo, görsel; Word (.docx), PDF, Markdown olarak kaydet', en: 'Word processor: rich text, tables, images; save as Word (.docx), PDF or Markdown' },
  keywords: ['word', 'docx', 'belge', 'document', 'kelime işlemci', 'word processor', 'yazı', 'dilekçe', 'mektup', 'letter', 'rapor', 'report', 'ödev', 'writer', 'office'],
  inputs: ['text', 'files'],
  outputs: [],
  detect: ({ files }) => (files?.some((f) => /\.docx$/i.test(f.name)) ? 0.9 : 0),
  load: () => import('./Tool'),
});
