import { Contact } from 'lucide-react';
import { defineTool } from '@/lib/types';

export default defineTool({
  id: 'passport-photo',
  category: 'image',
  icon: Contact,
  name: { tr: 'Biyometrik Fotoğraf', en: 'Passport Photo' },
  desc: { tr: 'Kimlik/pasaport için 50×60 biyometrik kırpma ve baskı sayfası', en: 'Biometric crops (TR 50×60, Schengen, US) and a print sheet' },
  keywords: ['passport', 'pasaport', 'biyometrik', 'vesikalık', 'kimlik', 'ehliyet', 'visa', 'vize', 'photo'],
  inputs: ['image'],
  outputs: ['image'],
  load: () => import('./Tool'),
});
