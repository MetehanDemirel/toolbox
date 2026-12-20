import { FileDown } from 'lucide-react';
import { defineTool } from '@/lib/types';

export default defineTool({
  id: 'pdf-compress',
  category: 'pdf',
  icon: FileDown,
  name: { tr: 'PDF Sıkıştır', en: 'Compress PDF' },
  desc: { tr: 'PDF boyutunu küçült: görselleri yeniden kodla, metni koru', en: 'Shrink PDFs: re-encode images, keep text' },
  keywords: ['compress pdf', 'pdf sıkıştır', 'pdf küçült', 'reduce size', 'boyut', 'e-devlet', 'mail'],
  inputs: ['pdf'],
  outputs: ['pdf'],
  load: () => import('./Tool'),
});
