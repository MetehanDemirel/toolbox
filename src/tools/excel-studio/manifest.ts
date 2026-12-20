import { Sheet } from 'lucide-react';
import { defineTool } from '@/lib/types';

export default defineTool({
  id: 'excel-studio',
  category: 'data',
  icon: Sheet,
  name: { tr: 'Excel Görüntüleyici', en: 'Excel Viewer' },
  desc: { tr: 'XLSX, XLS ve ODS dosyalarını aç; CSV, JSON veya Excel’e dönüştür', en: 'Open XLSX, XLS and ODS; convert to CSV, JSON or Excel' },
  keywords: ['excel', 'xlsx', 'xls', 'ods', 'spreadsheet', 'tablo', 'hesap tablosu', 'sheet', 'calc'],
  inputs: ['files', 'table', 'json'],
  outputs: ['table', 'json'],
  detect: ({ files }) => (files?.some((f) => /\.(xlsx|xlsm|xls|ods|numbers)$/i.test(f.name)) ? 0.9 : 0),
  load: () => import('./Tool'),
});
