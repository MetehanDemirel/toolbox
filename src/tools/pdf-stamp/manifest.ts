import { Stamp } from 'lucide-react';
import { defineTool } from '@/lib/types';

export default defineTool({
  id: 'pdf-stamp',
  category: 'pdf',
  icon: Stamp,
  name: { tr: 'PDF Damga & Numara', en: 'PDF Stamp & Numbers' },
  desc: { tr: 'Sayfa numarası, filigran, üst/alt bilgi ekle (Türkçe karakterli)', en: 'Add page numbers, watermarks, headers and footers' },
  keywords: ['pdf', 'page numbers', 'sayfa numarası', 'watermark', 'filigran', 'header', 'footer', 'üst bilgi', 'alt bilgi', 'stamp', 'damga'],
  inputs: ['pdf'],
  outputs: ['pdf'],
  sections: [
    { id: 'numbers', name: { tr: 'Sayfa numarası', en: 'Page numbers' } },
    { id: 'watermark', name: { tr: 'Filigran', en: 'Watermark' }, keywords: ['gizli', 'confidential', 'taslak', 'draft'] },
    { id: 'header', name: { tr: 'Üst / alt bilgi', en: 'Header / footer' } },
  ],
  load: () => import('./Tool'),
});
