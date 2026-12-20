import { FileText } from 'lucide-react';
import { defineTool } from '@/lib/types';

const MD_HINTS = /^(#{1,6} |\s*[-*] |\s*\d+\. |> |```)|\[[^\]]+\]\([^)]+\)|\*\*[^*]+\*\*/m;

export default defineTool({
  id: 'markdown-studio',
  category: 'text',
  icon: FileText,
  name: { tr: 'Markdown Stüdyosu', en: 'Markdown Studio' },
  desc: { tr: 'Canlı önizleme, HTML dışa aktarma, tablo ve kutu çizimi', en: 'Live preview, HTML export, tables and box drawing' },
  keywords: ['markdown', 'md', 'html', 'preview', 'önizleme', 'editor', 'readme'],
  inputs: ['text', 'table'],
  outputs: ['text'],
  sections: [
    { id: 'editor', name: { tr: 'Editör', en: 'Editor' }, keywords: ['markdown', 'md', 'html', 'readme'] },
    {
      id: 'table',
      name: { tr: 'Tablo & Kutu Çizimi', en: 'Tables & Box Drawing' },
      keywords: ['table', 'tablo', 'ascii', 'box', 'kutu', 'markdown table'],
    },
  ],
  detect: ({ text, files }) => {
    if (files?.some((f) => /\.(md|markdown)$/i.test(f.name))) return 0.9;
    return text && MD_HINTS.test(text) ? 0.55 : 0;
  },
  load: () => import('./Tool'),
});
