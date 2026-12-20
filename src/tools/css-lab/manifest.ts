import { Paintbrush } from 'lucide-react';
import { defineTool } from '@/lib/types';

export default defineTool({
  id: 'css-lab',
  category: 'design',
  icon: Paintbrush,
  name: { tr: 'CSS Laboratuvarı', en: 'CSS Lab' },
  desc: { tr: 'Gradyan, gölge, şekil (border-radius) ve akışkan clamp() üreticileri', en: 'Gradient, shadow, shape (border-radius) and fluid clamp() generators' },
  keywords: ['css', 'generator', 'üretici', 'gradient', 'box-shadow', 'border-radius', 'clamp', 'fluid'],
  inputs: [],
  outputs: ['text'],
  sections: [
    { id: 'gradient', name: { tr: 'Gradyan', en: 'Gradient' }, keywords: ['gradient', 'renk geçişi', 'linear', 'radial', 'conic'] },
    { id: 'shadow', name: { tr: 'Gölge', en: 'Shadow' }, keywords: ['box-shadow', 'gölge', 'elevation'] },
    { id: 'shape', name: { tr: 'Şekil', en: 'Shape' }, keywords: ['border-radius', 'blob', 'köşe'] },
    { id: 'fluid', name: { tr: 'Akışkan boyut', en: 'Fluid size' }, keywords: ['clamp', 'responsive', 'typography', 'vw'] },
  ],
  load: () => import('./Tool'),
});
