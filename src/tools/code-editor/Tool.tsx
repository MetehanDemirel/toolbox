import { useEffect, useRef, useState } from 'react';
import { FilePlus, FolderOpen, Save, WrapText, X } from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import { settings } from '@/lib/settings';
import { kvGet, kvSet } from '@/lib/storage';
import { Button, cx, downloadBlob, IconButton, Select, Status, Toggle, ToolBody, Toolbar } from '@/design/ui';
import type { ToolProps } from '@/lib/types';
import { monaco } from './monaco';
import { languageFor, sniff } from './core';

interface Tab {
  id: number;
  name: string;
  lang: string;
  text: string;
  saved: string;
  handle?: FileSystemFileHandle;
}

const LANGS = ['plaintext', 'typescript', 'javascript', 'json', 'html', 'css', 'scss', 'markdown', 'python', 'rust', 'go', 'java', 'csharp', 'cpp', 'php', 'sql', 'yaml', 'xml', 'shell', 'powershell', 'dockerfile', 'ini'];
let seq = 1;

type Picker = { showOpenFilePicker?: (o?: unknown) => Promise<FileSystemFileHandle[]>; showSaveFilePicker?: (o?: unknown) => Promise<FileSystemFileHandle> };
const fsa = window as unknown as Picker;

export default function CodeEditor({ input }: ToolProps) {
  const { lang: ui } = useI18n();
  const tr = ui === 'tr';
  const { theme, codeSize } = settings.use();
  const host = useRef<HTMLDivElement>(null);
  const editor = useRef<monaco.editor.IStandaloneCodeEditor | null>(null);
  const models = useRef(new Map<number, monaco.editor.ITextModel>());
  const [tabs, setTabs] = useState<Tab[]>([]);
  const [active, setActive] = useState(0);
  const [wrap, setWrap] = useState(false);
  const [minimap, setMinimap] = useState(true);
  const [cursor, setCursor] = useState('1:1');
  const [msg, setMsg] = useState('');
  const tab = tabs.find((t) => t.id === active);

  // Restore unsaved scratch tabs (files opened from disk are not stored).
  useEffect(() => {
    void kvGet<Omit<Tab, 'handle'>[]>('editor-tabs', []).then((saved) => {
      const list: Tab[] = saved.length ? saved.map((t) => ({ ...t, id: seq++ })) : [{ id: seq++, name: 'untitled.ts', lang: 'typescript', text: '// toolbox editor\n', saved: '' }];
      if (input?.text) list.unshift({ id: seq++, name: 'pasted', lang: sniff(input.text), text: input.text, saved: '' });
      setTabs(list);
      setActive(list[0].id);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!tabs.length) return;
    const id = setTimeout(() => void kvSet('editor-tabs', tabs.filter((t) => !t.handle).slice(0, 20).map(({ handle: _h, ...t }) => t)), 600);
    return () => clearTimeout(id);
  }, [tabs]);

  useEffect(() => {
    if (!host.current) return;
    const ed = monaco.editor.create(host.current, {
      automaticLayout: true,
      fontFamily: '"Geist Mono Variable", "Cascadia Code", Consolas, monospace',
      fontSize: codeSize + 0.5,
      fontLigatures: true,
      smoothScrolling: true,
      scrollBeyondLastLine: false,
      bracketPairColorization: { enabled: true },
      renderWhitespace: 'selection',
      padding: { top: 8 },
    });
    ed.onDidChangeCursorPosition((e) => setCursor(`${e.position.lineNumber}:${e.position.column}`));
    editor.current = ed;
    return () => {
      ed.dispose();
      models.current.forEach((m) => m.dispose());
      models.current.clear();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    monaco.editor.setTheme(theme === 'light' || theme === 'paper' ? 'vs' : theme === 'contrast' ? 'hc-black' : 'toolbox-dark');
    editor.current?.updateOptions({ fontSize: codeSize + 0.5, wordWrap: wrap ? 'on' : 'off', minimap: { enabled: minimap } });
  }, [theme, codeSize, wrap, minimap]);

  // Swap the editor's model when the active tab changes.
  useEffect(() => {
    const ed = editor.current;
    if (!ed || !tab) return;
    let m = models.current.get(tab.id);
    if (!m) {
      m = monaco.editor.createModel(tab.text, tab.lang);
      const id = tab.id;
      m.onDidChangeContent(() => setTabs((ts) => ts.map((t) => (t.id === id ? { ...t, text: models.current.get(id)!.getValue() } : t))));
      models.current.set(tab.id, m);
    }
    ed.setModel(m);
    ed.focus();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, tabs.length]);

  const setLang = (l: string) => {
    const m = models.current.get(active);
    if (m) monaco.editor.setModelLanguage(m, l);
    setTabs((ts) => ts.map((t) => (t.id === active ? { ...t, lang: l } : t)));
  };

  const addTab = (t: Omit<Tab, 'id'>) => {
    const id = seq++;
    setTabs((ts) => [...ts, { ...t, id }]);
    setActive(id);
  };

  const open = async () => {
    if (fsa.showOpenFilePicker) {
      try {
        for (const h of await fsa.showOpenFilePicker({ multiple: true })) {
          const f = await h.getFile();
          const text = await f.text();
          addTab({ name: f.name, lang: languageFor(f.name), text, saved: text, handle: h });
        }
      } catch {
        /* cancelled */
      }
      return;
    }
    const inp = document.createElement('input');
    inp.type = 'file';
    inp.multiple = true;
    inp.onchange = async () => {
      for (const f of [...(inp.files ?? [])]) {
        const text = await f.text();
        addTab({ name: f.name, lang: languageFor(f.name), text, saved: text });
      }
    };
    inp.click();
  };

  const save = async (as = false) => {
    if (!tab) return;
    const text = models.current.get(tab.id)?.getValue() ?? tab.text;
    try {
      let h = as ? undefined : tab.handle;
      if (!h && fsa.showSaveFilePicker) h = await fsa.showSaveFilePicker({ suggestedName: tab.name });
      if (h) {
        const w = await h.createWritable();
        await w.write(text);
        await w.close();
        const name = (await h.getFile()).name;
        setTabs((ts) => ts.map((t) => (t.id === tab.id ? { ...t, handle: h, name, saved: text, lang: t.lang === 'plaintext' ? languageFor(name) : t.lang } : t)));
        setMsg(tr ? `${name} kaydedildi` : `Saved ${name}`);
      } else {
        downloadBlob(text, tab.name);
        setTabs((ts) => ts.map((t) => (t.id === tab.id ? { ...t, saved: text } : t)));
      }
    } catch {
      /* cancelled */
    }
  };

  const close = (id: number) => {
    const t = tabs.find((x) => x.id === id);
    if (t && t.text !== t.saved && t.handle && !confirm(tr ? `${t.name} kaydedilmedi. Kapatılsın mı?` : `${t.name} has unsaved changes. Close it?`)) return;
    models.current.get(id)?.dispose();
    models.current.delete(id);
    const rest = tabs.filter((x) => x.id !== id);
    setTabs(rest.length ? rest : [{ id: seq++, name: 'untitled.txt', lang: 'plaintext', text: '', saved: '' }]);
    if (id === active) setActive(rest[0]?.id ?? seq - 1);
  };

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey)) return;
      if (e.key === 's') {
        e.preventDefault();
        void save(e.shiftKey);
      } else if (e.key === 'o') {
        e.preventDefault();
        void open();
      }
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  });

  return (
    <ToolBody>
      <Toolbar>
        <Button variant="ghost" onClick={() => addTab({ name: 'untitled.txt', lang: 'plaintext', text: '', saved: '' })}><FilePlus size={13} /> {tr ? 'Yeni' : 'New'}</Button>
        <Button variant="ghost" onClick={() => void open()}><FolderOpen size={13} /> {tr ? 'Aç' : 'Open'} <span className="text-faint">Ctrl+O</span></Button>
        <Button variant="ghost" onClick={() => void save()}><Save size={13} /> {tr ? 'Kaydet' : 'Save'} <span className="text-faint">Ctrl+S</span></Button>
        <Button variant="ghost" onClick={() => void editor.current?.getAction('editor.action.formatDocument')?.run()}>{tr ? 'Biçimlendir' : 'Format'} <span className="text-faint">Shift+Alt+F</span></Button>
        <Select value={tab?.lang ?? 'plaintext'} onChange={setLang} options={LANGS.map((l) => ({ value: l, label: l }))} />
        <Toggle checked={wrap} onChange={setWrap} label={<span className="flex items-center gap-1"><WrapText size={12} /> {tr ? 'Satır kaydır' : 'Wrap'}</span>} />
        <Toggle checked={minimap} onChange={setMinimap} label={tr ? 'Mini harita' : 'Minimap'} />
      </Toolbar>
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-lg border border-line">
        <div className="flex shrink-0 overflow-x-auto border-b border-line bg-sunken">
          {tabs.map((t) => (
            <div key={t.id} className={cx('group flex shrink-0 items-center gap-1 border-r border-line pl-3 pr-1 text-xs', t.id === active ? 'bg-surface text-fg' : 'text-muted hover:text-fg')}>
              <button type="button" onClick={() => setActive(t.id)} className="py-1.5">
                {t.name}
                {t.text !== t.saved && <span className="ml-1 text-accent">●</span>}
              </button>
              <IconButton label={tr ? 'Kapat' : 'Close'} onClick={() => close(t.id)} className="opacity-50 group-hover:opacity-100"><X size={11} /></IconButton>
            </div>
          ))}
        </div>
        <div ref={host} className="min-h-[420px] flex-1" />
      </div>
      <Status items={[tab?.handle ? (tr ? 'Diskteki dosya' : 'File on disk') : tr ? 'Taslak (otomatik saklanır)' : 'Scratch (auto-kept)', tab?.lang, `${tr ? 'Satır:Sütun' : 'Ln:Col'} ${cursor}`, msg]} />
    </ToolBody>
  );
}
