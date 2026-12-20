import { BookOpen } from 'lucide-react';
import { defineTool } from '@/lib/types';

export default defineTool({
  id: 'cheatsheets',
  category: 'developer',
  icon: BookOpen,
  name: { tr: 'Başvuru Tabloları', en: 'Cheat Sheets' },
  desc: { tr: 'HTTP durum kodları, MIME türleri, portlar, HTML varlıkları, tuş kodları', en: 'HTTP status codes, MIME types, ports, HTML entities, key codes' },
  keywords: ['cheat sheet', 'reference', 'başvuru'],
  inputs: [],
  outputs: [],
  sections: [
    {
      id: 'http',
      name: { tr: 'HTTP durum kodları', en: 'HTTP status codes' },
      keywords: ['http', 'status', 'durum kodu', '404', '500', '301'],
      detect: ({ text }) => (text && /^\s*[1-5]\d{2}\s*$/.test(text) ? 0.7 : 0),
    },
    { id: 'mime', name: { tr: 'MIME türleri', en: 'MIME types' }, keywords: ['mime', 'content-type', 'media type'] },
    { id: 'ports', name: { tr: 'Portlar', en: 'Ports' }, keywords: ['port', 'tcp', 'udp'] },
    { id: 'entities', name: { tr: 'HTML varlıkları', en: 'HTML entities' }, keywords: ['entity', 'html', '&nbsp;', 'special character'] },
    { id: 'keys', name: { tr: 'Tuş kodları', en: 'Key codes' }, keywords: ['keycode', 'key', 'tuş', 'keyboard event', 'event.code'] },
  ],
  load: () => import('./Tool'),
});
