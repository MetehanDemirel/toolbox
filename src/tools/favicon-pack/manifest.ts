import { AppWindowMac } from 'lucide-react';
import { defineTool } from '@/lib/types';

export default defineTool({
  id: 'favicon-pack',
  category: 'design',
  icon: AppWindowMac,
  name: { tr: 'Favicon & Uygulama Simgesi', en: 'Favicon & App Icons' },
  desc: { tr: 'Logodan veya harflerden favicon.ico, Apple ve PWA simgeleri, manifest', en: 'favicon.ico, Apple and PWA icons and manifest from a logo or letters' },
  keywords: ['favicon', 'ico', 'icon', 'simge', 'apple touch', 'pwa', 'manifest', 'app icon'],
  inputs: ['image'],
  outputs: ['files'],
  load: () => import('./Tool'),
});
