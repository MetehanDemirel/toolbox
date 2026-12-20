import { Calculator } from 'lucide-react';
import { defineTool } from '@/lib/types';

export default defineTool({
  id: 'sci-calc',
  category: 'math',
  icon: Calculator,
  name: { tr: 'Bilimsel Hesap Makinesi', en: 'Scientific Calculator' },
  desc: { tr: 'İfade hesaplama, değişkenler, birimler, matris ve fonksiyon grafiği', en: 'Expressions, variables, units, matrices and function plots' },
  keywords: ['calculator', 'hesap makinesi', 'math', 'matematik', 'sin', 'log', 'matrix', 'matris', 'grafik', 'plot', 'equation', 'türev', 'derivative'],
  inputs: ['text'],
  outputs: ['text'],
  detect: ({ text }) => {
    const t = text?.trim() ?? '';
    return t.length < 120 && /^[\d\s+\-*/^().,%!a-z]+$/i.test(t) && /\d/.test(t) && /[+\-*/^]/.test(t) && !/^\d+([.,]\d+)?$/.test(t) ? 0.7 : 0;
  },
  load: () => import('./Tool'),
});
