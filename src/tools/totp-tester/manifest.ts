import { TimerReset } from 'lucide-react';
import { defineTool } from '@/lib/types';

export default defineTool({
  id: 'totp-tester',
  category: 'security',
  icon: TimerReset,
  name: { tr: 'TOTP & HMAC Test', en: 'TOTP & HMAC Tester' },
  desc: { tr: '2FA kodlarını gizli anahtardan üret ve doğrula; HMAC imzası hesapla', en: 'Generate and verify 2FA codes from a secret; compute HMAC signatures' },
  keywords: ['totp', 'hotp', '2fa', 'otp', 'hmac', 'signature', 'imza', 'webhook', 'authenticator'],
  inputs: ['text'],
  outputs: ['text'],
  sections: [
    {
      id: 'totp',
      name: { tr: 'TOTP / HOTP', en: 'TOTP / HOTP' },
      keywords: ['totp', 'otp', '2fa'],
      detect: ({ text }) => (text && /^otpauth:\/\//.test(text.trim()) ? 0.7 : 0),
    },
    { id: 'hmac', name: { tr: 'HMAC imzası', en: 'HMAC signature' }, keywords: ['hmac', 'webhook', 'signature', 'imza'] },
  ],
  load: () => import('./Tool'),
});
