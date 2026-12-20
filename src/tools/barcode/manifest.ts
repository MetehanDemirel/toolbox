import { Barcode } from 'lucide-react';
import { defineTool } from '@/lib/types';

export default defineTool({
  id: 'barcode',
  category: 'design',
  icon: Barcode,
  name: { tr: 'Barkod Oluşturucu', en: 'Barcode Generator' },
  desc: { tr: 'EAN-13, Code 128, UPC, ITF-14 ve daha fazlası; toplu üretim, PNG/SVG', en: 'EAN-13, Code 128, UPC, ITF-14 and more; batch, PNG/SVG' },
  keywords: ['barcode', 'barkod', 'ean', 'ean13', 'code128', 'upc', 'gs1', 'etiket', 'label'],
  inputs: ['text'],
  outputs: ['image'],
  detect: ({ text }) => (text && /^\s*\d{8}$|^\s*\d{12,14}\s*$/.test(text) ? 0.5 : 0),
  load: () => import('./Tool'),
});
