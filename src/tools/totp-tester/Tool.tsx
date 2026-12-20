import { useEffect, useState } from 'react';
import { createHMAC, createMD5, createSHA1, createSHA256, createSHA512 } from 'hash-wasm';
import { useI18n } from '@/lib/i18n';
import { hotp, isBase32, parseOtpUri, secondsLeft, toOtpUri, totp, type OtpAlgo } from '@/lib/otp';
import { CodeArea, CopyButton, cx, Field, Input, KVList, NumField, Panel, Segmented, Select, ToolBody, Toolbar } from '@/design/ui';
import { Countdown } from '@/design/Countdown';
import type { ToolProps } from '@/lib/types';

function useTick() {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(id);
  }, []);
  return now;
}

export default function TotpTester({ input, section = 'totp' }: ToolProps) {
  return section === 'hmac' ? <Hmac input={input} /> : <Totp input={input} />;
}

function Totp({ input }: Pick<ToolProps, 'input'>) {
  const { lang } = useI18n();
  const tr = lang === 'tr';
  const now = useTick();
  const [secret, setSecret] = useState('JBSWY3DPEHPK3PXP');
  const [algo, setAlgo] = useState<OtpAlgo>('SHA1');
  const [digits, setDigits] = useState(6);
  const [period, setPeriod] = useState(30);
  const [mode, setMode] = useState<'totp' | 'hotp'>('totp');
  const [counter, setCounter] = useState(0);
  const [check, setCheck] = useState('');

  useEffect(() => {
    const t = input?.text?.trim();
    if (!t) return;
    const p = parseOtpUri(t);
    if (p) {
      setSecret(p.secret);
      setAlgo(p.algorithm);
      setDigits(p.digits);
      setPeriod(p.period);
    } else if (isBase32(t)) setSecret(t);
  }, [input]);

  const valid = isBase32(secret);
  const d = Math.max(4, Math.min(10, Math.round(digits) || 6));
  const per = Math.max(5, Math.min(300, Math.round(period) || 30));
  const acct = { secret, algorithm: algo, digits: d, period: per };
  const code = valid ? (mode === 'totp' ? totp(acct, now) : hotp(secret, counter, d, algo)) : '';
  const left = secondsLeft(per, now);
  const window = valid && mode === 'totp' ? [-1, 1].map((k) => totp(acct, now + k * per * 1000)) : [];
  const verify = check.replace(/\s/g, '');
  const verifyResult = verify && valid ? [-1, 0, 1].find((k) => totp(acct, now + k * per * 1000) === verify) : undefined;

  return (
    <ToolBody>
      <Toolbar>
        <Segmented id="otp-mode" value={mode} onChange={setMode} options={[{ value: 'totp', label: 'TOTP' }, { value: 'hotp', label: 'HOTP' }]} />
        <Select value={algo} onChange={setAlgo} options={['SHA1', 'SHA256', 'SHA512'].map((a) => ({ value: a as OtpAlgo, label: a }))} className="w-28" />
        <NumField lang={lang} value={digits} onChange={setDigits} className="w-20" suffix={tr ? 'hane' : 'digits'} />
        {mode === 'totp' ? <NumField lang={lang} value={period} onChange={setPeriod} className="w-20" suffix="sn" /> : <NumField lang={lang} value={counter} onChange={setCounter} className="w-24" suffix={tr ? 'sayaç' : 'counter'} />}
      </Toolbar>
      <Field label={tr ? 'Gizli anahtar (Base32) veya otpauth:// adresi' : 'Secret (Base32) or otpauth:// URI'}>
        <Input
          value={secret}
          onChange={(e) => {
            const p = parseOtpUri(e.target.value);
            if (p) {
              setSecret(p.secret);
              setAlgo(p.algorithm);
              setDigits(p.digits);
              setPeriod(p.period);
            } else setSecret(e.target.value);
          }}
          className={cx('h-10 font-mono', !valid && secret && 'border-err')}
        />
      </Field>
      <div className="flex items-center justify-center gap-6 rounded-lg border border-line bg-surface py-8">
        {valid ? (
          <>
            <span className="font-mono text-5xl tracking-[0.25em] tabular-nums">{code.replace(/(\d{3})(?=\d)/g, '$1 ')}</span>
            {mode === 'totp' && <Countdown left={left} total={per} size={40} />}
            <CopyButton text={code} />
          </>
        ) : (
          <span className="text-sm text-err">{tr ? 'Geçerli bir Base32 anahtar girin' : 'Enter a valid Base32 secret'}</span>
        )}
      </div>
      {mode === 'totp' && valid && (
        <div className="grid gap-3 lg:grid-cols-2">
          <Panel label={tr ? 'Komşu pencereler' : 'Adjacent windows'}>
            <KVList rows={[[tr ? 'Önceki' : 'Previous', window[0]], [tr ? 'Sonraki' : 'Next', window[1]], ['URI', <span className="text-2xs">{toOtpUri({ issuer: '', label: 'test', ...acct })}</span>]]} />
          </Panel>
          <Panel label={tr ? 'Kod doğrula (±1 pencere)' : 'Verify a code (±1 window)'} bodyClassName="flex items-center gap-3 p-3">
            <Input value={check} onChange={(e) => setCheck(e.target.value)} placeholder="123456" className={cx('h-10 w-40 text-center font-mono text-lg', verify && (verifyResult !== undefined ? 'border-ok' : 'border-err'))} />
            {verify && (
              <span className={cx('text-xs', verifyResult !== undefined ? 'text-ok' : 'text-err')}>
                {verifyResult === undefined ? (tr ? 'Geçersiz' : 'Invalid') : verifyResult === 0 ? (tr ? 'Geçerli (şimdiki)' : 'Valid (current)') : verifyResult < 0 ? (tr ? 'Geçerli (önceki pencere)' : 'Valid (previous window)') : tr ? 'Geçerli (sonraki pencere)' : 'Valid (next window)'}
              </span>
            )}
          </Panel>
        </div>
      )}
    </ToolBody>
  );
}

const HMAC_ALGOS = { sha256: createSHA256, sha512: createSHA512, sha1: createSHA1, md5: createMD5 } as const;

function Hmac({ input }: Pick<ToolProps, 'input'>) {
  const { lang } = useI18n();
  const tr = lang === 'tr';
  const [msg, setMsg] = useState('{"event":"payment.completed","id":42}');
  const [key, setKey] = useState('whsec_test_anahtari');
  const [algo, setAlgo] = useState<keyof typeof HMAC_ALGOS>('sha256');
  const [expected, setExpected] = useState('');
  const [out, setOut] = useState<{ hex: string; b64: string } | null>(null);

  useEffect(() => {
    if (input?.text != null) setMsg(input.text);
  }, [input]);

  useEffect(() => {
    let alive = true;
    void (async () => {
      const h = await createHMAC(HMAC_ALGOS[algo](), key);
      h.init();
      h.update(msg);
      const bin = h.digest('binary');
      if (alive) setOut({ hex: [...bin].map((b) => b.toString(16).padStart(2, '0')).join(''), b64: btoa(String.fromCharCode(...bin)) });
    })();
    return () => {
      alive = false;
    };
  }, [msg, key, algo]);

  const exp = expected.trim().replace(/^sha\d+=/, '');
  const ok = !!exp && !!out && (exp.toLowerCase() === out.hex || exp === out.b64);

  return (
    <ToolBody>
      <Toolbar>
        <Segmented id="hmac-algo" value={algo} onChange={setAlgo} options={[{ value: 'sha256', label: 'SHA-256' }, { value: 'sha512', label: 'SHA-512' }, { value: 'sha1', label: 'SHA-1' }, { value: 'md5', label: 'MD5' }]} />
      </Toolbar>
      <Field label={tr ? 'Gizli anahtar' : 'Secret key'}>
        <Input value={key} onChange={(e) => setKey(e.target.value)} className="font-mono" />
      </Field>
      <Panel label={tr ? 'Mesaj / gövde' : 'Message / body'} className="shrink-0">
        <CodeArea value={msg} onChange={(e) => setMsg(e.target.value)} className="min-h-28" rows={5} />
      </Panel>
      {out && (
        <Panel label="HMAC">
          <KVList rows={[['hex', out.hex, out.hex], ['base64', out.b64, out.b64], [tr ? 'Başlık biçimi' : 'Header style', `${algo}=${out.hex}`, `${algo}=${out.hex}`]]} />
        </Panel>
      )}
      <Field label={tr ? 'Beklenen imza (webhook başlığındaki)' : 'Expected signature (from the webhook header)'}>
        <Input value={expected} onChange={(e) => setExpected(e.target.value)} className={cx('font-mono', exp && (ok ? 'border-ok' : 'border-err'))} />
      </Field>
      {exp && <p className={cx('text-xs', ok ? 'text-ok' : 'text-err')}>{ok ? (tr ? '✓ İmza eşleşiyor' : '✓ Signature matches') : tr ? '✕ İmza eşleşmiyor' : '✕ Signature does not match'}</p>}
    </ToolBody>
  );
}
