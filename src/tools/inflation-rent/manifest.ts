import { Home } from 'lucide-react';
import { defineTool } from '@/lib/types';

export default defineTool({
  id: 'inflation-rent',
  category: 'finance',
  icon: Home,
  name: { tr: 'Enflasyon & Kira Artışı', en: 'Inflation & Rent' },
  desc: { tr: 'Paranın bugünkü değeri (TÜFE) ve yasal kira artış oranı', en: 'What money is worth today (CPI) and the legal rent increase' },
  keywords: ['enflasyon', 'inflation', 'tüfe', 'cpi', 'kira', 'rent', 'kira artışı', 'kira zammı', 'satın alma gücü'],
  inputs: [],
  outputs: [],
  sections: [
    { id: 'inflation', name: { tr: 'Enflasyon hesaplayıcı', en: 'Inflation calculator' }, keywords: ['enflasyon', 'tüfe', 'değer'] },
    { id: 'rent', name: { tr: 'Kira artışı', en: 'Rent increase' }, keywords: ['kira', 'rent', 'zam'] },
  ],
  load: () => import('./Tool'),
});
