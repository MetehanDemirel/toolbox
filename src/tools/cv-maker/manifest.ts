import { FileUser } from 'lucide-react';
import { defineTool } from '@/lib/types';

export default defineTool({
  id: 'cv-maker',
  category: 'pdf',
  icon: FileUser,
  name: { tr: 'CV Hazırla', en: 'CV Maker' },
  desc: { tr: 'Sade, ATS dostu özgeçmiş PDF’i; taslak cihazında kalır', en: 'Clean, ATS-friendly résumé PDF; the draft stays on your device' },
  keywords: ['cv', 'özgeçmiş', 'resume', 'résumé', 'iş başvurusu', 'job', 'kariyer'],
  inputs: [],
  outputs: ['pdf'],
  load: () => import('./Tool'),
});
