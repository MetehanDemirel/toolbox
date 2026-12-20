import { GraduationCap } from 'lucide-react';
import { defineTool } from '@/lib/types';

export default defineTool({
  id: 'student-calc',
  category: 'math',
  icon: GraduationCap,
  name: { tr: 'Öğrenci Hesaplayıcı', en: 'Student Calculator' },
  desc: { tr: 'AGNO / not ortalaması, YKS ve LGS net ve tahmini puan', en: 'GPA, plus YKS and LGS nets and estimated scores' },
  keywords: ['agno', 'gpa', 'not ortalaması', 'ortalama', 'yks', 'tyt', 'lgs', 'net', 'puan', 'üniversite', 'kredi', 'akts'],
  inputs: [],
  outputs: [],
  sections: [
    { id: 'gpa', name: { tr: 'Not ortalaması (AGNO)', en: 'GPA' }, keywords: ['agno', 'gpa', 'ortalama', 'akts'] },
    { id: 'yks', name: { tr: 'TYT net & puan', en: 'TYT nets & score' }, keywords: ['yks', 'tyt', 'net'] },
    { id: 'lgs', name: { tr: 'LGS net & puan', en: 'LGS nets & score' }, keywords: ['lgs', 'net'] },
  ],
  load: () => import('./Tool'),
});
