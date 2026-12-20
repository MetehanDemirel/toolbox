import { Cpu } from 'lucide-react';
import { defineTool } from '@/lib/types';

export default defineTool({
  id: 'system-info',
  category: 'system',
  icon: Cpu,
  name: { tr: 'Sistem Bilgisi & Disk', en: 'System Info & Disk' },
  desc: { tr: 'İşlemci, bellek, diskler; pil sağlığı; klasör boyutları haritası', en: 'CPU, memory, disks; battery health; folder-size treemap' },
  keywords: ['system info', 'sistem bilgisi', 'cpu', 'ram', 'disk', 'battery', 'pil', 'disk usage', 'disk kullanımı', 'treemap', 'windirstat', 'specs'],
  inputs: [],
  outputs: ['text'],
  requires: ['native'],
  sections: [
    { id: 'overview', name: { tr: 'Genel bakış', en: 'Overview' } },
    { id: 'battery', name: { tr: 'Pil sağlığı', en: 'Battery health' }, keywords: ['battery health', 'pil ömrü', 'cycle'] },
    { id: 'disk', name: { tr: 'Disk kullanımı', en: 'Disk usage' }, keywords: ['disk space', 'yer kaplayan', 'büyük klasörler', 'treemap'] },
  ],
  load: () => import('./Tool'),
});
