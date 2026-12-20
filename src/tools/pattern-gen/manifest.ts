import { Grid3x3 } from 'lucide-react';
import { defineTool } from '@/lib/types';

export default defineTool({
  id: 'pattern-gen',
  category: 'design',
  icon: Grid3x3,
  name: { tr: 'Desen Üretici', en: 'Pattern Generator' },
  desc: { tr: 'Kesintisiz SVG arka plan desenleri; CSS ve SVG çıktısı', en: 'Seamless SVG background patterns; CSS and SVG output' },
  keywords: ['pattern', 'desen', 'background', 'arka plan', 'seamless', 'svg', 'dots', 'grid'],
  inputs: [],
  outputs: ['text', 'image'],
  load: () => import('./Tool'),
});
