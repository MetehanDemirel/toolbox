import { ScanEye } from 'lucide-react';
import { defineTool } from '@/lib/types';

export default defineTool({
  id: 'steganography',
  category: 'security',
  icon: ScanEye,
  name: { tr: 'Görsele Gizli Mesaj', en: 'Image Steganography' },
  desc: { tr: 'Metni bir PNG’nin piksellerine gizle (isteğe bağlı parola) ve geri çıkar', en: 'Hide text in a PNG’s pixels (optional password) and read it back' },
  keywords: ['steganography', 'steganografi', 'hidden message', 'gizli mesaj', 'lsb', 'secret'],
  inputs: ['image'],
  outputs: ['image', 'text'],
  load: () => import('./Tool'),
});
