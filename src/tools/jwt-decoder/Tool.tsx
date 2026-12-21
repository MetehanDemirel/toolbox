import { useEffect, useState } from 'react';
import { useI18n } from '@/lib/i18n';
import { CodeArea, CopyButton, cx, Panel, SendTo, Status, ToolBody, useSample } from '@/design/ui';
import type { ToolProps } from '@/lib/types';
import { decodeJwt, expiry, humanDuration } from './core';

const SAMPLE =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiI0MiIsIm5hbWUiOiLDh2HEn3LEsSIsImV4cCI6MjAwMDAwMDAwMH0.sig';

const TIME_CLAIMS = new Set(['exp', 'iat', 'nbf', 'auth_time']);

export default function JwtDecoder({ input }: ToolProps) {
  const { lang } = useI18n();
  const [token, setToken, demo] = useSample(SAMPLE);
  const [now, setNow] = useState(() => Date.now() / 1000);

  useEffect(() => {
    if (input?.text) setToken(input.text);
  }, [input]);
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now() / 1000), 1000);
    return () => clearInterval(id);
  }, []);

  let decoded: ReturnType<typeof decodeJwt> | null = null;
  let error: string | null = null;
  try {
    decoded = decodeJwt(token);
  } catch (e) {
    error = (e as Error).message;
  }
  const exp = decoded ? expiry(decoded.payload, now) : null;
  const parts = token.trim().replace(/^Bearer\s+/i, '').split('.');

  const expText =
    !exp || exp.state === 'none'
      ? lang === 'tr' ? 'Süre sınırı yok' : 'No expiry'
      : exp.state === 'valid'
        ? `${lang === 'tr' ? 'Geçerli, kalan' : 'Valid, expires in'} ${humanDuration(exp.seconds, lang)}`
        : exp.state === 'expired'
          ? `${lang === 'tr' ? 'Süresi doldu' : 'Expired'} ${humanDuration(exp.seconds, lang)} ${lang === 'tr' ? 'önce' : 'ago'}`
          : `${lang === 'tr' ? 'Henüz geçerli değil' : 'Not valid yet'}`;

  return (
    <ToolBody>
      <Panel label="Token" className="shrink-0">
        <CodeArea value={token} data-demo={demo || undefined} onChange={(e) => setToken(e.target.value)} className="min-h-20 break-all" rows={3} />
        {!error && (
          <div className="border-t border-line px-3 py-2 font-mono text-2xs break-all">
            <span className="text-err">{parts[0]}</span>
            <span className="text-faint">.</span>
            <span className="text-accent">{parts[1]}</span>
            <span className="text-faint">.</span>
            <span className="text-ok">{parts[2]}</span>
          </div>
        )}
      </Panel>
      {decoded && (
        <div className="grid min-h-0 flex-1 gap-3 lg:grid-cols-[1fr_1.4fr]">
          <Panel label="Header" actions={<CopyButton compact text={JSON.stringify(decoded.header, null, 2)} />}>
            <CodeArea readOnly value={JSON.stringify(decoded.header, null, 2)} className="min-h-24" />
          </Panel>
          <Panel
            label="Payload"
            actions={
              <>
                <CopyButton compact text={JSON.stringify(decoded.payload, null, 2)} />
                <SendTo payload={() => ({ type: 'json', text: JSON.stringify(decoded!.payload, null, 2) })} />
              </>
            }
          >
            <div className="flex flex-col divide-y divide-line">
              {Object.entries(decoded.payload).map(([k, v]) => (
                <div key={k} className="grid grid-cols-[120px_1fr] gap-3 px-3 py-1.5 font-mono text-xs">
                  <span className="text-muted">{k}</span>
                  <span className="break-all">
                    {JSON.stringify(v)}
                    {TIME_CLAIMS.has(k) && typeof v === 'number' && (
                      <span className="ml-2 text-faint">{new Date(v * 1000).toLocaleString(lang)}</span>
                    )}
                  </span>
                </div>
              ))}
            </div>
          </Panel>
        </div>
      )}
      <Status
        tone={error ? 'err' : exp?.state === 'expired' ? 'warn' : 'ok'}
        items={[error ? `✕ ${error}` : `✓ ${String(decoded?.header.alg ?? '?')}`, !error && expText]}
      />
      <p className={cx('text-2xs text-faint')}>
        {lang === 'tr'
          ? 'İmza doğrulanmaz. Token bu cihazdan çıkmaz.'
          : 'The signature is not verified. The token never leaves this device.'}
      </p>
    </ToolBody>
  );
}
