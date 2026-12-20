import { Files } from 'lucide-react';
import { defineTool } from '@/lib/types';

const pdfs = (files?: File[]) => files?.filter((f) => f.type === 'application/pdf' || /\.pdf$/i.test(f.name)).length ?? 0;

export default defineTool({
  id: 'pdf-organizer',
  category: 'pdf',
  icon: Files,
  name: { tr: 'PDF Düzenleyici', en: 'PDF Organiser' },
  desc: { tr: 'PDF birleştir, böl, sırala, döndür, sayfa sil', en: 'Merge, split, reorder, rotate and delete PDF pages' },
  keywords: ['pdf', 'merge', 'birleştir', 'split', 'böl', 'ayır', 'rotate', 'döndür', 'sayfa sil', 'reorder', 'sırala', 'ilovepdf'],
  inputs: ['pdf'],
  outputs: ['pdf'],
  sections: [
    { id: 'organize', name: { tr: 'Birleştir & düzenle', en: 'Merge & organise' }, keywords: ['merge', 'combine', 'birleştir'], detect: ({ files }) => (pdfs(files) > 1 ? 0.9 : pdfs(files) === 1 ? 0.6 : 0) },
    { id: 'split', name: { tr: 'Böl', en: 'Split' }, keywords: ['split', 'extract pages', 'sayfa ayır', 'böl'] },
  ],
  load: () => import('./Tool'),
});
