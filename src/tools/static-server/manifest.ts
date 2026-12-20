import { Server } from 'lucide-react';
import { defineTool } from '@/lib/types';

export default defineTool({
  id: 'static-server',
  category: 'developer',
  icon: Server,
  name: { tr: 'Yerel Web Sunucusu', en: 'Local Static Server' },
  desc: { tr: 'Bir klasörü tek tıkla web sunucusu olarak yayınla', en: 'Serve any folder over HTTP with one click' },
  keywords: ['http server', 'web server', 'sunucu', 'serve', 'localhost', 'static', 'live server', 'python -m http.server'],
  inputs: [],
  outputs: [],
  requires: ['native'],
  load: () => import('./Tool'),
});
