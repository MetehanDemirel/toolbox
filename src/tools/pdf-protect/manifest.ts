import { FileLock2 } from 'lucide-react';
import { defineTool } from '@/lib/types';

export default defineTool({
  id: 'pdf-protect',
  category: 'pdf',
  icon: FileLock2,
  name: { tr: 'PDF Şifrele / Aç', en: 'PDF Protect / Unlock' },
  desc: { tr: 'PDF’e AES-256 parola ve izin ekle; bildiğiniz parolayı kaldırın', en: 'Add an AES-256 password and permissions; remove a password you know' },
  keywords: ['pdf password', 'pdf şifre', 'parola', 'encrypt', 'şifrele', 'unlock', 'kilidi aç', 'protect', 'koru'],
  inputs: ['pdf'],
  outputs: ['pdf'],
  requires: ['secureContext'],
  sections: [
    { id: 'protect', name: { tr: 'Şifrele', en: 'Protect' } },
    { id: 'unlock', name: { tr: 'Parolayı kaldır', en: 'Unlock' } },
  ],
  load: () => import('./Tool'),
});
