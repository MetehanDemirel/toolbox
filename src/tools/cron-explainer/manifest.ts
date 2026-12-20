import { CalendarClock } from 'lucide-react';
import { defineTool } from '@/lib/types';
import { looksLikeCron } from './detect';

export default defineTool({
  id: 'cron-explainer',
  category: 'developer',
  icon: CalendarClock,
  name: { tr: 'Cron Açıklayıcı', en: 'Cron Explainer' },
  desc: { tr: 'Cron ifadesini Türkçe açıkla, sonraki çalışma zamanlarını gör', en: 'Explain cron expressions and preview the next runs' },
  keywords: ['cron', 'crontab', 'schedule', 'zamanlama', 'job', 'görev'],
  inputs: ['text'],
  outputs: ['text'],
  detect: ({ text }) => (text && looksLikeCron(text) ? 0.95 : 0),
  load: () => import('./Tool'),
});
