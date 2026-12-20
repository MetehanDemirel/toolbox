import { MonitorCheck } from 'lucide-react';
import { defineTool } from '@/lib/types';

export default defineTool({
  id: 'device-check',
  category: 'system',
  icon: MonitorCheck,
  name: { tr: 'Cihaz Testi', en: 'Device Check' },
  desc: { tr: 'Klavye, ölü piksel, hoparlör, mikrofon testi ve sistem raporu', en: 'Keyboard, dead pixels, speakers, microphone and an environment report' },
  keywords: ['klavye testi', 'keyboard test', 'ölü piksel', 'dead pixel', 'ekran testi', 'hoparlör', 'speaker', 'mikrofon', 'mic test', 'sistem bilgisi'],
  inputs: [],
  outputs: ['text'],
  sections: [
    { id: 'keyboard', name: { tr: 'Klavye', en: 'Keyboard' }, keywords: ['klavye', 'keyboard', 'rollover', 'tuş'] },
    { id: 'screen', name: { tr: 'Ekran', en: 'Screen' }, keywords: ['ölü piksel', 'dead pixel', 'ekran', 'screen'] },
    { id: 'audio', name: { tr: 'Ses & mikrofon', en: 'Audio & mic' }, keywords: ['hoparlör', 'speaker', 'mikrofon', 'mic', 'ses'] },
    { id: 'info', name: { tr: 'Sistem raporu', en: 'Environment' }, keywords: ['sistem', 'gpu', 'tarayıcı', 'browser', 'rapor'] },
  ],
  load: () => import('./Tool'),
});
