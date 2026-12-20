import { FilePen } from 'lucide-react';
import { defineTool } from '@/lib/types';

export default defineTool({
  id: 'pdf-forms',
  category: 'pdf',
  icon: FilePen,
  name: { tr: 'PDF Form & Karartma', en: 'PDF Forms & Redaction' },
  desc: { tr: 'PDF formlarını doldur; kişisel bilgileri kalıcı olarak karart', en: 'Fill PDF forms; permanently black out personal data' },
  keywords: ['pdf form', 'form doldur', 'fill', 'redact', 'karart', 'sansür', 'kvkk', 'gdpr', 'tc kimlik', 'gizle'],
  inputs: ['pdf'],
  outputs: ['pdf'],
  sections: [
    { id: 'fill', name: { tr: 'Form doldur', en: 'Fill form' } },
    { id: 'redact', name: { tr: 'Karart (kalıcı)', en: 'Redact (permanent)' }, keywords: ['redact', 'black out', 'kvkk'] },
  ],
  load: () => import('./Tool'),
});
