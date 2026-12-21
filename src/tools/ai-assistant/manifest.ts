import { Bot } from 'lucide-react';
import { defineTool } from '@/lib/types';

export default defineTool({
  id: 'ai-assistant',
  category: 'text',
  icon: Bot,
  name: { tr: 'AI Asistan', en: 'AI Assistant' },
  desc: { tr: 'Kendi Claude/OpenAI anahtarınız veya yerel Ollama ile sohbet, özetle, yeniden yaz, çevir, açıkla', en: 'Chat, summarize, rewrite, translate and explain with your own Claude/OpenAI key or local Ollama' },
  keywords: ['ai', 'yapay zeka', 'chat', 'sohbet', 'claude', 'chatgpt', 'gpt', 'llm', 'ollama', 'lm studio', 'özetle', 'summarize', 'rewrite', 'yeniden yaz', 'dilbilgisi', 'grammar', 'asistan', 'assistant'],
  inputs: ['text', 'json', 'table'],
  outputs: ['text'],
  load: () => import('./Tool'),
});
