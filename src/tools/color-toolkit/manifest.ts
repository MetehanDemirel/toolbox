import { Palette } from 'lucide-react';
import { defineTool } from '@/lib/types';

const isColor = (t?: string) =>
  !!t && /^\s*(#[0-9a-f]{3,8}|(rgba?|hsla?|oklch)\([^)]*\))\s*$/i.test(t);

export default defineTool({
  id: 'color-toolkit',
  category: 'design',
  icon: Palette,
  name: { tr: 'Renk Araçları', en: 'Color Toolkit' },
  desc: { tr: 'HEX/RGB/HSL/OKLCH dönüştür, kontrast, palet ve renk körlüğü', en: 'HEX/RGB/HSL/OKLCH, contrast, palettes and colour-blind preview' },
  keywords: ['color', 'renk', 'hex', 'rgb', 'hsl', 'oklch', 'picker', 'seçici', 'wcag'],
  inputs: ['text'],
  outputs: ['text'],
  sections: [
    { id: 'convert', name: { tr: 'Dönüştür', en: 'Convert' }, keywords: ['converter', 'dönüştürücü', 'eyedropper'], detect: ({ text }) => (isColor(text) ? 0.95 : 0) },
    { id: 'contrast', name: { tr: 'Kontrast', en: 'Contrast' }, keywords: ['wcag', 'contrast checker', 'erişilebilirlik', 'a11y'] },
    { id: 'palette', name: { tr: 'Palet & Ölçek', en: 'Palette & scale' }, keywords: ['tailwind', 'scale', 'harmony', 'uyum', 'shades', 'tonlar'] },
    { id: 'vision', name: { tr: 'Renk körlüğü', en: 'Colour blindness' }, keywords: ['daltonizm', 'protanopia', 'deuteranopia', 'cvd', 'simulate'] },
  ],
  load: () => import('./Tool'),
});
