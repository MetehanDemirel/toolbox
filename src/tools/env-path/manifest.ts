import { Variable } from 'lucide-react';
import { defineTool } from '@/lib/types';

export default defineTool({
  id: 'env-path',
  category: 'developer',
  icon: Variable,
  name: { tr: 'Ortam Değişkenleri & PATH', en: 'Env Vars & PATH' },
  desc: { tr: 'PATH girişlerini incele: olmayan klasörler ve tekrarlar', en: 'Inspect PATH: missing folders and duplicates; all environment variables' },
  keywords: ['env', 'environment', 'ortam değişkeni', 'path', 'variables', 'java_home', 'node', 'python'],
  inputs: [],
  outputs: [],
  requires: ['native'],
  load: () => import('./Tool'),
});
