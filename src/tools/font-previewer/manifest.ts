import { Type } from 'lucide-react';
import { defineTool } from '@/lib/types';

export default defineTool({
  id: 'font-previewer',
  category: 'design',
  icon: Type,
  name: { tr: 'Font Önizleyici', en: 'Font Previewer' },
  desc: { tr: 'Yüklü fontları ve font dosyalarını kendi metninle karşılaştır', en: 'Compare installed fonts and font files with your own text' },
  keywords: ['font', 'yazı tipi', 'typeface', 'ttf', 'otf', 'woff', 'typography', 'tipografi'],
  inputs: ['files'],
  outputs: [],
  detect: ({ files }) => (files?.some((f) => /\.(ttf|otf|woff2?)$/i.test(f.name)) ? 0.95 : 0),
  load: () => import('./Tool'),
});
