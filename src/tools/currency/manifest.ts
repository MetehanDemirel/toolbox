import { Coins } from 'lucide-react';
import { defineTool } from '@/lib/types';

export default defineTool({
  id: 'currency',
  category: 'finance',
  icon: Coins,
  name: { tr: 'Döviz Çevirici (TCMB)', en: 'Currency Converter (TCMB)' },
  desc: { tr: 'TCMB günlük kurlarıyla döviz çevir; kurlar cihazda saklanır', en: 'Convert currencies with Turkish central bank daily rates, stored on device' },
  keywords: ['döviz', 'currency', 'kur', 'dolar', 'euro', 'sterlin', 'tcmb', 'exchange rate', 'usd', 'eur', 'tl'],
  inputs: [],
  outputs: ['text'],
  load: () => import('./Tool'),
});
