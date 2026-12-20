import { ScrollText } from 'lucide-react';
import { defineTool } from '@/lib/types';

export default defineTool({
  id: 'log-viewer',
  category: 'developer',
  icon: ScrollText,
  name: { tr: 'Log Görüntüleyici', en: 'Log Viewer' },
  desc: { tr: 'Log ve hata yığınlarını seviyeye göre renklendir, filtrele, JSON satırlarını aç', en: 'Colour, filter and expand logs, stack traces and JSON lines' },
  keywords: ['log', 'logs', 'stack trace', 'hata', 'error', 'ndjson', 'jsonl', 'exception', 'günlük'],
  inputs: ['text'],
  outputs: ['text'],
  detect: ({ text, files }) => {
    if (files?.some((f) => /\.(log|jsonl|ndjson)$/i.test(f.name))) return 0.9;
    if (!text) return 0;
    const lines = text.split('\n').slice(0, 50);
    const hits = lines.filter((l) => /\b(ERROR|WARN(ING)?|INFO|DEBUG|TRACE)\b|^\s+at\s/.test(l)).length;
    return lines.length >= 3 && hits / lines.length > 0.4 ? 0.8 : 0;
  },
  load: () => import('./Tool'),
});
