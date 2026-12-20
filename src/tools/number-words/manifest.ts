import { WholeWord } from 'lucide-react';
import { defineTool } from '@/lib/types';

export default defineTool({
  id: 'number-words',
  category: 'text',
  icon: WholeWord,
  name: { tr: 'Sayıyı Yazıya Çevir', en: 'Number to Words' },
  desc: { tr: 'Fatura ve çek için "Yalnız …TL" yazımı, Türkçe ve İngilizce', en: 'Amounts in words for invoices and cheques, Turkish and English' },
  keywords: ['yazıyla', 'rakam', 'number', 'words', 'fatura', 'çek', 'cheque', 'yalnız', 'tutar', 'amount'],
  inputs: ['text'],
  outputs: ['text'],
  detect: ({ text }) => (text && /^\s*[₺$€£]?\s*-?\d{1,3}([.,\s]?\d{3})*([.,]\d{1,2})?\s*(TL|TRY)?\s*$/i.test(text) ? 0.5 : 0),
  load: () => import('./Tool'),
});
