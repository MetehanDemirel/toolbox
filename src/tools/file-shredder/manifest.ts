import { FileX2 } from 'lucide-react';
import { defineTool } from '@/lib/types';

export default defineTool({
  id: 'file-shredder',
  category: 'security',
  icon: FileX2,
  name: { tr: 'Güvenli Dosya Silici', en: 'Secure File Shredder' },
  desc: { tr: 'Dosyaların üzerine rastgele veri yazıp kalıcı olarak sil', en: 'Overwrite files with random data and delete them for good' },
  keywords: ['shred', 'secure delete', 'kalıcı sil', 'güvenli sil', 'wipe', 'eraser', 'geri getirilemez'],
  inputs: [],
  outputs: [],
  requires: ['native'],
  load: () => import('./Tool'),
});
