import { PenTool } from 'lucide-react';
import { defineTool } from '@/lib/types';

export default defineTool({
  id: 'vectorizer',
  category: 'image',
  icon: PenTool,
  name: { tr: 'Görseli SVG’ye Çevir', en: 'Image → SVG Vectoriser' },
  desc: { tr: 'Logo ve çizimleri ölçeklenebilir vektöre dönüştür', en: 'Trace logos and drawings into scalable vectors' },
  keywords: ['vectorize', 'vektör', 'svg', 'trace', 'potrace', 'logo', 'png to svg', 'jpg to svg'],
  inputs: ['image'],
  outputs: ['text', 'image'],
  load: () => import('./Tool'),
});
