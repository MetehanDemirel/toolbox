import { ChartColumn } from 'lucide-react';
import { defineTool } from '@/lib/types';

export default defineTool({
  id: 'statistics',
  category: 'math',
  icon: ChartColumn,
  name: { tr: 'İstatistik Özeti', en: 'Statistics' },
  desc: { tr: 'Ortalama, medyan, mod, standart sapma, çeyrekler, aykırı değerler, histogram', en: 'Mean, median, mode, std dev, quartiles, outliers, histogram' },
  keywords: ['statistics', 'istatistik', 'ortalama', 'mean', 'average', 'median', 'medyan', 'std', 'sapma', 'variance', 'varyans', 'percentile'],
  inputs: ['text', 'table'],
  outputs: ['text'],
  detect: ({ text }) => {
    if (!text) return 0;
    const t = text.trim();
    return /^[-\d.,;\s]+$/.test(t) && (t.match(/\d+/g) ?? []).length >= 5 ? 0.6 : 0;
  },
  load: () => import('./Tool'),
});
