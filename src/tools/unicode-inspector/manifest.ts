import { ScanEye } from 'lucide-react';
import { defineTool } from '@/lib/types';

const SUSPICIOUS = /[­͏؜ᅟᅠ᠎​-‏‪-‮⁠-⁩ㅤ﻿]/;

export default defineTool({
  id: 'unicode-inspector',
  category: 'text',
  icon: ScanEye,
  name: { tr: 'Unicode Röntgeni', en: 'Unicode Inspector' },
  desc: {
    tr: 'Görünmez karakterleri, yön hilelerini ve sahte harfleri yakala',
    en: 'Catch invisible characters, bidi tricks and look-alike letters',
  },
  keywords: ['unicode', 'invisible', 'görünmez', 'zero width', 'homoglyph', 'karakter', 'code point', 'bidi', 'utf-8', 'emoji'],
  inputs: ['text'],
  outputs: ['text'],
  detect: ({ text }) => (text && SUSPICIOUS.test(text) ? 0.9 : 0),
  load: () => import('./Tool'),
});
