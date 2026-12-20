import { Binary } from 'lucide-react';
import { defineTool } from '@/lib/types';

export default defineTool({
  id: 'base-converter',
  category: 'math',
  icon: Binary,
  name: { tr: 'Sayı Tabanı Dönüştürücü', en: 'Base Converter' },
  desc: { tr: 'İkili, sekizli, onluk, onaltılık ve 2–36 taban; bit işlemleri', en: 'Binary, octal, decimal, hex and base 2–36; bitwise ops' },
  keywords: ['binary', 'ikili', 'hex', 'onaltılık', 'octal', 'decimal', 'base', 'taban', 'bitwise', 'two complement'],
  inputs: ['text'],
  outputs: ['text'],
  detect: ({ text }) => (text && /^\s*(0x[0-9a-f]+|0b[01]+)\s*$/i.test(text) ? 0.9 : 0),
  load: () => import('./Tool'),
});
