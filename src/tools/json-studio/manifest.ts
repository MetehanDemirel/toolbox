import { Braces } from 'lucide-react';
import { defineTool } from '@/lib/types';
import { anyFile } from '@/lib/pipes';

export default defineTool({
  id: 'json-studio',
  category: 'data',
  icon: Braces,
  name: { tr: 'JSON Stüdyosu', en: 'JSON Studio' },
  desc: { tr: 'Biçimlendir, doğrula, ağaçta gez, JSONPath ile sorgula', en: 'Format, validate, browse as a tree, query with JSONPath' },
  keywords: ['json', 'format', 'beautify', 'minify', 'validate', 'jsonpath', 'tree', 'biçimlendir', 'doğrula'],
  inputs: ['text', 'json'],
  outputs: ['json', 'text'],
  detect: ({ text, files }) => {
    if (anyFile({ files }, (f) => f.name.toLowerCase().endsWith('.json'))) return 0.9;
    const s = text?.trim();
    if (!s || !/^[[{]/.test(s)) return 0;
    try {
      JSON.parse(s);
      return 0.9;
    } catch {
      return 0.4;
    }
  },
  load: () => import('./Tool'),
});
