import { Activity } from 'lucide-react';
import { defineTool } from '@/lib/types';

export default defineTool({
  id: 'process-manager',
  category: 'system',
  icon: Activity,
  name: { tr: 'İşlem & Port Yöneticisi', en: 'Process & Port Manager' },
  desc: { tr: 'Çalışan uygulamalar, bellek/CPU; hangi uygulama hangi portu kullanıyor', en: 'Running apps by memory/CPU; which app is using which port' },
  keywords: ['process', 'işlem', 'task manager', 'görev yöneticisi', 'kill', 'port', 'netstat', 'port in use', 'eaddrinuse', 'localhost'],
  inputs: [],
  outputs: [],
  requires: ['native'],
  sections: [
    { id: 'processes', name: { tr: 'İşlemler', en: 'Processes' } },
    { id: 'ports', name: { tr: 'Portlar', en: 'Ports' }, keywords: ['port kullanımda', 'address already in use', 'eaddrinuse', 'netstat'] },
  ],
  load: () => import('./Tool'),
});
