import { AlarmClock } from 'lucide-react';
import { defineTool } from '@/lib/types';

export default defineTool({
  id: 'timers',
  category: 'daily',
  icon: AlarmClock,
  name: { tr: 'Zamanlayıcılar', en: 'Timers' },
  desc: { tr: 'Pomodoro (istatistikli), geri sayım ve kronometre', en: 'Pomodoro with stats, countdown and stopwatch' },
  keywords: ['pomodoro', 'timer', 'zamanlayıcı', 'geri sayım', 'countdown', 'kronometre', 'stopwatch', 'odak', 'focus', 'alarm'],
  inputs: [],
  outputs: [],
  sections: [
    { id: 'pomodoro', name: { tr: 'Pomodoro', en: 'Pomodoro' }, keywords: ['pomodoro', 'odak', 'focus'] },
    { id: 'countdown', name: { tr: 'Geri sayım', en: 'Countdown' }, keywords: ['geri sayım', 'countdown', 'alarm'] },
    { id: 'stopwatch', name: { tr: 'Kronometre', en: 'Stopwatch' }, keywords: ['kronometre', 'stopwatch', 'tur', 'lap'] },
  ],
  load: () => import('./Tool'),
});
