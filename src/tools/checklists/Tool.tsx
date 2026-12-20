import { useEffect, useRef, useState } from 'react';
import { Check, Plus, RotateCcw, Trash2, X } from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import { kvGet, kvSet } from '@/lib/storage';
import { Button, CopyButton, cx, IconButton, Input, Panel, Select, ToolBody } from '@/design/ui';
import type { ToolProps } from '@/lib/types';
import { uuidV4 } from '@/tools/id-generator/core';

interface Item {
  id: string;
  text: string;
  done: boolean;
}
interface List {
  id: string;
  name: string;
  items: Item[];
}

const TEMPLATES: Record<string, { tr: string; en: string; items: string[] }> = {
  shopping: { tr: 'Haftalık alışveriş', en: 'Weekly groceries', items: ['Ekmek', 'Süt', 'Yumurta', 'Peynir', 'Domates', 'Salatalık', 'Meyve', 'Makarna', 'Pirinç', 'Zeytinyağı', 'Çay', 'Deterjan'] },
  travel: { tr: 'Tatil bavulu', en: 'Holiday packing', items: ['Kimlik / pasaport', 'Şarj aletleri', 'Powerbank', 'Diş fırçası', 'Güneş kremi', 'Güneş gözlüğü', 'Mayo', 'İlaçlar', 'Kulaklık', 'Priz adaptörü', 'Rezervasyon belgeleri'] },
  moving: { tr: 'Taşınma', en: 'Moving house', items: ['Nakliye firması', 'Koli ve bant', 'Elektrik aboneliği', 'Su aboneliği', 'Doğalgaz aboneliği', 'İnternet nakli', 'Adres değişikliği (e-Devlet)', 'Banka adres güncelleme', 'Eski evin temizliği'] },
  baby: { tr: 'Bebek çantası', en: 'Baby bag', items: ['Bez', 'Islak mendil', 'Yedek kıyafet', 'Biberon', 'Mama', 'Emzik', 'Pişik kremi', 'Battaniye'] },
};

const KEY = 'checklists.v1';
const newList = (name: string, items: string[] = []): List => ({ id: uuidV4(), name, items: items.map((t) => ({ id: uuidV4(), text: t, done: false })) });

export default function Checklists({ input }: ToolProps) {
  const { lang } = useI18n();
  const tr = lang === 'tr';
  const [lists, setLists] = useState<List[] | null>(null);
  const [sel, setSel] = useState<string | null>(null);
  const [draft, setDraft] = useState('');
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => {
    void kvGet<List[]>(KEY, []).then((l) => {
      const init = l.length ? l : [newList(TEMPLATES.shopping[lang], TEMPLATES.shopping.items)];
      setLists(init);
      setSel(init[0].id);
    });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const save = (l: List[]) => {
    setLists(l);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => void kvSet(KEY, l), 300);
  };

  useEffect(() => {
    if (!lists || !input?.text) return;
    const l = newList(tr ? 'Gelen liste' : 'Imported', input.text.split(/\r?\n/).map((s) => s.replace(/^[-*•\d.)\s[\]x]+/i, '').trim()).filter(Boolean));
    save([l, ...lists]);
    setSel(l.id);
  }, [input, lists === null]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!lists) return null;
  const cur = lists.find((l) => l.id === sel) ?? lists[0];
  const upd = (fn: (l: List) => List) => save(lists.map((l) => (l.id === cur.id ? fn(l) : l)));
  const done = cur?.items.filter((i) => i.done).length ?? 0;

  return (
    <ToolBody>
      <div className="grid min-h-0 flex-1 gap-3 lg:grid-cols-[240px_1fr]">
        <Panel label={tr ? 'Listeler' : 'Lists'} bodyClassName="flex flex-col p-1.5">
          {lists.map((l) => (
            <button key={l.id} type="button" onClick={() => setSel(l.id)} className={cx('flex items-center gap-2 rounded-md px-2.5 py-2 text-left text-[12.5px]', l.id === cur?.id ? 'bg-surface-2' : 'hover:bg-surface-2/50')}>
              <span className="flex-1 truncate">{l.name}</span>
              <span className="font-mono text-2xs text-faint">
                {l.items.filter((i) => i.done).length}/{l.items.length}
              </span>
            </button>
          ))}
          <div className="mt-2 flex flex-col gap-1 border-t border-line pt-2">
            <Button variant="ghost" onClick={() => (save([...lists, newList(tr ? 'Yeni liste' : 'New list')]), setSel(null))}>
              <Plus size={13} /> {tr ? 'Boş liste' : 'Empty list'}
            </Button>
            <Select
              value=""
              onChange={(k) => {
                if (!k) return;
                const l = newList(TEMPLATES[k][lang], TEMPLATES[k].items);
                save([...lists, l]);
                setSel(l.id);
              }}
              options={[{ value: '', label: tr ? '+ Şablondan' : '+ From template' }, ...Object.entries(TEMPLATES).map(([k, t]) => ({ value: k, label: t[lang] }))]}
            />
          </div>
        </Panel>
        {cur && (
          <Panel
            label={
              <input value={cur.name} onChange={(e) => upd((l) => ({ ...l, name: e.target.value }))} className="bg-transparent text-xs font-medium text-fg outline-none" />
            }
            actions={
              <>
                <span className="mr-2 font-mono text-2xs text-faint">
                  {done}/{cur.items.length}
                </span>
                <CopyButton text={cur.items.map((i) => `${i.done ? '[x]' : '[ ]'} ${i.text}`).join('\n')} compact />
                <IconButton label={tr ? 'İşaretleri sıfırla' : 'Uncheck all'} onClick={() => upd((l) => ({ ...l, items: l.items.map((i) => ({ ...i, done: false })) }))}>
                  <RotateCcw size={13} />
                </IconButton>
                <IconButton
                  label={tr ? 'Listeyi sil' : 'Delete list'}
                  onClick={() => {
                    if (!confirm(tr ? 'Liste silinsin mi?' : 'Delete list?')) return;
                    save(lists.filter((l) => l.id !== cur.id));
                    setSel(null);
                  }}
                >
                  <Trash2 size={13} />
                </IconButton>
              </>
            }
            bodyClassName="flex flex-col"
          >
            <div className="h-1 bg-line">
              <div className="h-full bg-accent transition-[width]" style={{ width: `${cur.items.length ? (done / cur.items.length) * 100 : 0}%` }} />
            </div>
            <form
              className="flex gap-2 border-b border-line p-2"
              onSubmit={(e) => {
                e.preventDefault();
                if (!draft.trim()) return;
                upd((l) => ({ ...l, items: [...l.items, { id: uuidV4(), text: draft.trim(), done: false }] }));
                setDraft('');
              }}
            >
              <Input value={draft} onChange={(e) => setDraft(e.target.value)} placeholder={tr ? 'Öğe ekle ve Enter’a bas' : 'Add an item and press Enter'} className="flex-1" />
            </form>
            <div className="flex-1 overflow-auto p-1">
              {[...cur.items.filter((i) => !i.done), ...cur.items.filter((i) => i.done)].map((it) => (
                <div key={it.id} className="group flex items-center gap-2.5 rounded-md px-2 py-1.5 hover:bg-surface-2/50">
                  <button
                    type="button"
                    aria-pressed={it.done}
                    onClick={() => upd((l) => ({ ...l, items: l.items.map((x) => (x.id === it.id ? { ...x, done: !x.done } : x)) }))}
                    className={cx('grid size-4.5 shrink-0 place-items-center rounded-[4px] border transition-colors', it.done ? 'border-accent bg-accent text-accent-fg' : 'border-line-strong')}
                  >
                    {it.done && <Check size={12} strokeWidth={3} />}
                  </button>
                  <span className={cx('flex-1 text-[13px]', it.done && 'text-faint line-through')}>{it.text}</span>
                  <IconButton label="remove" className="size-6 opacity-0 group-hover:opacity-100" onClick={() => upd((l) => ({ ...l, items: l.items.filter((x) => x.id !== it.id) }))}>
                    <X size={12} />
                  </IconButton>
                </div>
              ))}
            </div>
          </Panel>
        )}
      </div>
    </ToolBody>
  );
}
