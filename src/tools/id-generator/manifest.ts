import { Fingerprint } from 'lucide-react';
import { defineTool } from '@/lib/types';

export default defineTool({
  id: 'id-generator',
  category: 'developer',
  icon: Fingerprint,
  name: { tr: 'ID Üretici', en: 'ID Generator' },
  desc: { tr: 'UUID v4/v7, ULID, NanoID üret; yapıştırılan ID’nin zamanını çöz', en: 'Generate UUID v4/v7, ULID, NanoID; decode the time inside pasted IDs' },
  keywords: ['uuid', 'guid', 'ulid', 'nanoid', 'id', 'random', 'unique', 'kimlik'],
  inputs: ['text'],
  outputs: ['text'],
  detect: ({ text }) => {
    const t = text?.trim() ?? '';
    return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(t) || /^[0-7][0-9A-HJKMNP-TV-Z]{25}$/i.test(t) ? 0.85 : 0;
  },
  load: () => import('./Tool'),
});
