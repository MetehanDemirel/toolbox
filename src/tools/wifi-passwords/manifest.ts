import { Wifi } from 'lucide-react';
import { defineTool } from '@/lib/types';

export default defineTool({
  id: 'wifi-passwords',
  category: 'security',
  icon: Wifi,
  name: { tr: 'Kayıtlı Wi‑Fi Şifreleri', en: 'Saved Wi‑Fi Passwords' },
  desc: { tr: 'Bu bilgisayarda kayıtlı Wi‑Fi şifrelerini gör, QR ile paylaş', en: 'See Wi‑Fi passwords saved on this PC; share them as a QR code' },
  keywords: ['wifi', 'wi-fi', 'şifre', 'password', 'kablosuz', 'modem', 'netsh', 'qr'],
  inputs: [],
  outputs: ['text'],
  requires: ['native'],
  load: () => import('./Tool'),
});
