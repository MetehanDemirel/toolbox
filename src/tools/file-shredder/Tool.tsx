import { useState } from 'react';
import { FilePlus, ShieldAlert } from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import { Button, Input, Panel, Segmented, Status, ToolBody, Toolbar } from '@/design/ui';
import { NativeErrorBox } from '@/design/native-ui';
import { npost, pickPaths } from '@/lib/native';
import type { ToolProps } from '@/lib/types';

export default function FileShredder(_: ToolProps) {
  const { lang } = useI18n();
  const tr = lang === 'tr';
  const [paths, setPaths] = useState<string[]>([]);
  const [passes, setPasses] = useState<'1' | '3' | '7'>('1');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState<unknown>(null);
  const [result, setResult] = useState<{ path: string; ok: boolean; error?: string }[] | null>(null);
  const word = tr ? 'SİL' : 'DELETE';

  const add = async () => {
    try {
      const p = await pickPaths('files', tr ? 'Kalıcı olarak silinecek dosyalar' : 'Files to destroy');
      setPaths((x) => [...new Set([...x, ...p])]);
    } catch (e) {
      setError(e);
    }
  };
  const run = async () => {
    try {
      setResult(await npost('shred', { paths, passes: Number(passes) }));
      setPaths([]);
      setConfirm('');
    } catch (e) {
      setError(e);
    }
  };

  return (
    <ToolBody>
      <div className="flex items-start gap-2 rounded-lg border border-err/40 p-3 text-xs">
        <ShieldAlert size={15} className="mt-0.5 shrink-0 text-err" />
        <p className="text-muted">
          {tr
            ? 'Dosyalar rastgele veriyle üzerine yazılıp silinir; Geri Dönüşüm Kutusu’na gitmez ve geri getirilemez. SSD ve bulut klasörlerinde (OneDrive vb.) eski kopyalar kalabilir; en güvenli yol tam disk şifrelemedir (BitLocker).'
            : 'Files are overwritten with random data and deleted; they skip the Recycle Bin and cannot be recovered. On SSDs and synced folders (OneDrive etc.) old copies may survive; full-disk encryption (BitLocker) is the safest option.'}
        </p>
      </div>
      <Toolbar>
        <Button onClick={() => void add()}><FilePlus size={13} /> {tr ? 'Dosya seç' : 'Choose files'}</Button>
        <Segmented id="passes" value={passes} onChange={setPasses} options={[{ value: '1', label: tr ? '1 geçiş' : '1 pass' }, { value: '3', label: tr ? '3 geçiş' : '3 passes' }, { value: '7', label: tr ? '7 geçiş' : '7 passes' }]} />
      </Toolbar>
      <NativeErrorBox error={error} />
      {paths.length > 0 && (
        <Panel label={`${paths.length} ${tr ? 'dosya' : 'files'}`} bodyClassName="flex flex-col gap-3 p-3">
          <ul className="max-h-60 overflow-auto font-mono text-2xs text-muted">
            {paths.map((p) => (
              <li key={p} className="flex gap-2">
                <span className="flex-1 truncate">{p}</span>
                <button type="button" onClick={() => setPaths((x) => x.filter((y) => y !== p))} className="text-faint hover:text-fg">×</button>
              </li>
            ))}
          </ul>
          <Toolbar>
            <span className="text-xs text-muted">{tr ? `Onaylamak için “${word}” yazın:` : `Type “${word}” to confirm:`}</span>
            <Input value={confirm} onChange={(e) => setConfirm(e.target.value)} className="w-28 font-mono" />
            <Button variant="accent" className="bg-err text-white" disabled={confirm.trim().toLocaleUpperCase(tr ? 'tr-TR' : 'en-US') !== word} onClick={() => void run()}>{tr ? 'Kalıcı olarak yok et' : 'Destroy permanently'}</Button>
          </Toolbar>
        </Panel>
      )}
      {result && <Status tone={result.every((r) => r.ok) ? 'ok' : 'warn'} items={[tr ? `${result.filter((r) => r.ok).length}/${result.length} dosya yok edildi` : `${result.filter((r) => r.ok).length}/${result.length} destroyed`, ...result.filter((r) => !r.ok).map((r) => `${r.path}: ${r.error}`)]} />}
    </ToolBody>
  );
}
