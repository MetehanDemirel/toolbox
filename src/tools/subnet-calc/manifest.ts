import { Network } from 'lucide-react';
import { defineTool } from '@/lib/types';

export default defineTool({
  id: 'subnet-calc',
  category: 'security',
  icon: Network,
  name: { tr: 'Alt Ağ Hesaplayıcı', en: 'Subnet Calculator' },
  desc: { tr: 'IPv4/IPv6 CIDR: ağ, yayın, host aralığı, alt ağlara bölme', en: 'IPv4/IPv6 CIDR: network, broadcast, host range, splitting' },
  keywords: ['subnet', 'cidr', 'ip', 'ipv4', 'ipv6', 'netmask', 'alt ağ', 'network', 'mask'],
  inputs: ['text'],
  outputs: ['text'],
  detect: ({ text }) => {
    const t = text?.trim() ?? '';
    return /^\d{1,3}(\.\d{1,3}){3}\/\d{1,2}$/.test(t) || /^[0-9a-f:]+\/\d{1,3}$/i.test(t) ? 0.95 : 0;
  },
  load: () => import('./Tool'),
});
