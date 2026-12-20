import { ArrowLeftRight } from 'lucide-react';
import { defineTool } from '@/lib/types';
import { anyFile } from '@/lib/pipes';

export default defineTool({
  id: 'data-converter',
  category: 'data',
  icon: ArrowLeftRight,
  name: { tr: 'Veri Dönüştürücü', en: 'Data Converter' },
  desc: { tr: 'CSV ↔ TSV ↔ JSON ↔ YAML ↔ XML', en: 'CSV ↔ TSV ↔ JSON ↔ YAML ↔ XML' },
  keywords: ['csv', 'tsv', 'json', 'yaml', 'yml', 'xml', 'convert', 'dönüştür', 'excel'],
  inputs: ['text', 'json', 'table'],
  outputs: ['json', 'text', 'table'],
  detect: ({ text, files }) => {
    if (anyFile({ files }, (f) => /\.(csv|tsv|ya?ml|xml)$/i.test(f.name))) return 0.85;
    if (anyFile({ files }, (f) => /\.json$/i.test(f.name))) return 0.5;
    if (!text) return 0;
    const lines = text.trim().split('\n');
    if (lines.length > 1 && lines.every((l) => l.split(',').length === lines[0].split(',').length && l.includes(','))) return 0.85;
    if (lines.length > 1 && lines[0].includes('\t')) return 0.8;
    if (/^<\?xml|^<\w+[\s>]/.test(text.trim())) return 0.6;
    if (/^[\w-]+:\s.+$/m.test(text) && lines.length > 1) return 0.5;
    if (/^[[{]/.test(text.trim())) return 0.45;
    return 0;
  },
  load: () => import('./Tool'),
});
