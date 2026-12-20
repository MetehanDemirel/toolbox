import { BriefcaseBusiness } from 'lucide-react';
import { defineTool } from '@/lib/types';

export default defineTool({
  id: 'severance-calc',
  category: 'finance',
  icon: BriefcaseBusiness,
  name: { tr: 'Kıdem & İhbar Tazminatı', en: 'Severance & Notice Pay' },
  desc: { tr: 'Çalışma süresine göre kıdem ve ihbar tazminatı (tavan, vergi kesintileri)', en: 'Severance and notice pay by length of service (cap, deductions)' },
  keywords: ['kıdem', 'ihbar', 'tazminat', 'severance', 'notice', 'işten çıkış', 'istifa', 'tavan'],
  inputs: [],
  outputs: [],
  load: () => import('./Tool'),
});
