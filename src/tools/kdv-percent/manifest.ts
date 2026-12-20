import { Percent } from 'lucide-react';
import { defineTool } from '@/lib/types';

export default defineTool({
  id: 'kdv-percent',
  category: 'finance',
  icon: Percent,
  name: { tr: 'KDV & Yüzde', en: 'VAT & Percentages' },
  desc: { tr: 'KDV dahil/hariç, yüzde hesapları, indirim ve zam', en: 'VAT inclusive/exclusive, percentages, discounts and markups' },
  keywords: ['kdv', 'vat', 'yüzde', 'percent', 'indirim', 'discount', 'zam', 'artış', 'kdv dahil', 'kdv hariç', 'tevkifat'],
  inputs: ['text'],
  outputs: ['text'],
  sections: [
    { id: 'kdv', name: { tr: 'KDV dahil / hariç', en: 'VAT incl. / excl.' }, keywords: ['kdv', 'vat'] },
    { id: 'percent', name: { tr: 'Yüzde hesapları', en: 'Percentages' }, keywords: ['yüzde', 'percent', 'oran'] },
    { id: 'discount', name: { tr: 'İndirim & zam', en: 'Discount & markup' }, keywords: ['indirim', 'discount', 'zam', 'kampanya'] },
  ],
  load: () => import('./Tool'),
});
