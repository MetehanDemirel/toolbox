import { FileType2 } from 'lucide-react';
import { defineTool } from '@/lib/types';

const pdfs = (files?: File[]) => (files ?? []).filter((f) => f.type === 'application/pdf' || /\.pdf$/i.test(f.name)).length;

export default defineTool({
  id: 'pdfcraft',
  category: 'craft',
  icon: FileType2,
  name: { tr: 'PdfCraft', en: 'PdfCraft' },
  desc: { tr: 'PDF düzenleyici: yazı, vurgu, çizim, görsel ekle; birleştir, böl, imzala, numara/filigran, form doldur, karart', en: 'PDF editor: add text, highlights, drawings, images; merge, split, sign, page numbers/watermarks, fill forms, redact' },
  keywords: ['pdf', 'pdf editor', 'pdf düzenle', 'annotate', 'açıklama', 'pdf yazı ekle', 'acrobat', 'merge', 'birleştir', 'split', 'böl', 'sign', 'imza', 'imzala', 'watermark', 'filigran', 'sayfa numarası', 'form', 'redact', 'karart', 'kvkk', 'docusign', 'sözleşme'],
  inputs: ['pdf'],
  outputs: ['pdf'],
  sections: [
    { id: 'edit', name: { tr: 'Düzenle & işaretle', en: 'Edit & annotate' }, keywords: ['annotate', 'highlight', 'vurgula', 'yazı ekle', 'çiz'], detect: ({ files }) => (pdfs(files) === 1 ? 0.75 : 0) },
    { id: 'organize', name: { tr: 'Birleştir & düzenle', en: 'Merge & organise' }, keywords: ['merge', 'combine', 'birleştir', 'sırala', 'döndür'], detect: ({ files }) => (pdfs(files) > 1 ? 0.9 : 0) },
    { id: 'split', name: { tr: 'Böl', en: 'Split' }, keywords: ['split', 'extract pages', 'sayfa ayır', 'böl'] },
    { id: 'sign', name: { tr: 'İmzala', en: 'Sign' }, keywords: ['sign pdf', 'imza', 'signature', 'sözleşme', 'contract'] },
    { id: 'numbers', name: { tr: 'Sayfa numarası', en: 'Page numbers' } },
    { id: 'watermark', name: { tr: 'Filigran', en: 'Watermark' }, keywords: ['gizli', 'confidential', 'taslak', 'draft'] },
    { id: 'header', name: { tr: 'Üst / alt bilgi', en: 'Header / footer' } },
    { id: 'fill', name: { tr: 'Form doldur', en: 'Fill form' }, keywords: ['form doldur', 'fill'] },
    { id: 'redact', name: { tr: 'Karart (kalıcı)', en: 'Redact (permanent)' }, keywords: ['redact', 'black out', 'kvkk', 'sansür'] },
  ],
  load: () => import('./Tool'),
});
