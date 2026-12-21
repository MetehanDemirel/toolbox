import { useDeferredValue, useEffect, useMemo, useState } from 'react';
import { useI18n } from '@/lib/i18n';
import { CodeArea, CopyButton, cx, DownloadButton, Panel, Segmented, SendTo, Split, Status, ToolBody, Toolbar, useSample } from '@/design/ui';
import type { ToolProps } from '@/lib/types';
import { maskPii, type MaskStyle, type PiiKind } from './core';

const kinds: { kind: PiiKind; tr: string; en: string }[] = [
  { kind: 'email', tr: 'E-posta', en: 'Email' },
  { kind: 'phone', tr: 'Telefon', en: 'Phone' },
  { kind: 'iban', tr: 'IBAN', en: 'IBAN' },
  { kind: 'tckn', tr: 'TC Kimlik', en: 'Turkish ID' },
  { kind: 'card', tr: 'Kart no', en: 'Card no.' },
  { kind: 'ip', tr: 'IP adresi', en: 'IP address' },
];

const SAMPLE = `Müşteri: Ayşe Yılmaz
E-posta: ayse.yilmaz@ornek.com · Tel: +90 532 123 45 67
IBAN: TR33 0006 1005 1978 6457 8413 26
TCKN: 10000000146
Kart: 4111 1111 1111 1111 (son kullanma 12/29)
Sunucu IP: 192.168.1.20`;

export default function PiiMasker({ input }: ToolProps) {
  const { t, lang } = useI18n();
  const tr = lang === 'tr';
  const [text, setText, demo] = useSample(SAMPLE);
  const [on, setOn] = useState<Set<PiiKind>>(() => new Set(['email', 'phone', 'iban', 'tckn', 'card']));
  const [style, setStyle] = useState<MaskStyle>('partial');

  useEffect(() => {
    if (input?.text != null) setText(input.text);
    else if (input?.files?.[0]) void input.files[0].text().then(setText);
  }, [input]);

  const deferred = useDeferredValue(text);
  const { text: out, findings } = useMemo(() => maskPii(deferred, on, style), [deferred, on, style]);
  const counts = kinds.map((k) => ({ ...k, n: findings.filter((f) => f.kind === k.kind).length }));

  const toggle = (k: PiiKind) =>
    setOn((s) => {
      const n = new Set(s);
      if (n.has(k)) n.delete(k);
      else n.add(k);
      return n;
    });

  return (
    <ToolBody>
      <Toolbar>
        <div className="flex flex-wrap gap-1.5">
          {counts.map((k) => (
            <button
              key={k.kind}
              type="button"
              aria-pressed={on.has(k.kind)}
              onClick={() => toggle(k.kind)}
              className={cx(
                'flex h-7 items-center gap-1.5 rounded-md border px-2.5 text-xs transition-colors',
                on.has(k.kind) ? 'border-accent/40 bg-accent-soft text-fg' : 'border-line text-faint hover:text-muted',
              )}
            >
              {tr ? k.tr : k.en}
              <span className={cx('font-mono text-2xs', k.n ? 'text-accent' : 'text-faint')}>{k.n}</span>
            </button>
          ))}
        </div>
        <div className="ml-auto">
          <Segmented
            id="pii-style"
            value={style}
            onChange={setStyle}
            options={[
              { value: 'partial', label: tr ? 'Kısmi' : 'Partial' },
              { value: 'full', label: tr ? 'Tam' : 'Full' },
              { value: 'label', label: tr ? 'Etiket' : 'Label' },
            ]}
          />
        </div>
      </Toolbar>
      <Split>
        <Panel label={t('input')}>
          <CodeArea value={text} data-demo={demo || undefined} onChange={(e) => setText(e.target.value)} />
        </Panel>
        <Panel
          label={t('output')}
          actions={
            <>
              <CopyButton text={out} compact />
              <DownloadButton data={() => out} filename="maskelenmis.txt" />
              <SendTo payload={() => ({ type: 'text', text: out })} />
            </>
          }
        >
          <CodeArea readOnly value={out} />
        </Panel>
      </Split>
      <Status
        tone={findings.length ? 'ok' : undefined}
        items={[
          `${findings.length} ${tr ? 'kayıt maskelendi' : 'items masked'}`,
          tr ? 'TCKN, IBAN ve kart numaraları sağlama ile doğrulanır' : 'IDs, IBANs and cards are checksum-verified',
        ]}
      />
    </ToolBody>
  );
}
