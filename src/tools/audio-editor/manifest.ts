import { AudioWaveform } from 'lucide-react';
import { defineTool } from '@/lib/types';

const audio = (f: File) => f.type.startsWith('audio/') || /\.(mp3|wav|m4a|flac|ogg|opus|aac|wma)$/i.test(f.name);
const video = (f: File) => f.type.startsWith('video/') || /\.(mp4|mkv|mov|webm|avi)$/i.test(f.name);

export default defineTool({
  id: 'audio-editor',
  category: 'media',
  icon: AudioWaveform,
  name: { tr: 'Ses Düzenleyici', en: 'Audio Editor' },
  desc: { tr: 'Kes, birleştir, fade, ses seviyesi, hız; MP3/M4A/WAV dönüştür; zil sesi', en: 'Trim, fade, normalise, speed; convert MP3/M4A/WAV; ringtones' },
  keywords: ['audio', 'ses', 'mp3', 'kes', 'trim', 'cut', 'convert', 'dönüştür', 'wav', 'm4a', 'flac', 'normalize', 'fade'],
  inputs: ['audio', 'video'],
  outputs: ['audio'],
  sections: [
    { id: 'edit', name: { tr: 'Düzenle & dönüştür', en: 'Edit & convert' }, detect: ({ files }) => (files?.length === 1 && audio(files[0]) ? 0.8 : 0) },
    { id: 'extract', name: { tr: 'Videodan sesi çıkar', en: 'Extract audio from video' }, keywords: ['video to mp3', 'videodan mp3', 'mp4 to mp3', 'extract audio'], detect: ({ files }) => (files?.length === 1 && video(files[0]) ? 0.4 : 0) },
    { id: 'ringtone', name: { tr: 'Zil sesi (iPhone .m4r)', en: 'Ringtone (iPhone .m4r)' }, keywords: ['ringtone', 'zil sesi', 'm4r', 'iphone', 'garageband'] },
  ],
  load: () => import('./Tool'),
});
