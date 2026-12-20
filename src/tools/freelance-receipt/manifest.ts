import { Receipt } from 'lucide-react';
import { defineTool } from '@/lib/types';

export default defineTool({
  id: 'freelance-receipt',
  category: 'finance',
  icon: Receipt,
  name: { tr: 'Serbest Meslek Makbuzu', en: 'Freelance Receipt (TR)' },
  desc: { tr: 'Brüt, net, stopaj ve KDV; her yönden hesapla', en: 'Gross, net, withholding and VAT in every direction' },
  keywords: ['serbest meslek', 'makbuz', 'smm', 'stopaj', 'freelance', 'brüt', 'net', 'kdv', 'withholding', 'e-smm'],
  inputs: [],
  outputs: [],
  load: () => import('./Tool'),
});
