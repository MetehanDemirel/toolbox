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
  // multi-line source code: braces/keywords on several lines
  detect: ({ text }) => {
    const t = text ?? '';
    if (t.split('\n').length < 2) return 0;
    const hits = [/[{};]\s*$/m, /^\s*(function|const|let|var|def|class|import|export|public|private|fn|func|package|#include|return|if|for|while)\b/m, /=>|::|->/].filter((r) => r.test(t)).length;
    return hits >= 2 ? 0.6 : 0;
  },
  load: () => import('./Tool'),
});
