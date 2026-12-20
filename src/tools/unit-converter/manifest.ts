import { Ruler } from 'lucide-react';
import { defineTool } from '@/lib/types';

export default defineTool({
  id: 'unit-converter',
  category: 'math',
  icon: Ruler,
  name: { tr: 'Birim Dönüştürücü', en: 'Unit Converter' },
  desc: { tr: 'Uzunluk, ağırlık, hacim, sıcaklık, hız, veri ve daha fazlası', en: 'Length, weight, volume, temperature, speed, data and more' },
  keywords: ['unit', 'birim', 'convert', 'çevir', 'km', 'mil', 'kg', 'pound', 'celsius', 'fahrenheit', 'litre', 'gb', 'dönüm', 'inch', 'inç'],
  inputs: ['text'],
  outputs: ['text'],
  load: () => import('./Tool'),
});
