import { useEffect, useRef, useState } from 'react';
import { Bot, Eraser, Paperclip, Send, Settings, Square, User } from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import { aiReady, chat, provider, type ChatMessage } from '@/lib/llm';
import { openPage } from '@/app/wsStore';
import { Button, CopyButton, cx, Empty, SendTo, ToolBody, Toolbar } from '@/design/ui';
import type { ToolProps } from '@/lib/types';

const ACTIONS: { id: string; tr: string; en: string; prompt: string }[] = [
  { id: 'sum', tr: 'Özetle', en: 'Summarize', prompt: 'Summarize the text below in a few clear bullet points, in the same language as the text.' },
  { id: 'fix', tr: 'Yazımı düzelt', en: 'Fix writing', prompt: 'Correct spelling, grammar and punctuation in the text below. Keep its language, meaning and tone. Reply with only the corrected text.' },
  { id: 'formal', tr: 'Resmîleştir', en: 'Make formal', prompt: 'Rewrite the text below in a polite, formal tone, in the same language. Reply with only the rewritten text.' },
  { id: 'casual', tr: 'Samimileştir', en: 'Make casual', prompt: 'Rewrite the text below in a friendly, casual tone, in the same language. Reply with only the rewritten text.' },
  { id: 'tr', tr: 'Türkçeye çevir', en: 'To Turkish', prompt: 'Translate the text below into natural Turkish. Reply with only the translation.' },
  { id: 'en', tr: 'İngilizceye çevir', en: 'To English', prompt: 'Translate the text below into natural English. Reply with only the translation.' },
  { id: 'explain', tr: 'Açıkla', en: 'Explain', prompt: 'Explain the text or code below simply and briefly, in the language the user writes in.' },
  { id: 'todo', tr: 'Yapılacaklar çıkar', en: 'Extract to-dos', prompt: 'List every action item in the text below as a checklist ("- [ ] ..."), in the same language.' },
];

export default function AiAssistant({ input }: ToolProps) {
  const { lang } = useI18n();
  const tr = lang === 'tr';
  const p = provider.use();
  const ready = aiReady(p);
  const [msgs, setMsgs] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const abort = useRef<AbortController | null>(null);
  const end = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (input?.text) setDraft(input.text);
    else if (input?.files?.[0]) void input.files[0].text().then(setDraft);
  }, [input]);
  // braces matter: scrollIntoView returns a Promise in new Chromium, and an effect may only return a cleanup function
  useEffect(() => {
    end.current?.scrollIntoView({ block: 'end' });
  }, [msgs]);

  const run = async (text: string) => {
    if (!text.trim() || busy) return;
    const next: ChatMessage[] = [...msgs, { role: 'user', content: text }];
    setMsgs([...next, { role: 'assistant', content: '' }]);
    setDraft('');
    setErr('');
    setBusy(true);
    abort.current = new AbortController();
    try {
      await chat(next, {
        system: `You are the assistant inside toolbox, a desktop toolkit. Be concise and practical. The user's interface language is ${tr ? 'Turkish' : 'English'}.`,
        signal: abort.current.signal,
        onText: (t) => setMsgs([...next, { role: 'assistant', content: t }]),
      });
    } catch (e) {
      if ((e as Error).name !== 'AbortError') setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const action = (a: (typeof ACTIONS)[number]) => run(`${a.prompt}\n\n---\n${draft}`);
  const last = [...msgs].reverse().find((m) => m.role === 'assistant')?.content ?? '';

  if (!ready)
    return (
      <ToolBody>
        <Empty>
          <div className="flex flex-col items-center gap-3 py-6 text-center">
            <Bot size={28} className="text-accent" />
            <p className="max-w-md text-xs text-muted">
              {tr
                ? 'AI Asistan, sizin bağladığınız bir modeli kullanır: Claude API anahtarı, OpenAI uyumlu bir servis ya da bilgisayarınızda çalışan Ollama / LM Studio (tamamen çevrimdışı).'
                : 'AI Assistant uses a model you connect: a Claude API key, any OpenAI-compatible service, or Ollama / LM Studio running on this PC (fully offline).'}
            </p>
            <Button variant="accent" onClick={() => openPage('/settings')}>
              <Settings size={13} /> {tr ? 'Ayarlardan bağla' : 'Connect in Settings'}
            </Button>
          </div>
        </Empty>
      </ToolBody>
    );

  return (
    <ToolBody>
      <Toolbar>
        <span className="font-mono text-2xs text-faint">{p?.model || p?.preset}</span>
        <div className="ml-auto flex gap-1">
          {last && <CopyButton text={last} compact />}
          {last && <SendTo payload={() => ({ type: 'text', text: last })} />}
          <Button variant="ghost" disabled={!msgs.length || busy} onClick={() => setMsgs([])}>
            <Eraser size={13} /> {tr ? 'Yeni sohbet' : 'New chat'}
          </Button>
        </div>
      </Toolbar>
      <div className="flex min-h-64 flex-1 flex-col gap-3 overflow-auto rounded-lg border border-line bg-sunken p-3">
        {msgs.length === 0 && <p className="m-auto text-xs text-faint">{tr ? 'Bir şey sorun veya metin yapıştırıp aşağıdan bir işlem seçin.' : 'Ask something, or paste text and pick an action below.'}</p>}
        {msgs.map((m, i) => (
          <div key={i} className={cx('flex gap-2', m.role === 'user' && 'flex-row-reverse')}>
            <span className={cx('grid size-6 shrink-0 place-items-center rounded-full', m.role === 'user' ? 'bg-surface-2 text-muted' : 'bg-accent text-accent-fg')}>
              {m.role === 'user' ? <User size={13} /> : <Bot size={13} />}
            </span>
            <div className={cx('max-w-[80%] whitespace-pre-wrap break-words rounded-xl px-3 py-2 text-xs leading-relaxed', m.role === 'user' ? 'bg-surface-2' : 'bg-surface')}>
              {m.content.length > 1200 && m.role === 'user' ? `${m.content.slice(0, 1200)}…` : m.content || <span className="animate-pulse text-faint">…</span>}
            </div>
          </div>
        ))}
        <div ref={end} />
      </div>
      {err && <p className="text-2xs text-err">{err}</p>}
      <div className="flex flex-wrap gap-1">
        {ACTIONS.map((a) => (
          <Button key={a.id} variant="ghost" disabled={!draft.trim() || busy} onClick={() => void action(a)}>
            {tr ? a.tr : a.en}
          </Button>
        ))}
      </div>
      <div className="flex gap-2">
        <textarea
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing && (e.preventDefault(), void run(draft))}
          rows={3}
          placeholder={tr ? 'Mesaj yazın (Enter gönderir, Shift+Enter yeni satır)' : 'Message (Enter sends, Shift+Enter for a new line)'}
          className="min-w-0 flex-1 resize-y rounded-lg border border-line bg-sunken px-3 py-2 text-xs outline-none focus:border-accent"
        />
        <div className="flex flex-col gap-1">
          {busy ? (
            <Button onClick={() => abort.current?.abort()}>
              <Square size={13} />
            </Button>
          ) : (
            <Button variant="accent" onClick={() => void run(draft)} disabled={!draft.trim()}>
              <Send size={13} />
            </Button>
          )}
          <label className="grid h-7 cursor-pointer place-items-center rounded-md text-muted hover:bg-surface-2" title={tr ? 'Metin dosyası ekle' : 'Attach a text file'}>
            <Paperclip size={13} />
            <input
              type="file"
              accept=".txt,.md,.csv,.json,.log,.js,.ts,.py,.html,.css,.xml,.yml,.yaml"
              className="hidden"
              onChange={(e) => void e.target.files?.[0]?.text().then((t) => setDraft((d) => `${d}${d ? '\n\n' : ''}${t}`))}
            />
          </label>
        </div>
      </div>
    </ToolBody>
  );
}
