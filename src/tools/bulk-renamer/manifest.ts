import { FilePen } from 'lucide-react';
import { defineTool } from '@/lib/types';

export default defineTool({
  id: 'bulk-renamer',
  category: 'system',
  icon: FilePen,
  name: { tr: 'Toplu Dosya Adlandırıcı', en: 'Bulk File Renamer' },
  desc: { tr: 'Klasördeki dosyaları şablon, numara, bul-değiştir ile yeniden adlandır; geri al', en: 'Rename files with templates, numbering and find/replace; undo' },
  keywords: ['rename', 'yeniden adlandır', 'toplu', 'batch rename', 'dosya adı', 'numbering', 'numaralandır', 'fotoğraf adları'],
  inputs: [],
  outputs: [],
  requires: ['native'],
  load: () => import('./Tool'),
});
