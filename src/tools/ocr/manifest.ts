import { ScanText } from 'lucide-react';
import { defineTool } from '@/lib/types';

export default defineTool({
  id: 'ocr',
  category: 'image',
  icon: ScanText,
  name: { tr: 'Görselden Metin (OCR)', en: 'Image to Text (OCR)' },
  desc: { tr: 'Fotoğraf ve taramalardaki Türkçe/İngilizce metni çıkar; tamamen çevrimdışı', en: 'Extract Turkish/English text from photos and scans; fully offline' },
  keywords: ['ocr', 'metin tanıma', 'image to text', 'görselden yazı', 'tarama', 'scan', 'tesseract', 'text recognition', 'copy text from image'],
  inputs: ['image'],
  outputs: ['text'],
  load: () => import('./Tool'),
});
