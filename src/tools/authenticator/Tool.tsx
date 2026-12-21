import { useBusy } from '@/design/useBusy';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ImageUp, Loader2, Lock, Plus, Trash2 } from 'lucide-react';
import { decodeQrFile } from '@/lib/qr-read';
import { useI18n } from '@/lib/i18n';
import { decryptText, encryptText } from '@/lib/crypto';
import { kvGet, kvSet } from '@/lib/storage';
import { isBase32, parseOtpUri, secondsLeft, totp, type OtpAccount } from '@/lib/otp';
import { Button, cx, Empty, Field, IconButton, Input, Panel, Select, ToolBody, Toolbar } from '@/design/ui';
import { Countdown } from '@/design/Countdown';
import { uuidV4 } from '@/tools/id-generator/core';
import type { ToolProps } from '@/lib/types';

const KEY = 'authenticator.v1';
const IDLE_MS = 5 * 60 * 1000;

export default function Authenticator({ input }: ToolProps) {
  const { lang } = useI18n();
  const tr = lang === 'tr';
  const [stored, setStored] = useState<string | null | undefined>(undefined);
  const [pw, setPw] = useState('');
  const [pw2, setPw2] = useState('');
  const [accounts, setAccounts] = useState<OtpAccount[] | null>(null);
  const [busy, setBusy] = useBusy();
  const [error, setError] = useState<string | null>(null);
  const master = useRef<string | null>(null);
  const [pendingUri, setPendingUri] = useState<string | null>(null);

  useEffect(() => {
    void kvGet<string | null>(KEY, null).then(setStored);
  }, []);
  useEffect(() => {
    if (input?.text && /^otpauth:/.test(input.text.trim())) setPendingUri(input.text.trim());
  }, [input]);

  const lock = useCallback(() => {
    master.current = null;
    setAccounts(null);
    setPw('');
  }, []);

  // auto-lock after inactivity
  useEffect(() => {
    if (!accounts) return;
    let t = setTimeout(lock, IDLE_MS);
    const bump = () => {
      clearTimeout(t);
      t = setTimeout(lock, IDLE_MS);
    };
    window.addEventListener('pointerdown', bump);
    window.addEventListener('keydown', bump);
    return () => {
      clearTimeout(t);
      window.removeEventListener('pointerdown', bump);
      window.removeEventListener('keydown', bump);
    };
  }, [accounts, lock]);

  const persist = async (list: OtpAccount[]) => {
    if (!master.current) return;
    const armored = await encryptText(JSON.stringify(list), master.current);
    await kvSet(KEY, armored);
    setStored(armored);
  };

  const unlock = async () => {
    setBusy(true);
    setError(null);
    try {
      const list: OtpAccount[] = stored ? JSON.parse(await decryptText(stored, pw)) : [];
      master.current = pw;
      if (!stored) await persist(list);
      setAccounts(list);
    } catch {
      setError(tr ? 'Ana parola yanlış.' : 'Wrong master password.');
    }
    setBusy(false);
  };

  if (stored === undefined) return null;

  if (!accounts) {
    const creating = !stored;
    return (
      <ToolBody className="items-center justify-center">
        <div className="flex w-full max-w-sm flex-col gap-3 rounded-xl border border-line bg-surface p-6">
          <Lock size={22} className="text-accent" />
          <h2 className="text-[15px] font-medium">{creating ? (tr ? 'Ana parola oluştur' : 'Create a master password') : tr ? 'Kilidi aç' : 'Unlock'}</h2>
          <p className="text-xs text-muted">
            {creating
              ? tr ? '2FA anahtarlarınız bu parolayla şifrelenip %APPDATA% içinde saklanır. Parolayı unutursanız kurtarılamaz.' : 'Your 2FA secrets are encrypted with this password and stored in %APPDATA%. It cannot be recovered if forgotten.'
              : tr ? 'Kodları görmek için ana parolanızı girin.' : 'Enter your master password to see your codes.'}
          </p>
          <input type="password" value={pw} onChange={(e) => setPw(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && (!creating || pw === pw2) && pw && void unlock()} autoFocus placeholder={tr ? 'Ana parola' : 'Master password'} className="h-10 rounded-md border border-line bg-sunken px-3 font-mono outline-none focus:border-accent" />
          {creating && (
            <input type="password" value={pw2} onChange={(e) => setPw2(e.target.value)} placeholder={tr ? 'Tekrar' : 'Confirm'} className={cx('h-10 rounded-md border bg-sunken px-3 font-mono outline-none focus:border-accent', pw2 && pw2 !== pw ? 'border-err' : 'border-line')} />
          )}
          {error && <p className="text-xs text-err">{error}</p>}
          <Button variant="accent" disabled={!pw || (creating && (pw !== pw2 || pw.length < 8)) || busy} onClick={() => void unlock()}>
            {busy && <Loader2 size={13} className="animate-spin" />}
            {creating ? (tr ? 'Oluştur' : 'Create') : tr ? 'Aç' : 'Unlock'}
          </Button>
          {creating && pw && pw.length < 8 && <p className="text-2xs text-faint">{tr ? 'En az 8 karakter.' : 'At least 8 characters.'}</p>}
        </div>
      </ToolBody>
    );
  }

  return (
    <Unlocked
      accounts={accounts}
      onChange={(list) => {
        setAccounts(list);
        void persist(list);
      }}
      onLock={lock}
      pendingUri={pendingUri}
      clearPending={() => setPendingUri(null)}
    />
  );
}

function Unlocked({ accounts, onChange, onLock, pendingUri, clearPending }: { accounts: OtpAccount[]; onChange: (a: OtpAccount[]) => void; onLock: () => void; pendingUri: string | null; clearPending: () => void }) {
  const { lang } = useI18n();
  const tr = lang === 'tr';
  const [now, setNow] = useState(Date.now());
  const [adding, setAdding] = useState(!!pendingUri || accounts.length === 0);
  const [form, setForm] = useState({ uri: pendingUri ?? '', issuer: '', label: '', secret: '', period: '30', digits: '6' });
  const [copied, setCopied] = useState<string | null>(null);

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(id);
  }, []);
  useEffect(() => {
    if (!copied) return;
    const id = setTimeout(() => setCopied(null), 1200);
    return () => clearTimeout(id);
  }, [copied]);

  const parsed = form.uri ? parseOtpUri(form.uri) : null;
  const manualOk = isBase32(form.secret) && form.issuer;

  const add = () => {
    const a: OtpAccount = parsed
      ? { id: uuidV4(), ...parsed }
      : { id: uuidV4(), issuer: form.issuer, label: form.label, secret: form.secret.replace(/\s/g, '').toUpperCase(), algorithm: 'SHA1', digits: +form.digits, period: +form.period };
    onChange([...accounts, a]);
    setForm({ uri: '', issuer: '', label: '', secret: '', period: '30', digits: '6' });
    setAdding(false);
    clearPending();
  };

  return (
    <ToolBody>
      <Toolbar>
        <Button variant="accent" onClick={() => setAdding((x) => !x)}>
          <Plus size={13} /> {tr ? 'Hesap ekle' : 'Add account'}
        </Button>
        <Button className="ml-auto" onClick={onLock}>
          <Lock size={13} /> {tr ? 'Kilitle' : 'Lock'}
        </Button>
      </Toolbar>
      {adding && (
        <Panel label={tr ? 'Yeni hesap' : 'New account'} bodyClassName="flex flex-col gap-3 p-3">
          <Field label={tr ? 'otpauth:// adresi (QR kodun içeriği)' : 'otpauth:// URI (the QR code contents)'}>
            <div className="flex gap-2">
              <Input value={form.uri} onChange={(e) => setForm({ ...form, uri: e.target.value })} className={cx('flex-1 font-mono', form.uri && !parsed && 'border-err')} placeholder="otpauth://totp/GitHub:ayse?secret=…" />
              <label className="inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-md px-2.5 text-xs text-muted hover:bg-surface-2 hover:text-fg">
                <ImageUp size={13} /> {tr ? 'QR görselinden' : 'From QR image'}
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) void decodeQrFile(f).then((uri) => uri && setForm((x) => ({ ...x, uri })));
                    e.target.value = '';
                  }}
                />
              </label>
            </div>
          </Field>
          {!form.uri && (
            <div className="grid grid-cols-2 gap-2 lg:grid-cols-5">
              <Field label={tr ? 'Hizmet' : 'Service'}>
                <Input value={form.issuer} onChange={(e) => setForm({ ...form, issuer: e.target.value })} />
              </Field>
              <Field label={tr ? 'Hesap' : 'Account'}>
                <Input value={form.label} onChange={(e) => setForm({ ...form, label: e.target.value })} />
              </Field>
              <Field label={tr ? 'Gizli anahtar' : 'Secret key'} className="col-span-2 lg:col-span-1">
                <Input value={form.secret} onChange={(e) => setForm({ ...form, secret: e.target.value })} className={cx('font-mono', form.secret && !isBase32(form.secret) && 'border-err')} />
              </Field>
              <Field label={tr ? 'Hane' : 'Digits'}>
                <Select value={form.digits} onChange={(v) => setForm({ ...form, digits: v })} options={['6', '8'].map((v) => ({ value: v, label: v }))} />
              </Field>
              <Field label={tr ? 'Süre (sn)' : 'Period (s)'}>
                <Select value={form.period} onChange={(v) => setForm({ ...form, period: v })} options={['30', '60'].map((v) => ({ value: v, label: v }))} />
              </Field>
            </div>
          )}
          <div>
            <Button variant="accent" disabled={!(parsed || manualOk)} onClick={add}>
              {tr ? 'Kaydet' : 'Save'}
            </Button>
          </div>
        </Panel>
      )}
      {accounts.length === 0 ? (
        <Panel>
          <Empty>{tr ? 'Henüz hesap yok.' : 'No accounts yet.'}</Empty>
        </Panel>
      ) : (
        <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
          {accounts.map((a) => {
            const code = totp(a, now);
            const left = secondsLeft(a.period, now);
            return (
              <div key={a.id} className="group flex items-center gap-3 rounded-lg border border-line bg-surface px-4 py-3 transition-colors hover:border-line-strong">
                <button
                  type="button"
                  className="min-w-0 flex-1 text-left"
                  onClick={() => void navigator.clipboard.writeText(code).then(() => setCopied(a.id))}
                  title={tr ? 'Kopyalamak için tıkla' : 'Click to copy'}
                >
                  <div className="truncate text-xs text-muted">
                    {a.issuer}
                    {a.label && <span className="text-faint"> · {a.label}</span>}
                  </div>
                  <div className={cx('font-mono text-2xl tracking-[0.2em] tabular-nums', copied === a.id ? 'text-ok' : 'text-fg')}>{code.replace(/(\d{3})(?=\d)/, '$1 ')}</div>
                </button>
                <Countdown left={left} total={a.period} size={26} />
                <IconButton
                  label={tr ? 'Sil' : 'Delete'}
                  className="opacity-0 group-hover:opacity-100"
                  onClick={() => confirm(tr ? `${a.issuer} silinsin mi?` : `Delete ${a.issuer}?`) && onChange(accounts.filter((x) => x.id !== a.id))}
                >
                  <Trash2 size={13} />
                </IconButton>
              </div>
            );
          })}
        </div>
      )}
      <p className="text-2xs text-faint">
        {tr ? '5 dakika işlem yapılmazsa otomatik kilitlenir. Anahtarlar Argon2id + AES-256-GCM ile şifrelenir.' : 'Auto-locks after 5 idle minutes. Secrets are encrypted with Argon2id + AES-256-GCM.'}
      </p>
    </ToolBody>
  );
}
