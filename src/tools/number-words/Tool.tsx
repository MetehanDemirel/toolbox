import { useEffect, useState } from 'react';
import { useI18n } from '@/lib/i18n';
import { CopyButton, Input, Panel, Segmented, SendTo, Status, Toggle, ToolBody, Toolbar } from '@/design/ui';
import type { ToolProps } from '@/lib/types';
import { amountEn, amountTr, invoiceTr, splitAmount, type Currency } from './core';

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="group flex items-start gap-3 border-b border-line px-4 py-3 last:border-0">
      <div className="min-w-0 flex-1">
        <div className="mb-0.5 text-2xs text-faint">{label}</div>
        <div className="break-words text-[15px] leading-snug">{value || '—'}</div>
      </div>
      {value && (
        <div className="flex opacity-60 transition-opacity group-hover:opacity-100">
          <CopyButton text={value} compact />
          <SendTo payload={() => ({ type: 'text', text: value })} />
        </div>
      )}
    </div>
  );
}

export default function NumberWords({ input }: ToolProps) {
  const { lang } = useI18n();
  const tr = lang === 'tr';
  const [raw, setRaw] = useState('1250,50');
  const [cur, setCur] = useState<Currency>('TRY');
  const [british, setBritish] = useState(false);
  const [cheque, setCheque] = useState(false);

  useEffect(() => {
    if (input?.text) setRaw(input.text.trim());
  }, [input]);

  const parsed = splitAmount(raw);
  const valid = !!parsed;

  return (
    <ToolBody>
      <Toolbar>
        <Input
          value={raw}
          onChange={(e) => setRaw(e.target.value)}
          autoFocus
          inputMode="decimal"
          className="h-11 w-64 px-3 font-mono text-lg"
          placeholder="1.250,50"
        />
        <Segmented
          id="nw-cur"
          value={cur}
          onChange={setCur}
          options={[
            { value: 'TRY', label: '₺ TL' },
            { value: 'USD', label: '$' },
            { value: 'EUR', label: '€' },
            { value: 'GBP', label: '£' },
            { value: 'none', label: tr ? 'Sayı' : 'Number' },
          ]}
        />
      </Toolbar>
      <Panel label="Türkçe" bodyClassName="">
        <Row label={tr ? 'Okunuş' : 'Spelled out'} value={valid ? amountTr(raw, cur) : ''} />
        {cur !== 'none' && <Row label={tr ? 'Fatura / çek biçimi' : 'Invoice / cheque style'} value={valid ? invoiceTr(raw, cur) : ''} />}
      </Panel>
      <Panel
        label="English"
        actions={
          <div className="flex gap-3">
            <Toggle checked={british} onChange={setBritish} label='"and"' />
            {cur !== 'none' && <Toggle checked={cheque} onChange={setCheque} label={tr ? 'Çek (xx/100)' : 'Cheque (xx/100)'} />}
          </div>
        }
      >
        <Row label={tr ? 'Okunuş' : 'Spelled out'} value={valid ? amountEn(raw, cur, { british, cheque }) : ''} />
      </Panel>
      <Status
        tone={valid ? undefined : 'err'}
        items={[
          valid
            ? `${tr ? 'Okunan' : 'Parsed'}: ${parsed.neg ? '-' : ''}${parsed.int.toLocaleString(tr ? 'tr-TR' : 'en-US')}${cur !== 'none' ? `,${String(parsed.frac).padStart(2, '0')}` : ''}`
            : tr ? 'Geçerli bir sayı girin' : 'Enter a valid number',
          tr ? 'Kuruş 2 haneye yuvarlanır' : 'Fractions round to 2 digits',
        ]}
      />
    </ToolBody>
  );
}
