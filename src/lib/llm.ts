/**
 * Optional connected AI (Claude API, OpenAI-compatible, or a local Ollama / LM Studio server).
 * Settings live in the app's kv store; requests go through /api/ai so the key never reaches the page.
 */
import { createStore } from './store';
import { kvGet, kvSet } from './storage';

export type ProviderKind = 'anthropic' | 'openai';
export interface ProviderSettings {
  kind: ProviderKind | '';
  base_url: string;
  api_key: string;
  model: string;
  /** preset the form was filled from */
  preset?: string;
}

export const PRESETS: { id: string; label: string; kind: ProviderKind; base_url: string; model: string; needsKey: boolean }[] = [
  { id: 'claude', label: 'Claude (Anthropic API)', kind: 'anthropic', base_url: 'https://api.anthropic.com', model: 'claude-opus-5-5', needsKey: true },
  { id: 'ollama', label: 'Ollama (local)', kind: 'openai', base_url: 'http://127.0.0.1:11434/v1', model: 'llama3.2', needsKey: false },
  { id: 'lmstudio', label: 'LM Studio (local)', kind: 'openai', base_url: 'http://127.0.0.1:1234/v1', model: '', needsKey: false },
  { id: 'openai-compatible', label: 'OpenAI-compatible API', kind: 'openai', base_url: 'https://api.openai.com/v1', model: '', needsKey: true },
];

export const provider = createStore<ProviderSettings | null>(null);
void kvGet<ProviderSettings | null>('ai-provider', null).then((p) => provider.set(p));

export async function saveProvider(p: ProviderSettings) {
  provider.set(p);
  await kvSet('ai-provider', p);
}

export const aiReady = (p = provider.get()) => !!p?.kind && (!!p.model || p.kind === 'anthropic');

export interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

/** Stream a reply; `onText` receives the text so far. Resolves with the full reply. */
export async function chat(messages: ChatMessage[], opts: { system?: string; signal?: AbortSignal; onText?: (sofar: string) => void } = {}): Promise<string> {
  const r = await fetch('/api/ai/chat', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ system: opts.system ?? '', messages }),
    signal: opts.signal,
  });
  if (!r.ok || !r.body) throw new Error((await r.text().catch(() => '')) || r.statusText);
  const reader = r.body.getReader();
  const dec = new TextDecoder();
  let out = '';
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    out += dec.decode(value, { stream: true });
    opts.onText?.(out);
  }
  return out;
}

export async function testProvider(): Promise<{ ok: boolean; text: string }> {
  const r = await fetch('/api/ai/test', { method: 'POST' });
  if (!r.ok) return { ok: false, text: await r.text() };
  const j = (await r.json()) as { reply: string; model?: string };
  return { ok: true, text: `${j.reply.trim()}${j.model ? ` · ${j.model}` : ''}` };
}

export async function listModels(): Promise<string[]> {
  const r = await fetch('/api/ai/models').catch(() => null);
  return r?.ok ? ((await r.json()) as { models: string[] }).models : [];
}
