import { DraftingCompass } from 'lucide-react';
import { defineTool } from '@/lib/types';

export default defineTool({
  id: 'cadcraft',
  category: 'craft',
  icon: DraftingCompass,
  name: { tr: 'CadCraft', en: 'CadCraft' },
  desc: { tr: '2B teknik çizim: çizgi, çoklu çizgi, çember, yay, ölçü, katmanlar, yakalama, koordinat girişi; DXF ve SVG', en: '2D drafting: lines, polylines, circles, arcs, dimensions, layers, snapping, typed coordinates; DXF and SVG' },
  keywords: ['cad', 'autocad', 'dxf', 'teknik çizim', 'drafting', 'çizim', 'plan', 'kroki', 'mimari', 'architecture', 'mühendislik', 'engineering', 'ölçü', 'dimension', 'librecad'],
  inputs: ['files'],
  outputs: [],
  detect: ({ files }) => (files?.some((f) => /\.dxf$/i.test(f.name)) ? 0.95 : 0),
  load: () => import('./Tool'),
});
