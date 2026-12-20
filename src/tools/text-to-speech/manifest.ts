import { AudioLines } from 'lucide-react';
import { defineTool } from '@/lib/types';

export default defineTool({
  id: 'text-to-speech',
  category: 'text',
  icon: AudioLines,
  name: { tr: 'Metni Sesli Oku', en: 'Text to Speech' },
  desc: { tr: 'Sistemdeki Türkçe ve İngilizce seslerle metni oku', en: 'Read text aloud with the system’s voices' },
  keywords: ['tts', 'speech', 'sesli', 'oku', 'read aloud', 'voice', 'ses', 'seslendir'],
  inputs: ['text'],
  outputs: [],
  load: () => import('./Tool'),
});
