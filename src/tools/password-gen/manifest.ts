import { KeySquare } from 'lucide-react';
import { defineTool } from '@/lib/types';

export default defineTool({
  id: 'password-gen',
  category: 'security',
  icon: KeySquare,
  name: { tr: 'Parola Üretici', en: 'Password Generator' },
  desc: { tr: 'Güçlü parola ve hatırlanabilir parola cümlesi; entropi ve kırılma süresi', en: 'Strong passwords and memorable passphrases; entropy and crack time' },
  keywords: ['password', 'parola', 'şifre', 'passphrase', 'entropy', 'güçlü', 'strong', 'random', 'generator'],
  inputs: [],
  outputs: ['text'],
  sections: [
    { id: 'password', name: { tr: 'Parola', en: 'Password' }, keywords: ['password', 'parola', 'şifre'] },
    { id: 'passphrase', name: { tr: 'Parola cümlesi', en: 'Passphrase' }, keywords: ['passphrase', 'diceware', 'kelime'] },
    { id: 'check', name: { tr: 'Güç ölçer', en: 'Strength check' }, keywords: ['strength', 'güç', 'check', 'test'] },
  ],
  load: () => import('./Tool'),
});
