import { Hash } from 'lucide-react';
import { defineTool } from '@/lib/types';

export default defineTool({
  id: 'hash-checksum',
  category: 'security',
  icon: Hash,
  name: { tr: 'Hash & Sağlama', en: 'Hash & Checksum' },
  desc: { tr: 'Metin veya dosyanın SHA-256, SHA-512, MD5, BLAKE3 özetleri; indirilen dosyayı doğrula', en: 'SHA-256, SHA-512, MD5, BLAKE3 of text or files; verify downloads' },
  keywords: ['hash', 'checksum', 'sha256', 'sha1', 'md5', 'blake3', 'crc32', 'özet', 'doğrula', 'verify', 'integrity'],
  inputs: ['text', 'files', 'image', 'pdf', 'audio', 'video'],
  outputs: ['text'],
  detect: ({ text, files }) => {
    if (files?.length) return 0.25;
    const t = text?.trim() ?? '';
    return /^[0-9a-f]{32}$|^[0-9a-f]{40}$|^[0-9a-f]{64}$|^[0-9a-f]{128}$/i.test(t) ? 0.7 : 0;
  },
  load: () => import('./Tool'),
});
