import { ArrowLeftRight } from 'lucide-react';
import { defineTool } from '@/lib/types';

export default defineTool({
  id: 'lan-drop',
  category: 'system',
  icon: ArrowLeftRight,
  name: { tr: 'Telefon ↔ PC Dosya Aktarımı', en: 'LAN File Drop' },
  desc: { tr: 'QR ile bağlan; kablo veya bulut olmadan telefon ile bilgisayar arasında dosya taşı', en: 'Connect by QR; move files between phone and PC without cables or cloud' },
  keywords: ['airdrop', 'file transfer', 'dosya aktar', 'telefon', 'phone', 'wifi transfer', 'lan', 'send files', 'snapdrop', 'localsend'],
  inputs: ['files', 'image', 'video', 'pdf'],
  outputs: [],
  load: () => import('./Tool'),
});
