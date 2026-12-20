import { FileSearch } from 'lucide-react';
import { defineTool } from '@/lib/types';

export default defineTool({
  id: 'pdf-inspector',
  category: 'pdf',
  icon: FileSearch,
  name: { tr: 'PDF Metin & Bilgi', en: 'PDF Text & Info' },
  desc: { tr: 'PDF’ten metin çıkar; başlık, yazar ve diğer meta verileri gör/düzenle', en: 'Extract text; view and edit title, author and other metadata' },
  keywords: ['pdf to text', 'pdf metin', 'extract text', 'metadata', 'meta veri', 'pdf info', 'yazar', 'author'],
  inputs: ['pdf'],
  outputs: ['text', 'pdf'],
  sections: [
    { id: 'text', name: { tr: 'Metni çıkar', en: 'Extract text' } },
    { id: 'meta', name: { tr: 'Bilgi & meta veri', en: 'Info & metadata' } },
  ],
  load: () => import('./Tool'),
});
