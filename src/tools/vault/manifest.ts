import { LockKeyhole } from 'lucide-react';
import { defineTool } from '@/lib/types';

export default defineTool({
  id: 'vault',
  category: 'security',
  icon: LockKeyhole,
  name: { tr: 'Kasa (Şifrele)', en: 'Vault (Encrypt)' },
  desc: { tr: 'Metin ve dosyaları parolayla şifrele: Argon2id + AES-256-GCM', en: 'Encrypt text and files with a password: Argon2id + AES-256-GCM' },
  keywords: ['encrypt', 'şifrele', 'decrypt', 'çöz', 'aes', 'vault', 'kasa', 'gizli', 'secret', 'password protect', 'argon2'],
  inputs: ['text', 'files', 'image', 'pdf'],
  outputs: ['text', 'files'],
  requires: ['secureContext'],
  sections: [
    { id: 'text', name: { tr: 'Metin', en: 'Text' }, keywords: ['not', 'note', 'metin'], detect: ({ text }) => (text && /^tbx1:/i.test(text.trim()) ? 0.98 : 0) },
    { id: 'files', name: { tr: 'Dosyalar', en: 'Files' }, keywords: ['file', 'dosya'], detect: ({ files }) => (files?.some((f) => f.name.endsWith('.tbx')) ? 0.98 : 0) },
  ],
  load: () => import('./Tool'),
});
