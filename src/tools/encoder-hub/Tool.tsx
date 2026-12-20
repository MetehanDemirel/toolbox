import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { ArrowDownUp, Plus, X } from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import {
  CodeArea,
  CopyButton,
  downloadBlob,
  DropZone,
  formatBytes,
  IconButton,
  Input,
  Panel,
  Segmented,
  SendTo,
  Split,
  Status,
  Toggle,
  ToolBody,
  Toolbar,
  Button,
} from '@/design/ui';
import type { ToolProps } from '@/lib/types';
import {
  b64DecodeText,
  b64EncodeText,
  base64ToBytes,
  binaryToText,
  buildQuery,
  bytesToBase64,
  hexToText,
  htmlDecode,
  htmlEncode,
  looksLikeBase64,
  parseUrl,
  sniffMime,
  textToBinary,
  textToHex,
  unicodeEscape,
  unicodeUnescape,
  urlDecode,
  urlEncode,
  type UrlMode,
} from './core';

type Dir = 'enc' | 'dec';

function attempt(fn: () => string): { out: string; error: string | null } {
  try {
    return { out: fn(), error: null };
  } catch (e) {
    return { out: '', error: (e as Error).message };
  }
}

/** Shared input → output layout with a direction switch. */
function TwoWay({
  text,
  setText,
  dir,
  setDir,
  out,
  error,
  extra,
  status,
}: {
  text: string;
  setText: (s: string) => void;
  dir: Dir;
  setDir: (d: Dir) => void;
  out: string;
  error: string | null;
  extra?: ReactNode;
  status?: ReactNode[];
}) {
  const { t, lang } = useI18n();
  const tr = lang === 'tr';
  return (
    <>
      <Toolbar>
        <Segmented
          id="enc-dir"
          value={dir}
          onChange={setDir}
          options={[
            { value: 'enc', label: tr ? 'Kodla' : 'Encode' },
            { value: 'dec', label: tr ? 'Çöz' : 'Decode' },
          ]}
        />
        <IconButton
          label={tr ? 'Çıktıyı girdiye al' : 'Use output as input'}
          disabled={!out}
          onClick={() => {
            setText(out);
            setDir(dir === 'enc' ? 'dec' : 'enc');
          }}
        >
          <ArrowDownUp size={14} />
        </IconButton>
        {extra}
      </Toolbar>
      <Split>
        <Panel label={t('input')}>
          <CodeArea value={text} onChange={(e) => setText(e.target.value)} />
        </Panel>
        <Panel
          label={t('output')}
          actions={
            <>
              <CopyButton text={out} compact />
              <SendTo payload={() => (out ? { type: 'text', text: out } : null)} />
            </>
          }
        >
          {error ? <div className="p-3 font-mono text-xs text-err">{error}</div> : <CodeArea readOnly value={out} className="break-all" />}
        </Panel>
      </Split>
      <Status tone={error ? 'err' : undefined} items={status ?? [`${text.length} → ${out.length} ${tr ? 'karakter' : 'chars'}`]} />
    </>
  );
}

export default function EncoderHub({ input, section = 'base64' }: ToolProps) {
  if (section === 'url') return <UrlTab input={input} />;
  if (section === 'html') return <HtmlTab input={input} />;
  if (section === 'hex') return <HexTab input={input} />;
  return <Base64Tab input={input} />;
}

function useIncoming(input: ToolProps['input'], setText: (s: string) => void, setDir?: (d: Dir) => void, isEncoded?: (s: string) => boolean) {
  useEffect(() => {
    if (input?.text == null) return;
    setText(input.text);
    if (setDir && isEncoded) setDir(isEncoded(input.text) ? 'dec' : 'enc');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [input]);
}

function Base64Tab({ input }: Pick<ToolProps, 'input'>) {
  const { lang } = useI18n();
  const tr = lang === 'tr';
  const [text, setText] = useState('Merhaba dünya! 👋');
  const [dir, setDir] = useState<Dir>('enc');
  const [urlSafe, setUrlSafe] = useState(false);
  const [file, setFile] = useState<{ name: string; type: string; b64: string; size: number } | null>(null);
  const [dataUri, setDataUri] = useState(true);
  useIncoming(input, setText, setDir, (s) => looksLikeBase64(s) || s.startsWith('data:'));

  const loadFile = async (f: File) => {
    const b64 = bytesToBase64(new Uint8Array(await f.arrayBuffer()));
    setFile({ name: f.name, type: f.type || 'application/octet-stream', b64, size: f.size });
  };
  useEffect(() => {
    if (input?.files?.[0]) void loadFile(input.files[0]);
  }, [input]);

  const decodedBytes = useMemo(() => {
    if (dir !== 'dec') return null;
    try {
      return base64ToBytes(text);
    } catch {
      return null;
    }
  }, [text, dir]);
  const sniffed = decodedBytes ? sniffMime(decodedBytes) : null;
  const previewUrl = useMemo(
    () => (sniffed?.mime.startsWith('image/') && decodedBytes ? URL.createObjectURL(new Blob([decodedBytes], { type: sniffed.mime })) : null),
    [decodedBytes, sniffed?.mime],
  );
  useEffect(() => () => void (previewUrl && URL.revokeObjectURL(previewUrl)), [previewUrl]);
  const res = attempt(() => (dir === 'enc' ? b64EncodeText(text, urlSafe) : b64DecodeText(text)));

  if (file) {
    const out = dataUri ? `data:${file.type};base64,${file.b64}` : file.b64;
    return (
      <ToolBody>
        <Toolbar>
          <span className="text-xs text-muted">
            {file.name} · {formatBytes(file.size)}
          </span>
          <Toggle checked={dataUri} onChange={setDataUri} label="Data URI" />
          <Button variant="ghost" onClick={() => setFile(null)}>
            <X size={13} /> {tr ? 'Metne dön' : 'Back to text'}
          </Button>
        </Toolbar>
        <Panel label="Base64" actions={<><CopyButton text={out} compact /><SendTo payload={() => ({ type: 'text', text: out })} /></>} className="flex-1">
          <CodeArea readOnly value={out} className="break-all" />
        </Panel>
        <Status items={[`${formatBytes(out.length)} (+${Math.round((out.length / file.size - 1) * 100)}%)`]} />
      </ToolBody>
    );
  }

  return (
    <ToolBody>
      <TwoWay
        text={text}
        setText={setText}
        dir={dir}
        setDir={setDir}
        out={res.out}
        error={sniffed ? null : res.error && (tr ? 'Geçerli UTF-8 metin değil' : 'Not valid UTF-8 text')}
        extra={
          <>
            {dir === 'enc' && <Toggle checked={urlSafe} onChange={setUrlSafe} label="URL-safe" />}
            {sniffed && decodedBytes && (
              <Button variant="accent" onClick={() => downloadBlob(new Blob([decodedBytes], { type: sniffed.mime }), `decoded.${sniffed.ext}`)}>
                {tr ? `${sniffed.ext.toUpperCase()} dosyasını indir` : `Download ${sniffed.ext.toUpperCase()}`}
              </Button>
            )}
          </>
        }
      />
      {previewUrl && (
        <Panel label={tr ? 'Görsel önizleme' : 'Image preview'} bodyClassName="p-3">
          <img alt="" className="max-h-48 rounded-md" src={previewUrl} />
        </Panel>
      )}
      <DropZone onFiles={(f) => void loadFile(f[0])} className="py-4" hint={tr ? 'Base64’e çevirmek için dosya bırak' : 'Drop a file to convert it to Base64'} />
    </ToolBody>
  );
}

function UrlTab({ input }: Pick<ToolProps, 'input'>) {
  const { lang } = useI18n();
  const tr = lang === 'tr';
  const [text, setText] = useState('https://ornek.com/ara?q=çay ve simit&sehir=İstanbul&sayfa=2#sonuclar');
  const [dir, setDir] = useState<Dir>('enc');
  const [mode, setMode] = useState<UrlMode>('component');
  useIncoming(input, setText, setDir, (s) => /%[0-9A-F]{2}/i.test(s));
  const res = attempt(() => (dir === 'enc' ? urlEncode(text, mode) : urlDecode(text)));
  const parsed = useMemo(() => parseUrl(dir === 'dec' ? (res.out || text) : text), [text, dir, res.out]);
  const [params, setParams] = useState<[string, string][]>([]);
  useEffect(() => setParams(parsed?.params ?? []), [parsed]);
  const rebuilt = buildQuery(params);

  return (
    <ToolBody>
      <TwoWay
        text={text}
        setText={setText}
        dir={dir}
        setDir={setDir}
        out={res.out}
        error={res.error}
        extra={
          dir === 'enc' && (
            <Segmented
              id="url-mode"
              value={mode}
              onChange={setMode}
              options={[
                { value: 'component', label: tr ? 'Parça' : 'Component' },
                { value: 'full', label: tr ? 'Tam URL' : 'Full URL' },
                { value: 'form', label: tr ? 'Form (+)' : 'Form (+)' },
              ]}
            />
          )
        }
      />
      {parsed && (
        <Panel
          label={tr ? 'Ayrıştırılmış URL' : 'Parsed URL'}
          actions={<CopyButton text={rebuilt} compact />}
          bodyClassName="flex flex-col gap-1 p-3"
        >
          {parsed.parts.map(([k, v]) => (
            <div key={k} className="grid grid-cols-[100px_1fr] gap-2 font-mono text-xs">
              <span className="text-faint">{k}</span>
              <span className="break-all">{v}</span>
            </div>
          ))}
          <div className="mt-2 text-2xs text-faint">{tr ? 'Sorgu parametreleri (düzenlenebilir)' : 'Query parameters (editable)'}</div>
          {params.map(([k, v], i) => (
            <div key={i} className="grid grid-cols-[180px_1fr_auto] gap-2">
              <Input value={k} className="font-mono" onChange={(e) => setParams(params.map((p, j) => (j === i ? [e.target.value, p[1]] : p)))} />
              <Input value={v} className="font-mono" onChange={(e) => setParams(params.map((p, j) => (j === i ? [p[0], e.target.value] : p)))} />
              <IconButton label="Remove" onClick={() => setParams(params.filter((_, j) => j !== i))}>
                <X size={13} />
              </IconButton>
            </div>
          ))}
          <div className="flex items-center gap-2">
            <Button variant="ghost" onClick={() => setParams([...params, ['', '']])}>
              <Plus size={13} /> {tr ? 'Parametre ekle' : 'Add parameter'}
            </Button>
            <code className="ml-auto truncate font-mono text-2xs text-muted">?{rebuilt}</code>
          </div>
        </Panel>
      )}
    </ToolBody>
  );
}

function HtmlTab({ input }: Pick<ToolProps, 'input'>) {
  const { lang } = useI18n();
  const [text, setText] = useState('<p class="not">Çay & simit: ₺25 — “güzel”</p>');
  const [dir, setDir] = useState<Dir>('enc');
  const [all, setAll] = useState(false);
  useIncoming(input, setText, setDir, (s) => /&(#\d+|[a-z]+);/i.test(s));
  const res = attempt(() => (dir === 'enc' ? htmlEncode(text, all) : htmlDecode(text)));
  return (
    <ToolBody>
      <TwoWay
        text={text}
        setText={setText}
        dir={dir}
        setDir={setDir}
        out={res.out}
        error={res.error}
        extra={dir === 'enc' && <Toggle checked={all} onChange={setAll} label={lang === 'tr' ? 'ASCII dışını da kodla' : 'Encode non-ASCII too'} />}
      />
    </ToolBody>
  );
}

function HexTab({ input }: Pick<ToolProps, 'input'>) {
  const { lang } = useI18n();
  const tr = lang === 'tr';
  const [text, setText] = useState('Türkçe 😀');
  const [dir, setDir] = useState<Dir>('enc');
  const [kind, setKind] = useState<'hex' | 'bin' | 'uni'>('hex');
  useIncoming(input, setText, setDir, (s) => /^[0-9a-f\s:x]+$/i.test(s) || /\\u/.test(s));
  const res = attempt(() => {
    if (kind === 'hex') return dir === 'enc' ? textToHex(text) : hexToText(text);
    if (kind === 'bin') return dir === 'enc' ? textToBinary(text) : binaryToText(text);
    return dir === 'enc' ? unicodeEscape(text) : unicodeUnescape(text);
  });
  return (
    <ToolBody>
      <TwoWay
        text={text}
        setText={setText}
        dir={dir}
        setDir={setDir}
        out={res.out}
        error={res.error}
        extra={
          <Segmented
            id="hex-kind"
            value={kind}
            onChange={setKind}
            options={[
              { value: 'hex', label: 'Hex' },
              { value: 'bin', label: tr ? 'İkili' : 'Binary' },
              { value: 'uni', label: '\\u escape' },
            ]}
          />
        }
      />
    </ToolBody>
  );
}
