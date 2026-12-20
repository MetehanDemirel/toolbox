import { Music } from 'lucide-react';
import { defineTool } from '@/lib/types';

export default defineTool({
  id: 'metronome-tuner',
  category: 'media',
  icon: Music,
  name: { tr: 'Metronom & Akort', en: 'Metronome & Tuner' },
  desc: { tr: 'Vurgulu metronom, tap tempo ve mikrofonla akort', en: 'Accented metronome, tap tempo and a microphone tuner' },
  keywords: ['metronom', 'metronome', 'bpm', 'tempo', 'akort', 'tuner', 'gitar', 'guitar', 'nota', 'pitch'],
  inputs: [],
  outputs: [],
  sections: [
    { id: 'metronome', name: { tr: 'Metronom', en: 'Metronome' }, keywords: ['bpm', 'tempo'] },
    { id: 'tuner', name: { tr: 'Akort', en: 'Tuner' }, keywords: ['akort', 'tuner', 'pitch'] },
  ],
  load: () => import('./Tool'),
});
