import { useState } from 'react';
import { useI18n } from '@/lib/i18n';
import { Button, CopyButton, cx, Input, KVList, Panel, Segmented, Select, Status, ToolBody, Toolbar } from '@/design/ui';
import { NativeErrorBox, useNative } from '@/design/native-ui';
import { nget, npost } from '@/lib/native';
import type { ToolProps } from '@/lib/types';

export default function NetworkTools({ section = 'ping', input }: ToolProps) {
  if (section === 'dns') return <Dns initial={input?.text} />;
  if (section === 'ports') return <PortCheck />;
  if (section === 'lan') return <Lan />;
  return <Cmd kind={section === 'traceroute' ? 'traceroute' : 'ping'} initial={input?.text} />;
}

const hostOf = (s?: string) => (s ?? '').trim().replace(/^[a-z]+:\/\//i, '').split(/[/?#]/)[0].split('@').pop() ?? '';

function Cmd({ kind, initial }: { kind: 'ping' | 'traceroute'; initial?: string }) {
  const { lang } = useI18n();
  const tr = lang === 'tr';
  const [host, setHost] = useState(hostOf(initial) || '1.1.1.1');
  const [count, setCount] = useState<'4' | '10' | '20'>('4');
  const { data, error, loading, reload } = useNative(() => npost<{ output: string }>(kind, { host: hostOf(host), count: Number(count) }), [kind, host, count], false);
  // Pull latency numbers out of localized ping output ("time=12ms", "süre=12ms", "zaman<1ms").
  const times = (data?.output.match(/(?:time|süre|zaman|Zeit)[=<]\s*(\d+(?:[.,]\d+)?)\s*ms/gi) ?? []).map((m) => parseFloat(m.replace(/.*[=<]\s*/, '').replace(',', '.')));
  const sent = kind === 'ping' ? Number(count) : 0;
  return (
    <ToolBody>
      <Toolbar>
        <Input value={host} onChange={(e) => setHost(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && void reload()} placeholder="example.com" className="w-64 font-mono" />
        {kind === 'ping' && <Segmented id="pc" value={count} onChange={setCount} options={['4', '10', '20'].map((v) => ({ value: v as '4', label: `${v}×` }))} />}
        <Button variant="accent" disabled={loading} onClick={() => void reload()}>{loading ? (kind === 'ping' ? 'Ping…' : tr ? 'İzleniyor… (30 sn’ye kadar)' : 'Tracing… (up to 30 s)') : kind === 'ping' ? 'Ping' : tr ? 'Rotayı izle' : 'Trace route'}</Button>
      </Toolbar>
      <NativeErrorBox error={error} />
      {kind === 'ping' && data && (
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          {[[tr ? 'Yanıt' : 'Replies', `${times.length}/${sent}`], [tr ? 'Kayıp' : 'Loss', `${Math.round(((sent - times.length) / sent) * 100)}%`], [tr ? 'Ort.' : 'Avg', times.length ? `${(times.reduce((a, b) => a + b, 0) / times.length).toFixed(1)} ms` : '—'], ['Min / Max', times.length ? `${Math.min(...times)} / ${Math.max(...times)} ms` : '—']].map(([k, v]) => (
            <Panel key={k} bodyClassName="p-3"><p className="text-2xs text-faint">{k}</p><p className="font-mono text-lg">{v}</p></Panel>
          ))}
        </div>
      )}
      {data && (
        <Panel actions={<CopyButton text={data.output} />} className="flex-1">
          <pre className="overflow-auto whitespace-pre-wrap p-3 font-mono text-(length:--code-size)">{data.output}</pre>
        </Panel>
      )}
    </ToolBody>
  );
}

const TYPES = ['A', 'AAAA', 'MX', 'TXT', 'NS', 'CNAME', 'SOA', 'CAA', 'SRV', 'PTR'] as const;

function Dns({ initial }: { initial?: string }) {
  const { lang } = useI18n();
  const tr = lang === 'tr';
  const [name, setName] = useState(hostOf(initial) || 'example.com');
  const [kind, setKind] = useState<(typeof TYPES)[number]>('A');
  const { data, error, loading, reload } = useNative(async () => {
    const q = (k: string) => nget<{ ms: number; records: { type: string; ttl: number; data: string }[]; error?: string }>(`dns?name=${encodeURIComponent(hostOf(name))}&kind=${k}`);
    return kind === 'A' ? Promise.all(['A', 'AAAA', 'MX', 'TXT', 'NS'].map(async (k) => ({ k, ...(await q(k)) }))) : [{ k: kind, ...(await q(kind)) }];
  }, [name, kind], false);
  return (
    <ToolBody>
      <Toolbar>
        <Input value={name} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && void reload()} className="w-64 font-mono" />
        <Select value={kind} onChange={setKind} options={TYPES.map((t) => ({ value: t, label: t === 'A' ? (tr ? 'Hepsi (A, AAAA, MX, TXT, NS)' : 'All common') : t }))} />
        <Button variant="accent" disabled={loading} onClick={() => void reload()}>{tr ? 'Sorgula' : 'Look up'}</Button>
      </Toolbar>
      <NativeErrorBox error={error} />
      {data?.map((g) => (
        <Panel key={g.k} label={`${g.k} · ${g.ms} ms`}>
          {g.records.length ? <KVList rows={g.records.map((r) => [`${r.type} · TTL ${r.ttl}`, r.data, r.data])} /> : <p className="p-3 text-xs text-faint">{g.error ? (tr ? 'Kayıt yok' : 'No records') : '—'}</p>}
        </Panel>
      ))}
    </ToolBody>
  );
}

const COMMON = '21,22,23,25,53,80,110,143,443,445,587,993,995,1433,3306,3389,5432,5900,6379,8080,8443,27017';

function PortCheck() {
  const { lang } = useI18n();
  const tr = lang === 'tr';
  const [host, setHost] = useState('127.0.0.1');
  const [ports, setPorts] = useState(COMMON);
  const parse = () => ports.split(/[,\s]+/).flatMap((p) => {
    const [a, b] = p.split('-').map(Number);
    return b ? Array.from({ length: Math.min(1024, b - a + 1) }, (_, i) => a + i) : a ? [a] : [];
  });
  const { data, error, loading, reload } = useNative(() => npost<{ ip: string; results: { port: number; open: boolean; ms: number }[] }>('portscan', { host: hostOf(host), ports: parse() }), [host, ports], false);
  const open = data?.results.filter((r) => r.open) ?? [];
  return (
    <ToolBody>
      <Toolbar>
        <Input value={host} onChange={(e) => setHost(e.target.value)} className="w-48 font-mono" />
        <Input value={ports} onChange={(e) => setPorts(e.target.value)} className="min-w-72 flex-1 font-mono" />
        <Button variant="accent" disabled={loading} onClick={() => void reload()}>{loading ? '…' : tr ? 'Kontrol et' : 'Check'}</Button>
      </Toolbar>
      <p className="text-2xs text-faint">{tr ? 'Yalnızca kendi cihazlarınızı veya izniniz olan sistemleri tarayın.' : 'Only scan your own devices or systems you are allowed to test.'}</p>
      <NativeErrorBox error={error} />
      {data && (
        <Panel label={`${data.ip} · ${open.length} ${tr ? 'açık' : 'open'} / ${data.results.length}`} bodyClassName="flex flex-wrap gap-1.5 p-3">
          {data.results.map((r) => (
            <span key={r.port} className={cx('rounded px-1.5 py-0.5 font-mono text-2xs', r.open ? 'bg-ok/15 text-ok' : 'bg-surface-2 text-faint')}>{r.port}{r.open && ` · ${r.ms}ms`}</span>
          ))}
        </Panel>
      )}
    </ToolBody>
  );
}

const PORT_HINT: Record<number, string> = { 22: 'SSH', 80: 'web', 443: 'web', 445: 'Windows', 139: 'Windows', 62078: 'iPhone/iPad', 554: 'camera', 8080: 'web' };

function Lan() {
  const { lang } = useI18n();
  const tr = lang === 'tr';
  const ifs = useNative(() => nget<{ primary: string; interfaces: { name: string; ip: string; v6: boolean; loopback: boolean }[] }>('interfaces'), []);
  const scan = useNative(() => npost<{ self: string; devices: { ip: string; mac?: string; ports: number[] }[] }>('lanscan'), [], false);
  return (
    <ToolBody>
      <NativeErrorBox error={ifs.error} />
      {ifs.data && (
        <Panel label={tr ? 'Bu bilgisayarın adresleri' : 'This PC’s addresses'}>
          <KVList rows={ifs.data.interfaces.filter((i) => !i.loopback).map((i) => [i.name, <span key={i.ip} className={i.ip === ifs.data!.primary ? 'text-accent' : ''}>{i.ip}</span>, i.ip])} />
        </Panel>
      )}
      <Toolbar>
        <Button variant="accent" disabled={scan.loading} onClick={() => void scan.reload()}>{scan.loading ? (tr ? 'Taranıyor… (~10 sn)' : 'Scanning… (~10 s)') : tr ? 'Ağdaki cihazları bul' : 'Find devices on this network'}</Button>
        {scan.data && <Status items={[`${scan.data.devices.length} ${tr ? 'cihaz' : 'devices'}`]} />}
      </Toolbar>
      <NativeErrorBox error={scan.error} />
      {scan.data && (
        <Panel bodyClassName="overflow-auto">
          <table className="w-full text-xs">
            <thead className="text-left text-faint"><tr><th className="px-3 py-1.5">IP</th><th className="px-3">MAC</th><th className="px-3">{tr ? 'Açık portlar' : 'Open ports'}</th></tr></thead>
            <tbody className="divide-y divide-line">
              {scan.data.devices.map((d) => (
                <tr key={d.ip}>
                  <td className="px-3 py-1 font-mono">{d.ip}{d.ip === scan.data!.self && <span className="ml-1.5 text-accent">{tr ? '(bu PC)' : '(this PC)'}</span>}</td>
                  <td className="px-3 font-mono text-2xs text-muted">{d.mac ?? '—'}</td>
                  <td className="px-3 text-2xs">{d.ports.map((p) => `${p}${PORT_HINT[p] ? ` (${PORT_HINT[p]})` : ''}`).join(', ') || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Panel>
      )}
    </ToolBody>
  );
}
