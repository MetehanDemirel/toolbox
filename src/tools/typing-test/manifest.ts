import { Keyboard } from 'lucide-react';
import { defineTool } from '@/lib/types';

export default defineTool({
  id: 'typing-test',
  category: 'daily',
  icon: Keyboard,
  name: { tr: 'Klavye & Okuma Hızı', en: 'Typing & Reading Speed' },
  desc: { tr: 'Türkçe/İngilizce yazma hızı (WPM) ve okuma hızı testi', en: 'Typing speed (WPM) in Turkish/English and reading speed test' },
  keywords: ['typing', 'yazma hızı', 'wpm', 'klavye', 'keyboard', 'hız testi', 'okuma hızı', 'reading speed', '10 parmak'],
  inputs: [],
  outputs: [],
  sections: [
    { id: 'typing', name: { tr: 'Yazma hızı', en: 'Typing' }, keywords: ['wpm', 'yazma'] },
    { id: 'reading', name: { tr: 'Okuma hızı', en: 'Reading' }, keywords: ['okuma', 'reading'] },
  ],
  load: () => import('./Tool'),
});
