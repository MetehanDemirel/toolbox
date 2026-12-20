import { Network } from 'lucide-react';
import { defineTool } from '@/lib/types';

export default defineTool({
  id: 'network-tools',
  category: 'security',
  icon: Network,
  name: { tr: 'Ağ Teşhis Araçları', en: 'Network Diagnostics' },
  desc: { tr: 'Ping, DNS, traceroute, port kontrolü ve ağdaki cihazlar', en: 'Ping, DNS, traceroute, port check and devices on your network' },
  keywords: ['ping', 'dns', 'nslookup', 'dig', 'traceroute', 'tracert', 'port', 'network', 'ağ', 'internet', 'ip', 'lan', 'cihaz'],
  inputs: ['text'],
  outputs: ['text'],
  requires: ['native'],
  sections: [
    { id: 'ping', name: { tr: 'Ping', en: 'Ping' }, keywords: ['gecikme', 'latency'] },
    { id: 'dns', name: { tr: 'DNS sorgusu', en: 'DNS lookup' }, keywords: ['mx', 'txt', 'nslookup', 'dig', 'domain'] },
    { id: 'traceroute', name: { tr: 'Traceroute', en: 'Traceroute' }, keywords: ['tracert', 'rota'] },
    { id: 'ports', name: { tr: 'Port kontrolü', en: 'Port check' }, keywords: ['port scan', 'açık port'] },
    { id: 'lan', name: { tr: 'Ağdaki cihazlar & IP', en: 'LAN devices & IPs' }, keywords: ['ip adresim', 'my ip', 'local ip', 'devices', 'cihazlar'] },
  ],
  load: () => import('./Tool'),
});
