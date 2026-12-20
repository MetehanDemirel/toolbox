import { useEffect, useState } from 'react';
import { useI18n } from '@/lib/i18n';
import { CopyButton, cx, Input, KVList, Panel, Toggle, ToolBody } from '@/design/ui';
import type { ToolProps } from '@/lib/types';
import { applyUmask, fromOctal, fromSymbolic, toOctal, toSymbolic, toUgo } from './core';

const WHO = [
  { tr: 'Sahip', en: 'Owner', shift: 6 },
  { tr: 'Grup', en: 'Group', shift: 3 },
  { tr: 'Diğer', en: 'Others', shift: 0 },
];
const PERMS = [
  { tr: 'Okuma', en: 'Read', bit: 4 },
  { tr: 'Yazma', en: 'Write', bit: 2 },
  { tr: 'Çalıştırma', en: 'Execute', bit: 1 },
];
const COMMON = [
  { m: 0o644, tr: 'Dosya (varsayılan)', en: 'File (default)' },
  { m: 0o755, tr: 'Klasör / betik', en: 'Directory / script' },
  { m: 0o600, tr: 'Gizli dosya (SSH anahtarı)', en: 'Private file (SSH key)' },
  { m: 0o700, tr: 'Gizli klasör (~/.ssh)', en: 'Private dir (~/.ssh)' },
  { m: 0o775, tr: 'Grup yazabilir', en: 'Group-writable' },
  { m: 0o1777, tr: '/tmp (sticky)', en: '/tmp (sticky)' },
];

export default function Chmod({ input }: ToolProps) {
  const { lang } = useI18n();
  const tr = lang === 'tr';
  const [mode, setMode] = useState(0o755);
  const [octalText, setOctalText] = useState('755');
  const [symText, setSymText] = useState('rwxr-xr-x');
  const [umask, setUmask] = useState('022');

  const set = (m: number) => {
    setMode(m);
    setOctalText(toOctal(m));
    setSymText(toSymbolic(m));
  };

  useEffect(() => {
    const t = input?.text?.trim();
    if (!t) return;
    const m = fromOctal(t.replace(/^chmod\s+/, '').split(/\s/)[0]) ?? fromSymbolic(t);
    if (m !== null) set(m);
  }, [input]);

  const toggleBit = (bit: number) => set(mode ^ bit);
  const um = fromOctal(umask.padStart(3, '0'));

  return (
    <ToolBody>
      <div className="grid gap-3 lg:grid-cols-[1fr_340px]">
        <Panel bodyClassName="p-4">
          <div className="mb-4 flex flex-wrap items-end gap-6">
            <label className="flex flex-col gap-1">
              <span className="text-2xs text-faint">{tr ? 'Sekizlik' : 'Octal'}</span>
              <input
                value={octalText}
                onChange={(e) => {
                  setOctalText(e.target.value);
                  const m = fromOctal(e.target.value);
                  if (m !== null) {
                    setMode(m);
                    setSymText(toSymbolic(m));
                  }
                }}
                className={cx(
                  'h-14 w-32 rounded-md border bg-sunken text-center font-mono text-3xl tracking-widest outline-none focus:border-accent',
                  fromOctal(octalText) === null ? 'border-err' : 'border-line',
                )}
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-2xs text-faint">{tr ? 'Sembolik' : 'Symbolic'}</span>
              <input
                value={symText}
                onChange={(e) => {
                  setSymText(e.target.value);
                  const m = fromSymbolic(e.target.value);
                  if (m !== null) {
                    setMode(m);
                    setOctalText(toOctal(m));
                  }
                }}
                className={cx(
                  'h-14 w-48 rounded-md border bg-sunken text-center font-mono text-2xl tracking-wider outline-none focus:border-accent',
                  fromSymbolic(symText) === null ? 'border-err' : 'border-line',
                )}
              />
            </label>
          </div>
          <table className="w-full max-w-lg text-xs">
            <thead>
              <tr className="text-faint">
                <th />
                {PERMS.map((p) => (
                  <th key={p.bit} className="pb-2 font-normal">
                    {tr ? p.tr : p.en}
                  </th>
                ))}
                <th className="pb-2 font-mono font-normal">#</th>
              </tr>
            </thead>
            <tbody>
              {WHO.map((w) => (
                <tr key={w.shift}>
                  <td className="py-1.5 pr-3 text-muted">{tr ? w.tr : w.en}</td>
                  {PERMS.map((p) => {
                    const bit = p.bit << w.shift;
                    const on = !!(mode & bit);
                    return (
                      <td key={p.bit} className="text-center">
                        <button
                          type="button"
                          aria-pressed={on}
                          onClick={() => toggleBit(bit)}
                          className={cx(
                            'size-9 rounded-md border font-mono text-sm transition-colors',
                            on ? 'border-accent/60 bg-accent-soft text-accent' : 'border-line text-faint hover:text-muted',
                          )}
                        >
                          {on ? 'rwx'[2 - Math.log2(p.bit)] : '–'}
                        </button>
                      </td>
                    );
                  })}
                  <td className="text-center font-mono text-lg">{(mode >> w.shift) & 7}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="mt-4 flex flex-wrap gap-4">
            <Toggle checked={!!(mode & 0o4000)} onChange={() => toggleBit(0o4000)} label="setuid" />
            <Toggle checked={!!(mode & 0o2000)} onChange={() => toggleBit(0o2000)} label="setgid" />
            <Toggle checked={!!(mode & 0o1000)} onChange={() => toggleBit(0o1000)} label="sticky" />
          </div>
        </Panel>
        <div className="flex flex-col gap-3">
          <Panel label={tr ? 'Komutlar' : 'Commands'}>
            <KVList
              rows={[
                ['chmod', `chmod ${toOctal(mode)} dosya`, `chmod ${toOctal(mode)} `],
                [tr ? 'ugo biçimi' : 'ugo form', `chmod ${toUgo(mode)}`, `chmod ${toUgo(mode)} `],
                ['ls -l', `-${toSymbolic(mode)}`, `-${toSymbolic(mode)}`],
              ]}
            />
          </Panel>
          <Panel label={tr ? 'Sık kullanılanlar' : 'Common'} bodyClassName="p-1.5">
            {COMMON.map((c) => (
              <button
                key={c.m}
                type="button"
                onClick={() => set(c.m)}
                className={cx(
                  'flex w-full items-center gap-3 rounded-md px-2 py-1.5 text-left text-xs',
                  c.m === mode ? 'bg-surface-2 text-fg' : 'text-muted hover:bg-surface-2/60',
                )}
              >
                <span className="w-10 font-mono text-accent">{toOctal(c.m)}</span>
                <span className="font-mono text-faint">{toSymbolic(c.m)}</span>
                <span className="ml-auto">{tr ? c.tr : c.en}</span>
              </button>
            ))}
          </Panel>
          <Panel label="umask" bodyClassName="flex items-center gap-3 p-3">
            <Input value={umask} onChange={(e) => setUmask(e.target.value)} className="w-20 text-center font-mono" />
            {um !== null && (
              <span className="font-mono text-xs text-muted">
                {tr ? 'dosya' : 'file'} {toOctal(applyUmask(um, false))} · {tr ? 'klasör' : 'dir'} {toOctal(applyUmask(um, true))}
              </span>
            )}
            <span className="ml-auto">
              <CopyButton text={`umask ${umask}`} compact />
            </span>
          </Panel>
        </div>
      </div>
    </ToolBody>
  );
}
