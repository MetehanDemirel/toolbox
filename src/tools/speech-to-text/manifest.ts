import { Mic } from 'lucide-react';
import { defineTool } from '@/lib/types';

export default defineTool({
  id: 'speech-to-text',
  category: 'media',
  icon: Mic,
  name: { tr: 'Konuşmadan Yazıya (Whisper)', en: 'Speech to Text (Whisper)' },
  desc: { tr: 'Ses ve videoları Türkçe/İngilizce yazıya dök; SRT altyazı çıkar', en: 'Transcribe audio and video in Turkish/English; export SRT subtitles' },
  keywords: ['whisper', 'transcribe', 'deşifre', 'yazıya dök', 'speech to text', 'altyazı oluştur', 'subtitle', 'sesli mesaj', 'toplantı', 'dictation'],
  inputs: ['audio', 'video'],
  outputs: ['text'],
  load: () => import('./Tool'),
});
