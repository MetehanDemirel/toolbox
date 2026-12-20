import { useMemo, useState } from 'react';
import { FolderOpen, Undo2 } from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import { Button, cx, Field, Input, NumField, Panel, Segmented, Status, Toggle, ToolBody, Toolbar } from '@/design/ui';
import { NativeErrorBox } from '@/design/native-ui';
import { npost, pickPaths } from '@/lib/native';
import type { ToolProps } from '@/lib/types';
import { conflicts, plan, type FileRef, type Rule } from './core';

export default function BulkRenamer(_: ToolProps) {
  const { lang } = useI18n();
  const tr = lang === 'tr';
  const [files, setFiles] = useState<FileRef[]>([]);
  const [folder, setFolder] = useState('');
  const [rule, setRule] = useState<Rule>({ template: '{name}', find: '', replace: '', regex: false, caseMode: 'keep', start: 1, step: 1, ext: '' });
  const [sort, setSort] = useState<'name' | 'date'>('name');
  const [error, setError] = useState<unknown>(null);
  const [msg, setMsg] = useState('');
  const [canUndo, setCanUndo] = useState(false);

  const load = async (dir?: string) => {
    setError(null);
    try {
      const path = dir ?? (await pickPaths('folder', tr ? 'Yeniden adlandırılacak klasör' : 'Folder to rename in'))[0];
      if (!path) return;
      const list = await npost<{ name: string; path: string; dir: boolean; modified?: number; size: number }[]>('list', { path });
      setFolder(path);
      setFiles(list.filter((f) => !f.dir && !f.name.startsWith('.')));
    } catch (e) {
      setError(e);
    }
  };

  const ordered = useMemo(() => [...files].sort((a, b) => (sort === 'date' ? (a.modified ?? 0) - (b.modified ?? 0) : a.name.localeCompare(b.name, 'tr', { numeric: true }))), [files, sort]);
  const names = useMemo(() => plan(ordered, rule), [ordered, rule]);
  const clash = useMemo(() => conflicts(names), [names]);
  const changes = ordered.filter((f, i) => f.name !== names[i]).length;

  const apply = async () => {
    try {
      const sep = folder.includes('\\') ? '\\' : '/';
      const ops = ordered.map((f, i) => [f.path, `${folder.replace(/[\\/]$/, '')}${sep}${names[i]}`] as [string, string]).filter(([a, b]) => a !== b);
      const res = await npost<{ ok: boolean }[]>('rename', { ops });
      const ok = res.filter((r) => r.ok).length;
      setMsg(tr ? `${ok}/${ops.length} dosya yeniden adlandırıldı` : `${ok}/${ops.length} files renamed`);
      setCanUndo(ok > 0);
      await load(folder);
    } catch (e) {
      setError(e);
    }
  };
  const undo = async () => {
    const r = await npost<{ restored: number }>('rename/undo');
    setMsg(tr ? `${r.restored} dosya geri alındı` : `${r.restored} files restored`);
    setCanUndo(false);
    await load(folder);
  };

  const set = (p: Partial<Rule>) => setRule({ ...rule, ...p });
  return (
    <ToolBody>
      <Toolbar>
        <Button variant="accent" onClick={() => void load()}><FolderOpen size={13} /> {tr ? 'Klasör seç' : 'Choose folder'}</Button>
        {folder && <Status items={[folder, `${files.length} ${tr ? 'dosya' : 'files'}`]} />}
      </Toolbar>
      <NativeErrorBox error={error} />
      {files.length > 0 && (
        <div className="grid min-h-0 flex-1 gap-3 lg:grid-cols-[320px_1fr]">
          <Panel bodyClassName="flex flex-col gap-3 p-3">
            <Field label={tr ? 'Şablon: {name} {n} {n:3} {date} {today}' : 'Template: {name} {n} {n:3} {date} {today}'}>
              <Input value={rule.template} onChange={(e) => set({ template: e.target.value })} className="font-mono" />
            </Field>
            <div className="flex flex-wrap gap-1">
              {[['{name}', tr ? 'Aynı' : 'Same'], ['{name}-{n:2}', tr ? 'Ad + no' : 'Name + no'], ['{date}_{n:3}', tr ? 'Tarih + no' : 'Date + no'], ['tatil-{n:3}', tr ? 'Metin + no' : 'Text + no']].map(([t, l]) => (
                <Button key={t} variant="ghost" onClick={() => set({ template: t })}>{l}</Button>
              ))}
            </div>
            <Toolbar>
              <NumField lang={lang} label={tr ? 'Başlangıç' : 'Start'} value={rule.start} onChange={(start) => set({ start })} className="w-16" />
              <NumField lang={lang} label={tr ? 'Artış' : 'Step'} value={rule.step} onChange={(step) => set({ step })} className="w-16" />
              <Segmented id="rsort" value={sort} onChange={setSort} options={[{ value: 'name', label: tr ? 'Ada göre' : 'By name' }, { value: 'date', label: tr ? 'Tarihe göre' : 'By date' }]} />
            </Toolbar>
            <Field label={tr ? 'Bul' : 'Find'}><Input value={rule.find} onChange={(e) => set({ find: e.target.value })} className="font-mono" /></Field>
            <Field label={tr ? 'Değiştir' : 'Replace with'}><Input value={rule.replace} onChange={(e) => set({ replace: e.target.value })} className="font-mono" /></Field>
            <Toggle checked={rule.regex} onChange={(regex) => set({ regex })} label={tr ? 'Düzenli ifade ($1 grupları)' : 'Regular expression ($1 groups)'} />
            <Segmented id="rcase" value={rule.caseMode} onChange={(caseMode) => set({ caseMode })} options={[{ value: 'keep', label: tr ? 'Aynı' : 'Keep' }, { value: 'lower', label: 'abc' }, { value: 'upper', label: 'ABC' }, { value: 'title', label: 'Abc' }, { value: 'slug', label: 'slug' }]} />
            <Field label={tr ? 'Yeni uzantı (boş = aynı)' : 'New extension (empty = keep)'}><Input value={rule.ext} onChange={(e) => set({ ext: e.target.value })} className="w-24 font-mono" /></Field>
            <Toolbar>
              <Button variant="accent" disabled={!changes || clash.size > 0} onClick={() => void apply()}>{tr ? `Yeniden adlandır (${changes})` : `Rename (${changes})`}</Button>
              {canUndo && <Button onClick={() => void undo()}><Undo2 size={13} /> {tr ? 'Geri al' : 'Undo'}</Button>}
            </Toolbar>
            <Status tone={clash.size ? 'err' : msg ? 'ok' : undefined} items={[clash.size > 0 && (tr ? `${clash.size} çakışan ad` : `${clash.size} clashing names`), msg]} />
          </Panel>
          <Panel label={tr ? 'Önizleme' : 'Preview'} bodyClassName="overflow-auto">
            <table className="w-full text-xs">
              <tbody className="divide-y divide-line">
                {ordered.map((f, i) => (
                  <tr key={f.path} className={cx(clash.has(i) && 'bg-err/10')}>
                    <td className="max-w-0 truncate px-3 py-1 text-muted">{f.name}</td>
                    <td className="w-6 text-faint">→</td>
                    <td className={cx('max-w-0 truncate px-3 font-mono', f.name !== names[i] ? 'text-fg' : 'text-faint', clash.has(i) && 'text-err')}>{names[i]}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Panel>
        </div>
      )}
    </ToolBody>
  );
}
