import { useBusy } from '@/design/useBusy';
import { useEffect, useMemo, useState } from 'react';
import { History, Plus, Send, Trash2 } from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import { Button, CodeArea, CopyButton, cx, formatBytes, IconButton, Input, KVList, Panel, Segmented, Select, SendTo, Status, Toggle, ToolBody, Toolbar } from '@/design/ui';
import { NativeErrorBox } from '@/design/native-ui';
import { kvGet, kvSet } from '@/lib/storage';
import { npost } from '@/lib/native';
import type { ToolProps } from '@/lib/types';
import { applyVars, parseCurl, toCurl, toFetch, type Req } from './core';

interface Resp { status: number; statusText?: string; url: string; headers: [string, string][]; size: number; ms: number; ttfb: number; text?: string; base64?: string }
const METHODS = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'HEAD', 'OPTIONS'];

const blank: Req = { method: 'GET', url: 'https://httpbin.org/get', headers: [['Accept', 'application/json']], body: '' };

export default function HttpClient({ input }: ToolProps) {
  const { lang } = useI18n();
  const tr = lang === 'tr';
  const [req, setReq] = useState<Req>(blank);
  const [vars, setVars] = useState('base=https://httpbin.org');
  const [tab, setTab] = useState<'headers' | 'body' | 'vars' | 'code'>('headers');
  const [res, setRes] = useState<Resp | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [busy, setBusy] = useBusy();
  const [follow, setFollow] = useState(true);
  const [view, setView] = useState<'pretty' | 'raw' | 'headers' | 'preview'>('pretty');
  const [history, setHistory] = useState<Req[]>([]);

  useEffect(() => {
    void kvGet<Req[]>('http-history', []).then(setHistory);
  }, []);
  useEffect(() => {
    const c = input?.text && parseCurl(input.text);
    if (c) setReq(c);
    else if (input?.text && /^https?:\/\//.test(input.text.trim())) setReq({ ...blank, url: input.text.trim() });
  }, [input]);

  const env = useMemo(() => Object.fromEntries(vars.split('\n').map((l) => l.split('=')).filter((p) => p.length >= 2).map(([k, ...v]) => [k.trim(), v.join('=').trim()])), [vars]);

  const send = async () => {
    setBusy(true);
    setError(null);
    try {
      const r = await npost<Resp>('http', {
        method: req.method,
        url: applyVars(req.url, env),
        headers: req.headers.filter(([k]) => k.trim()).map(([k, v]) => [applyVars(k, env), applyVars(v, env)]),
        body: req.body && !['GET', 'HEAD'].includes(req.method) ? applyVars(req.body, env) : undefined,
        follow,
      });
      setRes(r);
      setView(r.headers.some(([k, v]) => k === 'content-type' && v.includes('html')) ? 'preview' : 'pretty');
      const h = [req, ...history.filter((x) => x.url !== req.url || x.method !== req.method)].slice(0, 30);
      setHistory(h);
      void kvSet('http-history', h);
    } catch (e) {
      setError(e);
    } finally {
      setBusy(false);
    }
  };

  const pretty = useMemo(() => {
    if (!res?.text) return '';
    try {
      return JSON.stringify(JSON.parse(res.text), null, 2);
    } catch {
      return res.text;
    }
  }, [res]);

  const setHeader = (i: number, k: 0 | 1, v: string) => setReq({ ...req, headers: req.headers.map((h, j) => (j === i ? ((k ? [h[0], v] : [v, h[1]]) as [string, string]) : h)) });
  const tone = res ? (res.status < 300 ? 'ok' : res.status < 400 ? 'warn' : 'err') : undefined;

  return (
    <ToolBody>
      <Toolbar className="flex-nowrap">
        <Select value={req.method} onChange={(m) => setReq({ ...req, method: m })} options={METHODS.map((m) => ({ value: m, label: m }))} className="h-8 font-mono" />
        <Input
          value={req.url}
          onChange={(e) => setReq({ ...req, url: e.target.value })}
          onPaste={(e) => {
            const t = e.clipboardData.getData('text');
            const c = parseCurl(t);
            if (c) {
              e.preventDefault();
              setReq(c);
            }
          }}
          onKeyDown={(e) => e.key === 'Enter' && void send()}
          placeholder={tr ? 'URL veya cURL komutu yapıştır' : 'URL, or paste a cURL command'}
          className="h-8 flex-1 font-mono"
        />
        <Button variant="accent" className="h-8" disabled={busy} onClick={() => void send()}><Send size={13} /> {busy ? '…' : tr ? 'Gönder' : 'Send'}</Button>
      </Toolbar>
      <div className="grid min-h-0 flex-1 gap-3 lg:grid-cols-2">
        <Panel
          label={<Segmented id="htab" value={tab} onChange={setTab} options={[{ value: 'headers', label: `Headers (${req.headers.length})` }, { value: 'body', label: 'Body' }, { value: 'vars', label: tr ? 'Değişkenler' : 'Variables' }, { value: 'code', label: tr ? 'Kod' : 'Code' }]} />}
          bodyClassName="flex flex-col gap-2 overflow-auto p-3"
        >
          {tab === 'headers' && (
            <>
              {req.headers.map((h, i) => (
                <div key={i} className="flex gap-1">
                  <Input value={h[0]} onChange={(e) => setHeader(i, 0, e.target.value)} className="w-40 font-mono" />
                  <Input value={h[1]} onChange={(e) => setHeader(i, 1, e.target.value)} className="flex-1 font-mono" />
                  <IconButton label={tr ? 'Sil' : 'Delete'} onClick={() => setReq({ ...req, headers: req.headers.filter((_, j) => j !== i) })}><Trash2 size={12} /></IconButton>
                </div>
              ))}
              <Toolbar>
                <Button variant="ghost" onClick={() => setReq({ ...req, headers: [...req.headers, ['', '']] })}><Plus size={13} /> Header</Button>
                <Button variant="ghost" onClick={() => setReq({ ...req, headers: [...req.headers, ['Authorization', 'Bearer {{token}}']] })}>+ Bearer</Button>
                <Button variant="ghost" onClick={() => setReq({ ...req, headers: [...req.headers, ['Content-Type', 'application/json']] })}>+ JSON</Button>
              </Toolbar>
              <Toggle checked={follow} onChange={setFollow} label={tr ? 'Yönlendirmeleri izle' : 'Follow redirects'} />
            </>
          )}
          {tab === 'body' && <CodeArea value={req.body} onChange={(e) => setReq({ ...req, body: e.target.value })} placeholder='{"key": "value"}' className="min-h-56 rounded-md border border-line" />}
          {tab === 'vars' && (
            <>
              <CodeArea value={vars} onChange={(e) => setVars(e.target.value)} className="min-h-40 rounded-md border border-line" />
              <p className="text-2xs text-faint">{tr ? 'Satır başına ad=değer. URL, başlık ve gövdede {{ad}} olarak kullanın.' : 'One name=value per line. Use as {{name}} in URL, headers and body.'}</p>
            </>
          )}
          {tab === 'code' && (
            <>
              <Panel label="cURL" actions={<CopyButton text={toCurl(req)} />}><pre className="overflow-auto p-2 font-mono text-2xs">{toCurl(req)}</pre></Panel>
              <Panel label="fetch()" actions={<CopyButton text={toFetch(req)} />}><pre className="overflow-auto p-2 font-mono text-2xs">{toFetch(req)}</pre></Panel>
            </>
          )}
          {history.length > 0 && (
            <div className="mt-auto border-t border-line pt-2">
              <p className="mb-1 flex items-center gap-1 text-2xs text-faint"><History size={11} /> {tr ? 'Geçmiş' : 'History'}</p>
              {history.slice(0, 8).map((h, i) => (
                <button key={i} type="button" onClick={() => setReq(h)} className="flex w-full gap-2 truncate rounded px-1 py-0.5 text-left font-mono text-2xs text-muted hover:bg-surface-2 hover:text-fg">
                  <span className="w-12 text-accent">{h.method}</span>
                  <span className="truncate">{h.url}</span>
                </button>
              ))}
            </div>
          )}
        </Panel>
        <Panel
          label={res ? <Segmented id="hview" value={view} onChange={setView} options={[{ value: 'pretty', label: 'Body' }, { value: 'raw', label: 'Raw' }, { value: 'headers', label: `Headers (${res.headers.length})` }, { value: 'preview', label: tr ? 'Önizleme' : 'Preview' }]} /> : tr ? 'Yanıt' : 'Response'}
          actions={res?.text && <><CopyButton text={pretty} /><SendTo payload={() => ({ type: 'text', text: res.text!, from: 'http-client' })} /></>}
          bodyClassName="flex min-h-0 flex-col"
        >
          {res && (
            <div className="border-b border-line px-3 py-1.5">
              <Status tone={tone} items={[`${res.status} ${res.statusText ?? ''}`, `${res.ms} ms (TTFB ${res.ttfb} ms)`, formatBytes(res.size), res.url !== applyVars(req.url, env) && `→ ${res.url}`]} />
            </div>
          )}
          <div className="min-h-0 flex-1 overflow-auto">
            <NativeErrorBox error={error} />
            {res && view === 'headers' && <KVList rows={res.headers.map(([k, v]) => [k, v, v])} />}
            {res && (view === 'pretty' || view === 'raw') && (res.text !== undefined && res.text !== null ? <pre className={cx('whitespace-pre-wrap break-all p-3 font-mono text-(length:--code-size)')}>{view === 'pretty' ? pretty : res.text}</pre> : <p className="p-3 text-xs text-faint">{tr ? `İkili yanıt (${formatBytes(res.size)})` : `Binary response (${formatBytes(res.size)})`}</p>)}
            {res && view === 'preview' && (res.text ? <iframe title="preview" sandbox="" srcDoc={res.text} className="h-full min-h-80 w-full bg-white" /> : res.base64 && res.headers.some(([k, v]) => k === 'content-type' && v.startsWith('image/')) ? <img alt="" className="max-w-full p-3" src={`data:${res.headers.find(([k]) => k === 'content-type')![1]};base64,${res.base64}`} /> : null)}
          </div>
        </Panel>
      </div>
    </ToolBody>
  );
}
