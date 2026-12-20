import { FileType2 } from 'lucide-react';
import { defineTool } from '@/lib/types';

export default defineTool({
  id: 'svg-optimizer',
  category: 'design',
  icon: FileType2,
  name: { tr: 'SVG Optimize Edici', en: 'SVG Optimiser' },
  desc: { tr: 'SVG’yi küçült (SVGO); data URI, Base64 ve React bileşeni çıktısı', en: 'Minify SVG (SVGO); data URI, Base64 and React component output' },
  keywords: ['svg', 'svgo', 'optimize', 'minify', 'küçült', 'data uri', 'react', 'jsx', 'icon'],
  inputs: ['text', 'image'],
  outputs: ['text'],
  detect: ({ text, files }) => (text && /^\s*(<\?xml[^>]*>\s*)?<svg[\s>]/i.test(text) ? 0.9 : files?.some((f) => f.name.endsWith('.svg')) ? 0.9 : 0),
  load: () => import('./Tool'),
});
