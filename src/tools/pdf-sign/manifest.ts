import { Signature } from 'lucide-react';
import { defineTool } from '@/lib/types';

export default defineTool({
  id: 'pdf-sign',
  category: 'pdf',
  icon: Signature,
  name: { tr: 'PDF İmzala', en: 'Sign PDF' },
  desc: { tr: 'İmzanı çiz, yaz veya fotoğrafından al; PDF’e yerleştir', en: 'Draw, type or photograph your signature and place it on a PDF' },
  keywords: ['sign pdf', 'pdf imzala', 'imza', 'signature', 'docusign', 'sözleşme', 'contract'],
  inputs: ['pdf'],
  outputs: ['pdf'],
  load: () => import('./Tool'),
});
