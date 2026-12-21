import { Smartphone } from 'lucide-react';
import { defineTool } from '@/lib/types';

export default defineTool({
  id: 'lan-drop',
  category: 'system',
  icon: Smartphone,
  name: { tr: 'Telefon Bağlantısı', en: 'Phone Link' },
  desc: { tr: 'QR ile eşleş; dosya, fotoğraf ve panoyu telefonla iki yönlü paylaş — kablo ve bulut yok', en: 'Pair by QR; share files, photos and a clipboard with your phone both ways — no cables, no cloud' },
  keywords: ['airdrop', 'file transfer', 'dosya aktar', 'telefon', 'phone', 'wifi transfer', 'lan', 'send files', 'snapdrop', 'localsend', 'phone link', 'telefon bağlantısı', 'pano', 'clipboard sync', 'eşleştir', 'pair'],
  inputs: ['files', 'image', 'video', 'pdf', 'audio'],
  outputs: [],
  load: () => import('./Tool'),
});
