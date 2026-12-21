import { MoonStar } from 'lucide-react';
import { defineTool } from '@/lib/types';

export default defineTool({
  id: 'prayer-times',
  category: 'daily',
  icon: MoonStar,
  name: { tr: 'Namaz Vakitleri & Hicri Takvim', en: 'Prayer Times & Hijri' },
  desc: { tr: 'Dünyanın her yerinden çevrimdışı vakitler, şehir karşılaştırma, imsakiye ve Hicri tarih', en: 'Offline prayer times for any city worldwide, side-by-side places, Ramadan timetable, Hijri date' },
  keywords: ['namaz', 'vakit', 'ezan', 'imsakiye', 'iftar', 'sahur', 'hicri', 'hijri', 'prayer', 'ramazan', 'ramadan'],
  inputs: [],
  outputs: [],
  sections: [
    { id: 'today', name: { tr: 'Bugün', en: 'Today' }, keywords: ['vakit', 'ezan', 'namaz'] },
    { id: 'ramadan', name: { tr: 'İmsakiye', en: 'Ramadan timetable' }, keywords: ['imsakiye', 'iftar', 'sahur', 'ramazan'] },
  ],
  load: () => import('./Tool'),
});
