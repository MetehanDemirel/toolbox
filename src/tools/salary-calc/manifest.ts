import { Wallet } from 'lucide-react';
import { defineTool } from '@/lib/types';

export default defineTool({
  id: 'salary-calc',
  category: 'finance',
  icon: Wallet,
  name: { tr: 'Maaş Hesaplama (Brüt ↔ Net)', en: 'Salary (Gross ↔ Net)' },
  desc: { tr: 'Ay ay SGK, gelir vergisi dilimi, damga vergisi, asgari ücret istisnası ve işveren maliyeti', en: 'Monthly SGK, income tax brackets, stamp tax, minimum-wage exemption and employer cost' },
  keywords: ['maaş', 'salary', 'brüt', 'net', 'gross', 'bordro', 'payroll', 'sgk', 'gelir vergisi', 'asgari ücret', 'işveren maliyeti'],
  inputs: [],
  outputs: ['table'],
  load: () => import('./Tool'),
});
