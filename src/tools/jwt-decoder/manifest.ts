import { KeyRound } from 'lucide-react';
import { defineTool } from '@/lib/types';
import { JWT_RE } from './core';

export default defineTool({
  id: 'jwt-decoder',
  category: 'developer',
  icon: KeyRound,
  name: { tr: 'JWT Çözücü', en: 'JWT Decoder' },
  desc: { tr: 'Başlık, içerik ve süre bilgisi (yalnızca görüntüleme)', en: 'Header, payload and expiry (view only)' },
  keywords: ['jwt', 'token', 'bearer', 'auth', 'oauth', 'claims'],
  inputs: ['text'],
  outputs: ['json'],
  detect: ({ text }) => (text && JWT_RE.test(text.trim().replace(/^Bearer\s+/i, '')) && text.trim().startsWith('eyJ') ? 0.98 : 0),
  load: () => import('./Tool'),
});
