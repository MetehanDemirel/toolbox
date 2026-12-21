import { useBusy } from '@/design/useBusy';
import { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, FolderOpen, RefreshCw } from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import { Button, CopyButton, Empty, formatBytes, IconButton, KVList, Panel, Status, ToolBody, Toolbar } from '@/design/ui';
import { Meter, NativeErrorBox, useNative } from '@/design/native-ui';
import { nget, npost, pickPaths, reveal } from '@/lib/native';
import type { ToolProps } from '@/lib/types';
import { squarify } from './treemap';

interface Sys {
  os: string;
  kernel: string;
  host: string;
  arch: string;
  uptime: number;
  cpu: { brand: string; cores: number; threads: number; usage: number; freq: number };
  memory: { total: number; used: number; swapTotal: number; swapUsed: number };
  disks: { name: string; mount: string; fs: string; total: number; free: number; removable: boolean }[];
}
interface Bat { vendor?: string; model?: string; state: string; charge: number; health: number; energyFull: number; energyDesign: number; rate: number; cycles?: number; toEmpty?: number; toFull?: number }
interface Node { name: string; path?: string; size: number; files?: number; file?: boolean; other?: boolean; children?: Node[] }

export default function SystemInfo({ section = 'overview' }: ToolProps) {
  if (section === 'battery') return <Battery />;
  if (section === 'disk') return <DiskUsage />;
  return <Overview />;
}

const dur = (s: number, tr: boolean) => {
  const d = Math.floor(s / 86400);
  const h = Math.floor((s % 86400) / 3600);
  const m = Math.floor((s % 3600) / 60);
  return tr ? `${d ? `${d} gün ` : ''}${h} sa ${m} dk` : `${d ? `${d}d ` : ''}${h}h ${m}m`;
};

function Overview() {
  const { lang } = useI18n();
  const tr = lang === 'tr';
  const { data: s, error, loading, reload } = useNative(() => nget<Sys>('sysinfo'), []);
  const report = s ? [`OS: ${s.os} (${s.arch})`, `Host: ${s.host}`, `CPU: ${s.cpu.brand} · ${s.cpu.cores}C/${s.cpu.threads}T`, `RAM: ${formatBytes(s.memory.total)}`, ...s.disks.map((d) => `Disk ${d.mount} ${formatBytes(d.total)} (${formatBytes(d.free)} free)`)].join('\n') : '';
  return (
    <ToolBody>
      <Toolbar>
        <Button onClick={() => void reload()} disabled={loading}><RefreshCw size={13} /> {tr ? 'Yenile' : 'Refresh'}</Button>
        {s && <CopyButton text={report} />}
      </Toolbar>
      <NativeErrorBox error={error} />
      {s && (
        <div className="grid gap-3 lg:grid-cols-2">
          <Panel label={tr ? 'Sistem' : 'System'}>
            <KVList rows={[[tr ? 'İşletim sistemi' : 'OS', s.os], ['Kernel', s.kernel], [tr ? 'Bilgisayar adı' : 'Host name', s.host], [tr ? 'Mimari' : 'Arch', s.arch], [tr ? 'Açık kalma' : 'Uptime', dur(s.uptime, tr)]]} />
          </Panel>
          <Panel label="CPU & RAM" bodyClassName="flex flex-col gap-3 p-3">
            <p className="text-sm">{s.cpu.brand}</p>
            <Status items={[`${s.cpu.cores} ${tr ? 'çekirdek' : 'cores'}`, `${s.cpu.threads} ${tr ? 'iş parçacığı' : 'threads'}`, s.cpu.freq && `${(s.cpu.freq / 1000).toFixed(2)} GHz`]} />
            <div className="flex flex-col gap-1 text-xs"><span className="text-muted">CPU {s.cpu.usage.toFixed(0)}%</span><Meter value={s.cpu.usage / 100} /></div>
            <div className="flex flex-col gap-1 text-xs"><span className="text-muted">RAM {formatBytes(s.memory.used)} / {formatBytes(s.memory.total)}</span><Meter value={s.memory.used / s.memory.total} /></div>
            {s.memory.swapTotal > 0 && <div className="flex flex-col gap-1 text-xs"><span className="text-muted">{tr ? 'Sanal bellek' : 'Swap'} {formatBytes(s.memory.swapUsed)} / {formatBytes(s.memory.swapTotal)}</span><Meter value={s.memory.swapUsed / s.memory.swapTotal} /></div>}
          </Panel>
          <Panel label={tr ? 'Diskler' : 'Disks'} className="lg:col-span-2" bodyClassName="flex flex-col gap-3 p-3">
            {s.disks.map((d) => (
              <div key={d.mount} className="flex flex-col gap-1 text-xs">
                <div className="flex gap-2">
                  <span className="font-mono">{d.mount}</span>
                  <span className="text-faint">{d.name} · {d.fs}{d.removable ? (tr ? ' · çıkarılabilir' : ' · removable') : ''}</span>
                  <span className="ml-auto text-muted">{formatBytes(d.total - d.free)} / {formatBytes(d.total)} · {formatBytes(d.free)} {tr ? 'boş' : 'free'}</span>
                </div>
                <Meter value={(d.total - d.free) / d.total} />
              </div>
            ))}
          </Panel>
        </div>
      )}
    </ToolBody>
  );
}

function Battery() {
  const { lang } = useI18n();
  const tr = lang === 'tr';
  const { data, error, reload } = useNative(() => nget<Bat[]>('battery'), []);
  return (
    <ToolBody>
      <Toolbar><Button onClick={() => void reload()}><RefreshCw size={13} /> {tr ? 'Yenile' : 'Refresh'}</Button></Toolbar>
      <NativeErrorBox error={error} />
      {data && !data.length && <Empty>{tr ? 'Pil bulunamadı (masaüstü bilgisayar olabilir).' : 'No battery found (probably a desktop).'}</Empty>}
      {data?.map((b, i) => (
        <Panel key={i} label={[b.vendor, b.model].filter(Boolean).join(' ') || (tr ? 'Pil' : 'Battery')} bodyClassName="grid gap-4 p-4 md:grid-cols-2">
          <div className="flex flex-col gap-2">
            <span className="text-xs text-muted">{tr ? 'Şarj' : 'Charge'} · {b.state}</span>
            <span className="font-mono text-3xl">{b.charge.toFixed(0)}%</span>
            <Meter value={b.charge / 100} tone={b.charge < 15 ? 'err' : b.charge < 30 ? 'warn' : 'ok'} />
          </div>
          <div className="flex flex-col gap-2">
            <span className="text-xs text-muted">{tr ? 'Pil sağlığı (tasarım kapasitesine göre)' : 'Health (vs design capacity)'}</span>
            <span className="font-mono text-3xl">{b.health.toFixed(0)}%</span>
            <Meter value={b.health / 100} tone={b.health < 60 ? 'err' : b.health < 80 ? 'warn' : 'ok'} />
          </div>
          <KVList className="md:col-span-2" rows={[[tr ? 'Tam kapasite' : 'Full capacity', `${b.energyFull.toFixed(1)} Wh`], [tr ? 'Tasarım kapasitesi' : 'Design capacity', `${b.energyDesign.toFixed(1)} Wh`], [tr ? 'Döngü sayısı' : 'Cycle count', b.cycles ?? '—'], [tr ? 'Güç' : 'Power draw', `${b.rate.toFixed(1)} W`], [tr ? 'Kalan süre' : 'Time left', b.toEmpty ? dur(b.toEmpty, tr) : b.toFull ? `${dur(b.toFull, tr)} ${tr ? '(dolmaya)' : '(to full)'}` : '—']]} />
        </Panel>
      ))}
    </ToolBody>
  );
}

const COLORS = ['#4f8a3c', '#2f6f9f', '#8a5a9f', '#9f6a2f', '#2f8a83', '#9f3f5a', '#6a7f2f', '#3f4f9f'];

function DiskUsage() {
  const { lang } = useI18n();
  const tr = lang === 'tr';
  const [root, setRoot] = useState<Node | null>(null);
  const [stack, setStack] = useState<Node[]>([]);
  const [busy, setBusy] = useBusy();
  const [error, setError] = useState<unknown>(null);
  const [hover, setHover] = useState<Node | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 800, h: 480 });

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setSize({ w: el.clientWidth, h: Math.max(360, Math.min(640, el.clientWidth * 0.55)) }));
    ro.observe(el);
    return () => ro.disconnect();
  }, [root]);

  const scan = async () => {
    setError(null);
    try {
      const [p] = await pickPaths('folder', tr ? 'Taranacak klasör' : 'Folder to scan');
      if (!p) return;
      setBusy(true);
      const n = await npost<Node>('du', { path: p, depth: 4 });
      setRoot(n);
      setStack([n]);
    } catch (e) {
      setError(e);
    } finally {
      setBusy(false);
    }
  };

  const cur = stack.at(-1);
  const rects = useMemo(() => (cur?.children?.length ? squarify(cur.children, (c) => c.size, 0, 0, size.w, size.h) : []), [cur, size]);

  return (
    <ToolBody>
      <Toolbar>
        <Button variant="accent" disabled={busy} onClick={() => void scan()}><FolderOpen size={13} /> {busy ? (tr ? 'Taranıyor…' : 'Scanning…') : tr ? 'Klasör tara' : 'Scan a folder'}</Button>
        {stack.length > 1 && <IconButton label={tr ? 'Geri' : 'Back'} onClick={() => setStack((s) => s.slice(0, -1))}><ChevronLeft size={14} /></IconButton>}
        {cur && <Status items={[cur.path ?? cur.name, formatBytes(cur.size), `${cur.files ?? 0} ${tr ? 'dosya' : 'files'}`]} />}
      </Toolbar>
      <NativeErrorBox error={error} />
      {root && (
        <div ref={box} className="relative w-full overflow-hidden rounded-lg border border-line" style={{ height: size.h }}>
          {rects.map((r, i) => {
            const n = r.item;
            const can = !!n.children?.length;
            return (
              <button
                key={i}
                type="button"
                onMouseEnter={() => setHover(n)}
                onClick={() => (can ? setStack((s) => [...s, n]) : n.path && void reveal(n.path))}
                className="absolute overflow-hidden border border-bg p-1 text-left text-[11px] leading-tight text-white transition-[filter] hover:brightness-125"
                style={{ left: r.x, top: r.y, width: r.w, height: r.h, background: n.other ? '#555' : COLORS[i % COLORS.length], cursor: can ? 'zoom-in' : 'default' }}
              >
                {r.w > 60 && r.h > 28 && (
                  <>
                    <span className="block truncate font-medium">{n.name}</span>
                    <span className="block truncate opacity-80">{formatBytes(n.size)}</span>
                  </>
                )}
              </button>
            );
          })}
        </div>
      )}
      {hover && <Status items={[hover.path ?? hover.name, formatBytes(hover.size), hover.files !== undefined && `${hover.files} ${tr ? 'dosya' : 'files'}`]} />}
    </ToolBody>
  );
}
