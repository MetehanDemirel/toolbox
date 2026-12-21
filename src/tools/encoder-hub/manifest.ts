import { Binary } from 'lucide-react';
import { defineTool } from '@/lib/types';
import { looksLikeBase64 } from './core';

export default defineTool({
  id: 'encoder-hub',
  category: 'data',
  icon: Binary,
  name: { tr: 'Kodlayıcı', en: 'Encoder Hub' },
  desc: { tr: 'Base64, URL, HTML varlıkları, hex, ikili ve Unicode kaçışları', en: 'Base64, URL, HTML entities, hex, binary and Unicode escapes' },
  keywords: ['encode', 'decode', 'kodla', 'çöz', 'escape'],
  inputs: ['text', 'files', 'image', 'pdf'],
  outputs: ['text'],
  sections: [
    {
      id: 'base64',
      name: { tr: 'Base64', en: 'Base64' },
      keywords: ['base64', 'b64', 'data uri', 'atob', 'btoa'],
      // pure hex (hashes) and UUIDs also pass a base64 alphabet test; leave those to their own tools
      detect: ({ text }) => (text && ((!/^[0-9a-f-]+$/i.test(text.trim()) && looksLikeBase64(text)) || /^data:[\w/+.-]+;base64,/.test(text.trim())) ? 0.8 : 0),
    },
    {
      id: 'url',
      name: { tr: 'URL & sorgu', en: 'URL & query' },
      keywords: ['url', 'percent', 'query', 'sorgu', 'urlencode', 'parametre'],
      detect: ({ text }) => {
        const t = text?.trim() ?? '';
        if (/^https?:\/\/\S+\?\S+=/.test(t)) return 0.7;
        return /%[0-9A-F]{2}/i.test(t) && !/\s/.test(t) ? 0.75 : 0;
      },
    },
    {
      id: 'html',
      name: { tr: 'HTML varlıkları', en: 'HTML entities' },
      keywords: ['html', 'entity', 'entities', '&amp;', 'escape'],
      detect: ({ text }) => (text && /&(#\d+|#x[0-9a-f]+|[a-z]+);/i.test(text) ? 0.6 : 0),
    },
    {
      id: 'hex',
      name: { tr: 'Hex, ikili, Unicode', en: 'Hex, binary, Unicode' },
      keywords: ['hex', 'binary', 'ikili', 'unicode', '\\u', 'escape', 'bytes'],
      detect: ({ text }) => {
        const t = text?.trim() ?? '';
        if (/^([01]{8}\s*){2,}$/.test(t)) return 0.85;
        if (/\\u[0-9a-f]{4}/i.test(t)) return 0.8;
        return /^(0x)?([0-9a-f]{2}[\s:]?){4,}$/i.test(t) ? 0.6 : 0;
      },
    },
  ],
  detect: ({ files }) => (files?.length === 1 && files[0].size < 20 * 1024 * 1024 ? 0.2 : 0),
  load: () => import('./Tool'),
});
