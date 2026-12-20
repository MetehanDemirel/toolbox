import { FileCode2 } from 'lucide-react';
import { defineTool } from '@/lib/types';

export default defineTool({
  id: 'json-types',
  category: 'data',
  icon: FileCode2,
  name: { tr: 'JSON → Tipler', en: 'JSON to Types' },
  desc: { tr: 'Örnek JSON’dan TypeScript, Zod, Go, Rust, C#, Python ve JSON Schema üret', en: 'Generate TypeScript, Zod, Go, Rust, C#, Python and JSON Schema from sample JSON' },
  keywords: ['json', 'typescript', 'types', 'interface', 'zod', 'go struct', 'rust', 'serde', 'c#', 'python', 'dataclass', 'schema', 'quicktype'],
  inputs: ['json', 'text'],
  outputs: ['text'],
  load: () => import('./Tool'),
});
