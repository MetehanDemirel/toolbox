import { CopyX } from 'lucide-react';
import { defineTool } from '@/lib/types';

export default defineTool({
  id: 'duplicate-finder',
  category: 'system',
  icon: CopyX,
  name: { tr: 'Kopya Dosya Bulucu', en: 'Duplicate Finder' },
  desc: { tr: 'İçeriği aynı dosyaları bul, yer aç (Geri Dönüşüm Kutusu’na taşır)', en: 'Find files with identical content and free space (moves to the Recycle Bin)' },
  keywords: ['duplicate', 'kopya', 'yinelenen', 'aynı dosya', 'disk temizle', 'free space', 'yer aç'],
  inputs: [],
  outputs: [],
  requires: ['native'],
  load: () => import('./Tool'),
});
