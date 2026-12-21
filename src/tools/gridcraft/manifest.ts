import { Table2 } from 'lucide-react';
import { defineTool } from '@/lib/types';

export default defineTool({
  id: 'gridcraft',
  category: 'craft',
  icon: Table2,
  name: { tr: 'GridCraft', en: 'GridCraft' },
  desc: { tr: 'Hesap tablosu: formüller, biçimlendirme, sıralama, grafik; Excel (.xlsx) ve CSV aç/kaydet', en: 'Spreadsheet: formulas, formatting, sorting, charts; open/save Excel (.xlsx) and CSV' },
  keywords: ['excel', 'xlsx', 'xls', 'csv', 'ods', 'spreadsheet', 'hesap tablosu', 'tablo', 'formül', 'formula', 'sheet', 'grafik', 'chart', 'bütçe', 'budget', 'office', 'excel viewer'],
  inputs: ['table', 'files', 'text'],
  outputs: [],
  detect: ({ files }) => (files?.some((f) => /\.(xlsx|xls|ods)$/i.test(f.name)) ? 0.9 : files?.some((f) => /\.(csv|tsv)$/i.test(f.name)) ? 0.6 : 0),
  load: () => import('./Tool'),
});
