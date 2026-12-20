import { Coins } from 'lucide-react';
import { defineTool } from '@/lib/types';

export default defineTool({
  id: 'everyday-money',
  category: 'finance',
  icon: Coins,
  name: { tr: 'Günlük Para Hesapları', en: 'Everyday Money' },
  desc: { tr: 'Hesap bölüştürme ve bahşiş, birim fiyat karşılaştırma, yakıt ve yol masrafı', en: 'Bill split and tip, unit price comparison, fuel and trip cost' },
  keywords: ['hesap bölüştür', 'split bill', 'bahşiş', 'tip', 'birim fiyat', 'unit price', 'hangisi ucuz', 'yakıt', 'fuel', 'benzin', 'yol masrafı', 'trip cost'],
  inputs: [],
  outputs: [],
  sections: [
    { id: 'split', name: { tr: 'Hesap & bahşiş', en: 'Split & tip' }, keywords: ['split', 'bölüştür', 'bahşiş', 'tip', 'restoran'] },
    { id: 'unit', name: { tr: 'Birim fiyat', en: 'Unit price' }, keywords: ['birim fiyat', 'unit price', 'hangisi ucuz', 'kg', 'litre'] },
    { id: 'fuel', name: { tr: 'Yakıt & yol', en: 'Fuel & trip' }, keywords: ['yakıt', 'benzin', 'mazot', 'fuel', 'yol', 'trip'] },
  ],
  load: () => import('./Tool'),
});
