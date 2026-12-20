import { ReceiptText } from 'lucide-react';
import { defineTool } from '@/lib/types';

export default defineTool({
  id: 'invoice-maker',
  category: 'pdf',
  icon: ReceiptText,
  name: { tr: 'Fatura & Teklif Hazırla', en: 'Invoice & Quote Maker' },
  desc: { tr: 'Proforma fatura, teklif, makbuz PDF’i; KDV, stopaj, “yalnız … TL”', en: 'Proforma invoices, quotes and receipts as PDF; VAT and withholding' },
  keywords: ['invoice', 'fatura', 'proforma', 'teklif', 'quote', 'makbuz', 'receipt', 'kdv', 'stopaj', 'smm', 'freelance'],
  inputs: [],
  outputs: ['pdf'],
  load: () => import('./Tool'),
});
