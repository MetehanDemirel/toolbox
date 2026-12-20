import { EyeOff } from 'lucide-react';
import { defineTool } from '@/lib/types';
import { findPii, type PiiKind } from './core';

const all = new Set<PiiKind>(['email', 'phone', 'iban', 'tckn', 'card']);

export default defineTool({
  id: 'pii-masker',
  category: 'text',
  icon: EyeOff,
  name: { tr: 'Kişisel Veri Maskeleyici', en: 'PII Masker' },
  desc: {
    tr: 'E-posta, telefon, IBAN, TCKN ve kart numaralarını gizle',
    en: 'Hide emails, phones, IBANs, Turkish IDs and card numbers',
  },
  keywords: ['mask', 'maskele', 'gizle', 'hide', 'redact', 'kvkk', 'gdpr', 'iban', 'tckn', 'telefon', 'email', 'anonim'],
  inputs: ['text'],
  outputs: ['text'],
  detect: ({ text }) => {
    if (!text || text.length > 200_000) return 0;
    const n = findPii(text, all).length;
    return n >= 2 ? 0.7 : n === 1 ? 0.4 : 0;
  },
  load: () => import('./Tool'),
});
