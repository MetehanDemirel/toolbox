import { useEffect, useState } from 'react';
import { useI18n } from '@/lib/i18n';
import { CopyButton, cx, Field, Input, KVList, Metrics, Panel, Select, Status, ToolBody } from '@/design/ui';
import type { ToolProps } from '@/lib/types';
import { compressV6, expandV6, parseV4, split, v4Info, v6Network } from './core';

export default function SubnetCalc({ input }: ToolProps) {
  const { lang } = useI18n();
  const tr = lang === 'tr';
  const [raw, setRaw] = useState('192.168.1.130/26');
  const [to, setTo] = useState(28);
  useEffect(() => {
    if (input?.text) setRaw(input.text.trim());
  }, [input]);

  const isV6 = raw.includes(':');
  const v4 = !isV6 ? parseV4(raw) : null;
  const info = v4 && v4Info(v4.ip, v4.prefix);
  const v6full = isV6 ? expandV6(raw) : null;
  const v6prefix = Number(raw.split('/')[1] ?? 64);
  const subs = v4 && to > v4.prefix ? split(v4.ip, v4.prefix, to) : [];
  const fmt = (n: number) => n.toLocaleString(lang);

  return (
    <ToolBody>
      <Input value={raw} onChange={(e) => setRaw(e.target.value)} autoFocus className={cx('h-12 px-4 font-mono text-xl', raw && !info && !v6full && 'border-err')} placeholder="10.0.0.0/16 · 192.168.1.10 255.255.255.0 · 2001:db8::/48" />
      {info && (
        <>
          <Metrics
            items={[
              { label: tr ? 'Ağ' : 'Network', value: `${info.network}/${info.prefix}`, accent: true },
              { label: tr ? 'Kullanılabilir host' : 'Usable hosts', value: fmt(info.hosts) },
              { label: tr ? 'Maske' : 'Mask', value: info.mask },
              { label: tr ? 'Yayın' : 'Broadcast', value: info.broadcast },
            ]}
          />
          <div className="grid gap-3 lg:grid-cols-2">
            <Panel label={tr ? 'Ayrıntılar' : 'Details'}>
              <KVList
                rows={[
                  [tr ? 'İlk host' : 'First host', info.firstHost, info.firstHost],
                  [tr ? 'Son host' : 'Last host', info.lastHost, info.lastHost],
                  [tr ? 'Toplam adres' : 'Total addresses', fmt(info.total)],
                  ['Wildcard', info.wildcard, info.wildcard],
                  [tr ? 'Sınıf' : 'Class', info.cls],
                  [tr ? 'Tür' : 'Scope', info.privateRange ? `${tr ? 'Özel' : 'Private'} (${info.privateRange})` : tr ? 'Genel' : 'Public'],
                  [tr ? 'İkili' : 'Binary', <span className="text-2xs">{info.binary}</span>],
                ]}
              />
            </Panel>
            <Panel
              label={tr ? 'Alt ağlara böl' : 'Split into subnets'}
              actions={
                <div className="flex items-center gap-1">
                  <Select value={String(to)} onChange={(v) => setTo(+v)} options={Array.from({ length: 32 - info.prefix }, (_, i) => info.prefix + i + 1).map((p) => ({ value: String(p), label: `/${p} · ${fmt(2 ** (p - info.prefix))}` }))} className="w-32" />
                  <CopyButton text={subs.join('\n')} compact />
                </div>
              }
              bodyClassName="max-h-80 overflow-auto"
            >
              <div className="grid grid-cols-2 gap-x-4 p-3 font-mono text-xs">
                {subs.map((s) => (
                  <span key={s} className="py-0.5">
                    {s}
                  </span>
                ))}
              </div>
            </Panel>
          </div>
        </>
      )}
      {v6full && (
        <Panel label="IPv6">
          <KVList
            rows={[
              [tr ? 'Açık yazım' : 'Expanded', v6full, v6full],
              [tr ? 'Kısa yazım' : 'Compressed', compressV6(v6full), compressV6(v6full)],
              [tr ? 'Ağ' : 'Network', `${v6Network(v6full, v6prefix)}/${v6prefix}`, `${v6Network(v6full, v6prefix)}/${v6prefix}`],
              [tr ? 'Adres sayısı' : 'Addresses', `2^${128 - v6prefix}`],
            ]}
          />
        </Panel>
      )}
      <Field label={tr ? 'Hızlı CIDR' : 'Quick CIDR'}>
        <div className="flex flex-wrap gap-1">
          {[8, 16, 20, 24, 25, 26, 27, 28, 29, 30, 32].map((p) => (
            <button key={p} type="button" onClick={() => setRaw(`${raw.split('/')[0].split(' ')[0]}/${p}`)} className="h-7 rounded-md px-2 font-mono text-xs text-muted hover:bg-surface-2 hover:text-fg">
              /{p}
            </button>
          ))}
        </div>
      </Field>
      <Status items={[isV6 ? 'IPv6' : 'IPv4']} />
    </ToolBody>
  );
}
