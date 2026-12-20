import { Shuffle } from 'lucide-react';
import { defineTool } from '@/lib/types';

export default defineTool({
  id: 'fake-data',
  category: 'data',
  icon: Shuffle,
  name: { tr: 'Sahte Veri Üretici', en: 'Fake Data Generator' },
  desc: {
    tr: 'Test için Türkçe isim, geçerli TCKN, IBAN, telefon ve adres; ayrıca dolgu metni',
    en: 'Turkish names, valid IDs, IBANs, phones and addresses for testing; plus placeholder text',
  },
  keywords: ['fake', 'sahte', 'mock', 'test data', 'faker', 'lorem', 'ipsum', 'dummy', 'tckn', 'iban', 'seed'],
  inputs: [],
  outputs: ['json', 'table', 'text'],
  sections: [
    { id: 'records', name: { tr: 'Kayıtlar', en: 'Records' }, keywords: ['mock', 'faker', 'kayıt', 'records'] },
    { id: 'lorem', name: { tr: 'Dolgu metni', en: 'Placeholder text' }, keywords: ['lorem', 'ipsum', 'dolgu', 'placeholder'] },
  ],
  load: () => import('./Tool'),
});
