import { TrendingUp } from 'lucide-react';
import { defineTool } from '@/lib/types';

export default defineTool({
  id: 'compound-interest',
  category: 'finance',
  icon: TrendingUp,
  name: { tr: 'Bileşik Faiz & Birikim', en: 'Compound Interest' },
  desc: { tr: 'Düzenli birikim, mevduat ve yatırım büyümesi; stopaj ve enflasyon etkisi', en: 'Savings, deposits and investment growth; withholding and inflation effect' },
  keywords: ['bileşik faiz', 'compound', 'birikim', 'savings', 'mevduat', 'deposit', 'yatırım', 'investment', 'faiz getirisi', 'stopaj'],
  inputs: [],
  outputs: ['table'],
  load: () => import('./Tool'),
});
