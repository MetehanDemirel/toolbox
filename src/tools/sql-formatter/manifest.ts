import { AlignLeft } from 'lucide-react';
import { defineTool } from '@/lib/types';

export default defineTool({
  id: 'sql-formatter',
  category: 'developer',
  icon: AlignLeft,
  name: { tr: 'SQL Biçimlendirici', en: 'SQL Formatter' },
  desc: { tr: 'SQL sorgularını güzelleştir veya sıkıştır; 15+ lehçe', en: 'Beautify or minify SQL; 15+ dialects' },
  keywords: ['sql', 'format', 'beautify', 'pretty', 'güzelleştir', 'minify', 'postgres', 'mysql', 'tsql'],
  inputs: ['text'],
  outputs: ['text'],
  detect: ({ text }) => (text && /^\s*(select|insert|update|delete|with|create|alter)\b/i.test(text) && text.length > 40 ? 0.75 : 0),
  load: () => import('./Tool'),
});
