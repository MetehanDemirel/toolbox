import { CaseSensitive } from 'lucide-react';
import { defineTool } from '@/lib/types';

export default defineTool({
  id: 'case-studio',
  category: 'text',
  icon: CaseSensitive,
  name: { tr: 'Harf & Slug Stüdyosu', en: 'Case & Slug Studio' },
  desc: { tr: 'camelCase, snake_case, Başlık Düzeni, URL slug', en: 'camelCase, snake_case, Title Case, URL slugs' },
  keywords: ['case', 'upper', 'lower', 'camel', 'snake', 'kebab', 'pascal', 'slug', 'title', 'büyük', 'küçük', 'harf', 'url'],
  inputs: ['text'],
  outputs: ['text'],
  detect: ({ text }) => (text && text.length < 200 && !text.includes('\n') && /\p{L}/u.test(text) ? 0.3 : 0),
  load: () => import('./Tool'),
});
