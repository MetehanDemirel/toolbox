import { ShieldEllipsis } from 'lucide-react';
import { defineTool } from '@/lib/types';

export default defineTool({
  id: 'authenticator',
  category: 'security',
  icon: ShieldEllipsis,
  name: { tr: 'Doğrulayıcı (2FA)', en: 'Authenticator (2FA)' },
  desc: { tr: 'İki adımlı doğrulama kodları; anahtarlar ana parolayla şifreli saklanır', en: 'Two-factor codes; secrets stored encrypted with a master password' },
  keywords: ['2fa', 'authenticator', 'doğrulayıcı', 'totp', 'google authenticator', 'otp', 'iki adımlı', 'kod'],
  inputs: ['text'],
  outputs: [],
  requires: ['secureContext'],
  detect: ({ text }) => (text && /^otpauth:\/\/totp\//.test(text.trim()) ? 0.9 : 0),
  load: () => import('./Tool'),
});
