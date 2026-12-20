import { ShieldCheck } from 'lucide-react';
import { defineTool } from '@/lib/types';

export default defineTool({
  id: 'chmod',
  category: 'developer',
  icon: ShieldCheck,
  name: { tr: 'Chmod Hesaplayıcı', en: 'Chmod Calculator' },
  desc: { tr: 'Unix dosya izinleri: 755 ↔ rwxr-xr-x, özel bitler, umask', en: 'Unix permissions: 755 ↔ rwxr-xr-x, special bits, umask' },
  keywords: ['chmod', 'permission', 'izin', 'unix', 'linux', 'rwx', 'umask', '755', '644'],
  inputs: ['text'],
  outputs: ['text'],
  detect: ({ text }) => {
    const t = text?.trim() ?? '';
    return /^[-dl]?[r-][w-][xsS-][r-][w-][xsS-][r-][w-][xtT-]$/.test(t) ? 0.9 : /^chmod\s+[0-7]{3,4}\b/.test(t) ? 0.9 : 0;
  },
  load: () => import('./Tool'),
});
