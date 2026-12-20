import { useMemo, useState } from 'react';
import { RefreshCw, X } from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import { Button, cx, formatBytes, IconButton, Input, Panel, Status, Toggle, ToolBody, Toolbar } from '@/design/ui';
import { NativeErrorBox, useNative } from '@/design/native-ui';
import { nget, npost } from '@/lib/native';
import type { ToolProps } from '@/lib/types';

interface Proc { pid: number; name: string; cpu: number; mem: number; exe?: string }
interface Port { proto: string; addr: string; port: number; pid: number; process?: string }

export default function ProcessManager({ section = 'processes' }: ToolProps) {
  return section === 'ports' ? <Ports /> : <Processes />;
}

type Sort = 'cpu' | 'mem' | 'name' | 'pid';

function Processes() {
  const { lang } = useI18n();
  const tr = lang === 'tr';
  const { data, error, loading, reload } = useNative(() => nget<Proc[]>('processes'), []);
  const [q, setQ] = useState('');
  const [sort, setSort] = useState<Sort>('mem');
  const [group, setGroup] = useState(true);
  const [confirm, setConfirm] = useState<number | null>(null);
  const [msg, setMsg] = useState('');

  const rows = useMemo(() => {
    let list = (data ?? []).filter((p) => !q || p.name.toLowerCase().includes(q.toLowerCase()) || String(p.pid) === q);
    if (group) {
      const m = new Map<string, Proc & { count: number; pids: number[] }>();
      for (const p of list) {
        const g = m.get(p.name);
        if (g) {
          g.cpu += p.cpu;
          g.mem += p.mem;
          g.count++;
          g.pids.push(p.pid);
        } else m.set(p.name, { ...p, count: 1, pids: [p.pid] });
      }
      list = [...m.values()];
    }
    const k = sort;
    return [...list].sort((a, b) => (k === 'name' ? a.name.localeCompare(b.name) : (b[k] as number) - (a[k] as number)));
  }, [data, q, sort, group]);

  const kill = async (pids: number[]) => {
    let ok = 0;
    for (const pid of pids) ok += (await npost<{ killed: boolean }>('kill', { pid }).catch(() => ({ killed: false }))).killed ? 1 : 0;
    setMsg(tr ? `${ok}/${pids.length} işlem sonlandırıldı` : `${ok}/${pids.length} ended`);
    setConfirm(null);
    void reload();
  };

  const total = (data ?? []).reduce((a, p) => a + p.mem, 0);
  const th = (k: Sort, label: string, right = false) => (
    <th className={cx('cursor-pointer px-3 py-1.5 font-medium hover:text-fg', right && 'text-right', sort === k && 'text-accent')} onClick={() => setSort(k)}>{label}</th>
  );

  return (
    <ToolBody>
      <Toolbar>
        <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder={tr ? 'Ad veya PID ara' : 'Filter by name or PID'} className="w-56" />
        <Toggle checked={group} onChange={setGroup} label={tr ? 'Aynı adları grupla' : 'Group by name'} />
        <Button onClick={() => void reload()} disabled={loading}><RefreshCw size={13} /> {tr ? 'Yenile' : 'Refresh'}</Button>
        <Status items={[`${data?.length ?? 0} ${tr ? 'işlem' : 'processes'}`, formatBytes(total), msg]} />
      </Toolbar>
      <NativeErrorBox error={error} />
      <Panel bodyClassName="overflow-auto">
        <table className="w-full text-xs">
          <thead className="sticky top-0 bg-surface text-left text-faint">
            <tr>{th('name', tr ? 'Ad' : 'Name')}{th('pid', 'PID', true)}{th('cpu', 'CPU', true)}{th('mem', tr ? 'Bellek' : 'Memory', true)}<th className="w-24" /></tr>
          </thead>
          <tbody className="divide-y divide-line">
            {rows.slice(0, 400).map((p) => {
              const pids = 'pids' in p ? (p as { pids: number[] }).pids : [p.pid];
              return (
                <tr key={p.pid} className="hover:bg-surface-2/50" title={p.exe}>
                  <td className="max-w-0 truncate px-3 py-1">{p.name}{'count' in p && (p as { count: number }).count > 1 && <span className="ml-1 text-faint">×{(p as { count: number }).count}</span>}</td>
                  <td className="px-3 text-right font-mono text-2xs text-muted">{pids.length > 1 ? '—' : p.pid}</td>
                  <td className="px-3 text-right font-mono text-2xs">{p.cpu.toFixed(1)}%</td>
                  <td className="px-3 text-right font-mono text-2xs">{formatBytes(p.mem)}</td>
                  <td className="px-2 text-right">
                    {confirm === p.pid ? (
                      <span className="flex justify-end gap-1">
                        <Button variant="accent" className="h-6 bg-err text-white" onClick={() => void kill(pids)}>{tr ? 'Sonlandır' : 'End'}</Button>
                        <IconButton label={tr ? 'Vazgeç' : 'Cancel'} onClick={() => setConfirm(null)}><X size={12} /></IconButton>
                      </span>
                    ) : (
                      <Button variant="ghost" className="h-6" onClick={() => setConfirm(p.pid)}>{tr ? 'Sonlandır…' : 'End…'}</Button>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </Panel>
    </ToolBody>
  );
}

const KNOWN: Record<number, string> = { 22: 'SSH', 53: 'DNS', 80: 'HTTP', 135: 'RPC', 139: 'NetBIOS', 443: 'HTTPS', 445: 'SMB', 1433: 'SQL Server', 3000: 'dev', 3306: 'MySQL', 3389: 'RDP', 5173: 'Vite', 5432: 'PostgreSQL', 5900: 'VNC', 6379: 'Redis', 8080: 'HTTP alt', 27017: 'MongoDB', 47800: 'toolbox' };

function Ports() {
  const { lang } = useI18n();
  const tr = lang === 'tr';
  const { data, error, loading, reload } = useNative(() => nget<Port[]>('ports'), []);
  const [q, setQ] = useState('');
  const [udp, setUdp] = useState(false);
  const [confirm, setConfirm] = useState<string | null>(null);
  const rows = (data ?? [])
    .filter((p) => (udp || p.proto === 'TCP') && (!q || String(p.port).startsWith(q) || p.process?.toLowerCase().includes(q.toLowerCase())))
    .sort((a, b) => a.port - b.port);
  const external = (a: string) => a === '0.0.0.0' || a === '::';
  return (
    <ToolBody>
      <Toolbar>
        <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder={tr ? 'Port veya uygulama' : 'Port or app'} className="w-48" />
        <Toggle checked={udp} onChange={setUdp} label="UDP" />
        <Button onClick={() => void reload()} disabled={loading}><RefreshCw size={13} /> {tr ? 'Yenile' : 'Refresh'}</Button>
        <Status items={[`${rows.length} ${tr ? 'dinleyen port' : 'listening ports'}`, tr ? '“Tüm ağ” olanlar diğer cihazlardan erişilebilir' : '“All networks” ports are reachable from other devices']} />
      </Toolbar>
      <NativeErrorBox error={error} />
      <Panel bodyClassName="overflow-auto">
        <table className="w-full text-xs">
          <thead className="sticky top-0 bg-surface text-left text-faint">
            <tr><th className="px-3 py-1.5">Port</th><th className="px-3">{tr ? 'Protokol' : 'Proto'}</th><th className="px-3">{tr ? 'Adres' : 'Address'}</th><th className="px-3">{tr ? 'Uygulama' : 'Process'}</th><th className="px-3">PID</th><th /></tr>
          </thead>
          <tbody className="divide-y divide-line">
            {rows.map((p, i) => {
              const key = `${p.proto}${p.addr}${p.port}${i}`;
              return (
                <tr key={key} className="hover:bg-surface-2/50">
                  <td className="px-3 py-1 font-mono">{p.port}{KNOWN[p.port] && <span className="ml-1.5 text-faint">{KNOWN[p.port]}</span>}</td>
                  <td className="px-3 font-mono text-2xs text-muted">{p.proto}</td>
                  <td className={cx('px-3 font-mono text-2xs', external(p.addr) ? 'text-warn' : 'text-muted')}>{external(p.addr) ? (tr ? 'tüm ağ' : 'all networks') : p.addr}</td>
                  <td className="px-3">{p.process ?? '—'}</td>
                  <td className="px-3 font-mono text-2xs text-muted">{p.pid || '—'}</td>
                  <td className="px-2 text-right">
                    {p.pid > 4 && (confirm === key ? (
                      <Button variant="accent" className="h-6 bg-err text-white" onClick={() => void npost('kill', { pid: p.pid }).then(() => { setConfirm(null); void reload(); })}>{tr ? 'Sonlandır' : 'End'}</Button>
                    ) : (
                      <Button variant="ghost" className="h-6" onClick={() => setConfirm(key)}>{tr ? 'Portu boşalt…' : 'Free port…'}</Button>
                    ))}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </Panel>
    </ToolBody>
  );
}
