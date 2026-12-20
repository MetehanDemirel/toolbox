import { Languages } from 'lucide-react';
import { defineTool } from '@/lib/types';

export default defineTool({
  id: 'translator',
  category: 'text',
  icon: Languages,
  name: { tr: 'Çevrimdışı Çevirmen TR↔EN', en: 'Offline Translator TR↔EN' },
  desc: { tr: 'Türkçe ↔ İngilizce çeviri; metin cihazdan çıkmaz', en: 'Turkish ↔ English translation; text never leaves the device' },
  keywords: ['translate', 'çeviri', 'çevir', 'translator', 'english', 'ingilizce', 'türkçe', 'google translate', 'deepl'],
  inputs: ['text'],
  outputs: ['text'],
  load: () => import('./Tool'),
});
