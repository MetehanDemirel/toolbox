import { MessagesSquare } from 'lucide-react';
import { defineTool } from '@/lib/types';

export default defineTool({
  id: 'hub',
  category: 'system',
  icon: MessagesSquare,
  name: { tr: 'Hub: Ağ Sohbeti', en: 'Hub: LAN Chat' },
  desc: { tr: 'Yerel ağda özel sohbet, dosya, sesli görüşme, 1080p60 ekran paylaşımı, uzaktan kontrol ve paylaşılan klasörler', en: 'Private LAN chat, files, voice, 1080p60 screen sharing, remote control and shared folders' },
  keywords: ['discord', 'whatsapp', 'chat', 'sohbet', 'mesaj', 'messenger', 'voice', 'sesli', 'call', 'arama', 'screen share', 'ekran paylaş', 'teamviewer', 'anydesk', 'uzaktan', 'remote', 'radmin', 'lan', 'ftp', 'klasör paylaş', 'shared folder', 'stream', 'yayın'],
  inputs: [],
  outputs: [],
  load: () => import('./Tool'),
});
