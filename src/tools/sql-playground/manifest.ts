import { DatabaseZap } from 'lucide-react';
import { defineTool } from '@/lib/types';

export default defineTool({
  id: 'sql-playground',
  category: 'data',
  icon: DatabaseZap,
  name: { tr: 'SQL Oyun Alanı', en: 'SQL Playground' },
  desc: { tr: 'CSV, JSON ve Excel dosyalarını gerçek SQL ile sorgula', en: 'Query CSV, JSON and Excel files with real SQL' },
  keywords: ['sql', 'sqlite', 'query', 'sorgu', 'csv', 'excel', 'xlsx', 'join', 'group by', 'veritabanı', 'database'],
  inputs: ['table', 'json', 'files'],
  outputs: ['table', 'json'],
  detect: ({ files, text }) => {
    if (files?.some((f) => /\.(sqlite|db|sqlite3)$/i.test(f.name))) return 0.95;
    if (files?.length && files.every((f) => /\.(csv|tsv|json|xlsx|xls|ods)$/i.test(f.name))) return files.length > 1 ? 0.8 : 0.55;
    return text && /^\s*(select|with|create|insert)\s/i.test(text) ? 0.6 : 0;
  },
  load: () => import('./Tool'),
});
