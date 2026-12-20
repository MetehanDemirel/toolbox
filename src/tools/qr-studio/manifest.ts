import { QrCode } from 'lucide-react';
import { defineTool } from '@/lib/types';

export default defineTool({
  id: 'qr-studio',
  category: 'design',
  icon: QrCode,
  name: { tr: 'QR Stüdyosu', en: 'QR Studio' },
  desc: { tr: 'QR oluştur (Wi‑Fi, kartvizit, logo) ve görselden/kameradan oku', en: 'Create QR codes (Wi‑Fi, contact, logo) and read them from images or camera' },
  keywords: ['qr', 'karekod', 'qr code', 'wifi', 'vcard', 'scan', 'tara', 'okuyucu'],
  inputs: ['text', 'image'],
  outputs: ['text', 'image'],
  sections: [
    { id: 'create', name: { tr: 'Oluştur', en: 'Create' }, keywords: ['generator', 'oluşturucu'], detect: ({ text }) => (text && /^https?:\/\/\S+$/.test(text.trim()) ? 0.3 : 0) },
    { id: 'read', name: { tr: 'Oku', en: 'Read' }, keywords: ['reader', 'scanner', 'decode', 'çöz'], detect: ({ files }) => (files?.some((f) => f.type.startsWith('image/')) ? 0.4 : 0) },
  ],
  load: () => import('./Tool'),
});
