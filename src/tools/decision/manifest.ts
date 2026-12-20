import { Disc3 } from 'lucide-react';
import { defineTool } from '@/lib/types';

export default defineTool({
  id: 'decision',
  category: 'daily',
  icon: Disc3,
  name: { tr: 'Karar Çarkı & Kura', en: 'Decision Wheel & Draws' },
  desc: { tr: 'Çarkıfelek, takım dağıtma ve turnuva eşleşmesi', en: 'Spin wheel, team splitter and tournament bracket' },
  keywords: ['çark', 'wheel', 'karar', 'decision', 'rastgele', 'random', 'takım', 'team', 'kura', 'turnuva', 'bracket', 'eşleşme', 'yazı tura'],
  inputs: ['text'],
  outputs: ['text'],
  sections: [
    { id: 'wheel', name: { tr: 'Çark', en: 'Wheel' }, keywords: ['çark', 'wheel', 'spin'] },
    { id: 'teams', name: { tr: 'Takım dağıt', en: 'Split teams' }, keywords: ['takım', 'team', 'grup'] },
    { id: 'bracket', name: { tr: 'Turnuva', en: 'Bracket' }, keywords: ['turnuva', 'bracket', 'eşleşme', 'fikstür'] },
  ],
  load: () => import('./Tool'),
});
