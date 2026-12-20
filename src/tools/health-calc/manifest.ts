import { HeartPulse } from 'lucide-react';
import { defineTool } from '@/lib/types';

export default defineTool({
  id: 'health-calc',
  category: 'math',
  icon: HeartPulse,
  name: { tr: 'Sağlık Hesaplayıcı', en: 'Health Calculator' },
  desc: { tr: 'Vücut kitle indeksi, günlük kalori, makro dağılımı, su ihtiyacı, yağ oranı', en: 'BMI, daily calories, macros, water intake, body fat' },
  keywords: ['bmi', 'vki', 'kalori', 'calorie', 'bmr', 'tdee', 'makro', 'macro', 'su', 'water', 'kilo', 'weight', 'diyet', 'yağ oranı'],
  inputs: [],
  outputs: [],
  load: () => import('./Tool'),
});
