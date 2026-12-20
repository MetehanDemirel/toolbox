import { FileBadge } from 'lucide-react';
import { defineTool } from '@/lib/types';

export default defineTool({
  id: 'cert-inspector',
  category: 'security',
  icon: FileBadge,
  name: { tr: 'Sertifika & Anahtar', en: 'Certificate & Keys' },
  desc: { tr: 'X.509 sertifika, CSR ve SSH anahtarlarını çöz; SSH/RSA anahtar üret', en: 'Decode X.509 certificates, CSRs and SSH keys; generate SSH/RSA keys' },
  keywords: ['certificate', 'sertifika', 'x509', 'pem', 'ssl', 'tls', 'csr', 'ssh', 'ssh-keygen', 'ed25519', 'rsa', 'fingerprint'],
  inputs: ['text', 'files'],
  outputs: ['text'],
  sections: [
    {
      id: 'decode',
      name: { tr: 'Çözümle', en: 'Decode' },
      keywords: ['pem', 'certificate', 'csr', 'ssh-rsa'],
      detect: ({ text, files }) =>
        (text && /-----BEGIN (CERTIFICATE|CERTIFICATE REQUEST|NEW CERTIFICATE REQUEST)-----|^(ssh-(ed25519|rsa)|ecdsa-sha2-)/m.test(text) ? 0.95 : 0) ||
        (files?.some((f) => /\.(pem|crt|cer|csr|pub)$/i.test(f.name)) ? 0.9 : 0),
    },
    { id: 'keygen', name: { tr: 'Anahtar üret', en: 'Generate keys' }, keywords: ['ssh-keygen', 'keygen', 'generate', 'ed25519', 'rsa'] },
  ],
  load: () => import('./Tool'),
});
