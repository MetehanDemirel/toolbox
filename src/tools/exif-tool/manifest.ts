import { ScanSearch } from 'lucide-react';
import { defineTool } from '@/lib/types';

export default defineTool({
  id: 'exif-tool',
  category: 'image',
  icon: ScanSearch,
  name: { tr: 'EXIF Görüntüle & Temizle', en: 'EXIF Viewer & Stripper' },
  desc: { tr: 'Fotoğraftaki konum, cihaz ve tarih bilgisini gör; kalite kaybı olmadan sil', en: 'See location, device and date in photos; remove them losslessly' },
  keywords: ['exif', 'metadata', 'meta veri', 'gps', 'konum', 'location', 'strip', 'temizle', 'privacy', 'gizlilik'],
  inputs: ['image'],
  outputs: ['image'],
  detect: ({ files }) => (files?.some((f) => f.type === 'image/jpeg') ? 0.5 : 0),
  load: () => import('./Tool'),
});
