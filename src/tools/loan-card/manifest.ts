import { Landmark } from 'lucide-react';
import { defineTool } from '@/lib/types';

export default defineTool({
  id: 'loan-card',
  category: 'finance',
  icon: Landmark,
  name: { tr: 'Kredi & Kart Hesaplama', en: 'Loan & Credit Card' },
  desc: { tr: 'KKDF ve BSMV dahil ödeme planı; kredi kartı borcu kapanma süresi', en: 'Payment schedule with KKDF/BSMV; credit card payoff time' },
  keywords: ['kredi', 'loan', 'taksit', 'faiz', 'interest', 'kkdf', 'bsmv', 'ödeme planı', 'amortization', 'konut', 'taşıt', 'kredi kartı', 'credit card', 'asgari ödeme'],
  inputs: [],
  outputs: ['table'],
  sections: [
    { id: 'loan', name: { tr: 'Kredi ödeme planı', en: 'Loan schedule' }, keywords: ['kredi', 'taksit', 'loan'] },
    { id: 'card', name: { tr: 'Kredi kartı borcu', en: 'Credit card debt' }, keywords: ['kart', 'card', 'asgari'] },
  ],
  load: () => import('./Tool'),
});
