import { SquareCode } from 'lucide-react';
import { defineTool } from '@/lib/types';

export default defineTool({
  id: 'code-editor',
  category: 'developer',
  icon: SquareCode,
  name: { tr: 'Kod Editörü', en: 'Code Editor' },
  desc: { tr: 'VS Code’un düzenleyicisi (Monaco): sekmeler, dosya aç/kaydet, 30+ dil', en: 'VS Code’s editor (Monaco): tabs, open/save files, 30+ languages' },
  keywords: ['code editor', 'kod editörü', 'vscode', 'vs code', 'monaco', 'notepad++', 'text editor', 'metin düzenleyici', 'ide'],
  inputs: ['text'],
  outputs: ['text'],
  load: () => import('./Tool'),
});
