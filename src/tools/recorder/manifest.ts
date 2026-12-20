import { Video } from 'lucide-react';
import { defineTool } from '@/lib/types';

export default defineTool({
  id: 'recorder',
  category: 'media',
  icon: Video,
  name: { tr: 'Ekran & Ses Kaydedici', en: 'Screen & Audio Recorder' },
  desc: { tr: 'Ekranı, kamerayı veya mikrofonu kaydet; MP4/MP3’e çevir', en: 'Record the screen, camera or microphone; convert to MP4/MP3' },
  keywords: ['screen recorder', 'ekran kaydı', 'ekran kaydedici', 'record', 'kayıt', 'webcam', 'kamera', 'mikrofon', 'voice', 'ses kaydı', 'obs'],
  inputs: [],
  outputs: ['video', 'audio'],
  sections: [
    { id: 'screen', name: { tr: 'Ekran', en: 'Screen' } },
    { id: 'camera', name: { tr: 'Kamera', en: 'Camera' }, keywords: ['webcam'] },
    { id: 'mic', name: { tr: 'Ses kaydı', en: 'Voice' }, keywords: ['voice recorder', 'ses kaydedici', 'dictaphone'] },
  ],
  load: () => import('./Tool'),
});
