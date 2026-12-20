import { Sparkles } from 'lucide-react';
import { defineTool } from '@/lib/types';

export default defineTool({
  id: 'fancy-text',
  category: 'text',
  icon: Sparkles,
  name: { tr: 'Süslü Yazı', en: 'Fancy Text' },
  desc: { tr: 'Instagram ve X profilleri için 𝐤𝐚𝐥ı𝐧, 𝓮𝓵 𝔂𝓪𝔃ı𝓼ı ve daha fazlası', en: '𝐁𝐨𝐥𝐝, 𝓼𝓬𝓻𝓲𝓹𝓽 and more for Instagram and X bios' },
  keywords: ['fancy', 'font', 'süslü', 'yazı', 'instagram', 'bio', 'unicode', 'bold', 'italic', 'kalın', 'twitter', 'stylish'],
  inputs: ['text'],
  outputs: ['text'],
  load: () => import('./Tool'),
});
