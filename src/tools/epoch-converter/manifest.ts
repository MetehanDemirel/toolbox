import { Timer } from 'lucide-react';
import { defineTool } from '@/lib/types';

export default defineTool({
  id: 'epoch-converter',
  category: 'developer',
  icon: Timer,
  name: { tr: 'Zaman Damgası', en: 'Epoch Converter' },
  desc: { tr: 'Unix zamanı ↔ tarih; saniye, ms, µs, ns ve ISO otomatik tanınır', en: 'Unix time ↔ date; seconds, ms, µs, ns and ISO detected automatically' },
  keywords: ['epoch', 'unix', 'timestamp', 'zaman damgası', 'iso 8601', 'utc', 'date', 'tarih'],
  inputs: ['text'],
  outputs: ['text'],
  detect: ({ text }) => {
    const t = text?.trim() ?? '';
    if (/^1[5-9]\d{8}(\d{3}){0,3}$/.test(t)) return 0.9;
    return /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:?\d{2})?$/.test(t) ? 0.8 : 0;
  },
  load: () => import('./Tool'),
});
