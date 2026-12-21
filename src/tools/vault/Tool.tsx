import { useBusy } from '@/design/useBusy';
import { useEffect, useState } from 'react';
import { Lock, LockOpen, Loader2 } from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import { decryptBytes, decryptText, encryptBytes, encryptText, isArmored } from '@/lib/crypto';
import { Button, CodeArea, CopyButton, cx, downloadBlob, DropZone, formatBytes, Panel, SendTo, Status, Toggle, ToolBody } from '@/design/ui';
import type { ToolProps } from '@/lib/types';
import { estimateBits, strengthLabel } from '@/tools/password-gen/core';

function PasswordInput({ value, onChange, confirm, setConfirm, needConfirm }: { value: string; onChange: (s: string) => void; confirm: string; setConfirm: (s: string) => void; needConfirm: boolean }) {
  const { lang } = useI18n();
  const tr = lang === 'tr';
  const [show, setShow] = useState(false);
  const s = strengthLabel(estimateBits(value));
  const colors = ['bg-err', 'bg-err', 'bg-warn', 'bg-ok', 'bg-accent'];
  return (
    <div className="flex flex-col gap-2">
      <div className="flex gap-2">
        <input
          type={show ? 'text' : 'password'}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={tr ? 'Parola' : 'Password'}
          autoComplete="new-password"
          className="h-9 flex-1 rounded-md border border-line bg-sunken px-3 font-mono text-sm outline-none focus:border-accent"
        />
        {needConfirm && (
          <input
            type={show ? 'text' : 'password'}
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            placeholder={tr ? 'Parola (tekrar)' : 'Confirm password'}
            autoComplete="new-password"
            className={cx('h-9 flex-1 rounded-md border bg-sunken px-3 font-mono text-sm outline-none focus:border-accent', confirm && confirm !== value ? 'border-err' : 'border-line')}
          />
        )}
        <Toggle checked={show} onChange={setShow} label={tr ? 'Göster' : 'Show'} />
      </div>
      {needConfirm && value && (
        <div className="flex items-center gap-2">
          <div className="flex w-40 gap-0.5">
            {[0, 1, 2, 3, 4].map((i) => (
              <div key={i} className={cx('h-1 flex-1 rounded-full', i <= s ? colors[s] : 'bg-line')} />
            ))}
          </div>
          <span className="text-2xs text-faint">{tr ? 'Parolayı kaybederseniz veri kurtarılamaz.' : 'If you lose the password, the data cannot be recovered.'}</span>
        </div>
      )}
    </div>
  );
}

const errMsg = (e: unknown, tr: boolean) =>
  (e as Error).message === 'wrong-password'
    ? tr ? 'Parola yanlış veya veri bozulmuş.' : 'Wrong password or corrupted data.'
    : (e as Error).message === 'not-a-vault'
      ? tr ? 'Bu bir toolbox kasa dosyası değil.' : 'Not a toolbox vault file.'
      : (e as Error).message;

export default function Vault({ input, section = 'text' }: ToolProps) {
  return section === 'files' ? <Files input={input} /> : <TextVault input={input} />;
}

function TextVault({ input }: Pick<ToolProps, 'input'>) {
  const { lang } = useI18n();
  const tr = lang === 'tr';
  const [text, setText] = useState('');
  const [pw, setPw] = useState('');
  const [pw2, setPw2] = useState('');
  const [out, setOut] = useState('');
  const [busy, setBusy] = useBusy();
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    if (input?.text != null) setText(input.text);
  }, [input]);

  const locked = isArmored(text);
  const canRun = pw && (locked || pw === pw2) && text;

  const run = async () => {
    setBusy(true);
    setError(null);
    try {
      setOut(locked ? await decryptText(text, pw) : await encryptText(text, pw));
    } catch (e) {
      setError(errMsg(e, tr));
      setOut('');
    }
    setBusy(false);
  };

  return (
    <ToolBody>
      <Panel label={locked ? (tr ? 'Şifreli metin' : 'Encrypted text') : tr ? 'Gizli metin' : 'Secret text'} className="shrink-0">
        <CodeArea value={text} onChange={(e) => setText(e.target.value)} className={cx('min-h-32', locked ? 'break-all' : 'font-sans text-[13.5px]')} placeholder={tr ? 'Şifrelenecek metni yazın veya tbx1: ile başlayan şifreli metni yapıştırın' : 'Type text to encrypt, or paste text starting with tbx1: to decrypt'} />
      </Panel>
      <PasswordInput value={pw} onChange={setPw} confirm={pw2} setConfirm={setPw2} needConfirm={!locked} />
      <div>
        <Button variant="accent" disabled={!canRun || busy} onClick={() => void run()}>
          {busy ? <Loader2 size={13} className="animate-spin" /> : locked ? <LockOpen size={13} /> : <Lock size={13} />}
          {locked ? (tr ? 'Şifreyi çöz' : 'Decrypt') : tr ? 'Şifrele' : 'Encrypt'}
        </Button>
      </div>
      {(out || error) && (
        <Panel
          label={tr ? 'Sonuç' : 'Result'}
          className="flex-1"
          actions={
            out && (
              <>
                <CopyButton text={out} compact />
                <SendTo payload={() => ({ type: 'text', text: out })} />
              </>
            )
          }
        >
          {error ? <div className="p-3 text-xs text-err">{error}</div> : <CodeArea readOnly value={out} className={locked ? 'font-sans text-[13.5px]' : 'break-all'} />}
        </Panel>
      )}
      <Status items={['Argon2id (64 MiB, 3) → AES-256-GCM', tr ? 'Her şey bu cihazda' : 'Everything stays on this device']} />
    </ToolBody>
  );
}

function Files({ input }: Pick<ToolProps, 'input'>) {
  const { lang } = useI18n();
  const tr = lang === 'tr';
  const [files, setFiles] = useState<File[]>([]);
  const [pw, setPw] = useState('');
  const [pw2, setPw2] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const [log, setLog] = useState<{ name: string; ok: boolean; msg: string }[]>([]);
  useEffect(() => {
    if (input?.files?.length) setFiles(input.files);
  }, [input]);

  const decrypting = files.length > 0 && files.every((f) => f.name.endsWith('.tbx'));

  const run = async () => {
    setLog([]);
    for (const f of files) {
      setBusy(f.name);
      try {
        const bytes = new Uint8Array(await f.arrayBuffer());
        if (decrypting) {
          const { data, header } = await decryptBytes(bytes, pw);
          downloadBlob(new Blob([data as Uint8Array<ArrayBuffer>]), header.name ?? f.name.replace(/\.tbx$/, ''));
          setLog((l) => [...l, { name: f.name, ok: true, msg: header.name ?? '' }]);
        } else {
          const blob = await encryptBytes(bytes, pw, { name: f.name });
          downloadBlob(new Blob([blob as Uint8Array<ArrayBuffer>], { type: 'application/octet-stream' }), `${f.name}.tbx`);
          setLog((l) => [...l, { name: f.name, ok: true, msg: `${f.name}.tbx` }]);
        }
      } catch (e) {
        setLog((l) => [...l, { name: f.name, ok: false, msg: errMsg(e, tr) }]);
      }
    }
    setBusy(null);
  };

  return (
    <ToolBody>
      <DropZone multiple onFiles={setFiles} className="py-8" hint={tr ? 'Şifrelenecek dosyaları veya .tbx dosyalarını bırak' : 'Drop files to encrypt, or .tbx files to decrypt'} />
      {files.length > 0 && (
        <Panel label={decrypting ? (tr ? 'Çözülecek' : 'To decrypt') : tr ? 'Şifrelenecek' : 'To encrypt'} bodyClassName="divide-y divide-line">
          {files.map((f) => {
            const entry = log.find((l) => l.name === f.name);
            return (
              <div key={f.name} className="flex items-center gap-3 px-3 py-1.5 text-xs">
                <span className="flex-1 truncate">{f.name}</span>
                <span className="font-mono text-faint">{formatBytes(f.size)}</span>
                {busy === f.name && <Loader2 size={13} className="animate-spin text-accent" />}
                {entry && <span className={entry.ok ? 'text-ok' : 'text-err'}>{entry.ok ? '✓' : entry.msg}</span>}
              </div>
            );
          })}
        </Panel>
      )}
      <PasswordInput value={pw} onChange={setPw} confirm={pw2} setConfirm={setPw2} needConfirm={!decrypting} />
      <div>
        <Button variant="accent" disabled={!files.length || !pw || (!decrypting && pw !== pw2) || !!busy} onClick={() => void run()}>
          {busy ? <Loader2 size={13} className="animate-spin" /> : decrypting ? <LockOpen size={13} /> : <Lock size={13} />}
          {decrypting ? (tr ? 'Çöz ve indir' : 'Decrypt & download') : tr ? 'Şifrele ve indir' : 'Encrypt & download'}
        </Button>
      </div>
      <Status
        items={[
          files.length > 0 && `${files.length} ${tr ? 'dosya' : 'files'} · ${formatBytes(files.reduce((a, f) => a + f.size, 0))}`,
          '.tbx = Argon2id + AES-256-GCM',
        ]}
      />
    </ToolBody>
  );
}

