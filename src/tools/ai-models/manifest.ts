import { BrainCircuit } from 'lucide-react';
import { defineTool } from '@/lib/types';

export default defineTool({
  id: 'ai-models',
  category: 'system',
  icon: BrainCircuit,
  name: { tr: 'Yapay Zekâ Modelleri', en: 'AI Models' },
  desc: { tr: 'İndirilen yapay zekâ modellerini gör ve sil', en: 'See and delete downloaded AI models' },
  keywords: ['ai', 'model', 'yapay zeka', 'download', 'indir', 'disk', 'whisper', 'onnx'],
  inputs: [],
  outputs: [],
  load: () => import('./Tool'),
});
