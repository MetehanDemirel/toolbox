import { Send } from 'lucide-react';
import { defineTool } from '@/lib/types';

export default defineTool({
  id: 'http-client',
  category: 'developer',
  icon: Send,
  name: { tr: 'HTTP İstemcisi', en: 'HTTP Client' },
  desc: { tr: 'API istekleri gönder; cURL içe/dışa aktar, değişkenler, geçmiş (CORS sınırı yok)', en: 'Send API requests; cURL import/export, variables, history (no CORS limits)' },
  keywords: ['http', 'api', 'rest', 'postman', 'insomnia', 'curl', 'request', 'istek', 'json', 'fetch'],
  inputs: ['text'],
  outputs: ['text'],
  requires: ['native'],
  detect: ({ text }) => (text && /^\s*curl(\.exe)?\s/.test(text) ? 0.95 : 0),
  load: () => import('./Tool'),
});
