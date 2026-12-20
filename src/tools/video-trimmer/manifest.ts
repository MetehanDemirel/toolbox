import { Scissors } from 'lucide-react';
import { defineTool } from '@/lib/types';

const video = (f: File) => f.type.startsWith('video/') || /\.(mp4|mkv|mov|webm|avi)$/i.test(f.name);

export default defineTool({
  id: 'video-trimmer',
  category: 'media',
  icon: Scissors,
  name: { tr: 'Video Kırp & Kare Al', en: 'Video Trimmer & Frames' },
  desc: { tr: 'Videoyu kayıpsız kırp; istediğin kareyi PNG olarak kaydet', en: 'Trim videos losslessly; save any frame as PNG' },
  keywords: ['video', 'trim', 'kırp', 'kes', 'cut', 'frame', 'kare', 'screenshot', 'thumbnail', 'mp4'],
  inputs: ['video'],
  outputs: ['video', 'image'],
  sections: [
    { id: 'trim', name: { tr: 'Kırp', en: 'Trim' }, detect: ({ files }) => (files?.length === 1 && video(files[0]) ? 0.7 : 0) },
    { id: 'frames', name: { tr: 'Kare al', en: 'Grab frames' }, keywords: ['frame', 'thumbnail', 'still', 'kapak'] },
  ],
  load: () => import('./Tool'),
});
