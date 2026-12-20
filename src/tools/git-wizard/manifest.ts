import { GitBranch } from 'lucide-react';
import { defineTool } from '@/lib/types';

export default defineTool({
  id: 'git-wizard',
  category: 'developer',
  icon: GitBranch,
  name: { tr: 'Git Sihirbazı', en: 'Git Wizard' },
  desc: { tr: 'Ne yapmak istediğini seç, doğru git komutunu al; .gitignore üret', en: 'Pick what you want to do, get the right git command; build .gitignore' },
  keywords: ['git', 'commit', 'branch', 'dal', 'reset', 'revert', 'rebase', 'gitignore', 'stash', 'github'],
  inputs: [],
  outputs: ['text'],
  sections: [
    { id: 'commands', name: { tr: 'Komutlar', en: 'Commands' }, keywords: ['git komut', 'undo', 'geri al', 'reset'] },
    { id: 'gitignore', name: { tr: '.gitignore üretici', en: '.gitignore builder' }, keywords: ['gitignore', 'ignore'] },
  ],
  load: () => import('./Tool'),
});
