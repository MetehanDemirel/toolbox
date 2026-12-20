import { useMemo, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import { Button, CopyButton, cx, Field, Input, Metrics, NumField, Panel, Segmented, Toggle, ToolBody, Toolbar } from '@/design/ui';
import type { ToolProps } from '@/lib/types';
import { crackSeconds, entropyBits, estimateBits, generatePassphrase, generatePassword, humanTime, pool, strengthLabel, type SetName } from './core';
import { EN_LIST, TR_LIST } from './words';

const LABELS = [
  { tr: 'Çok zayıf', en: 'Very weak', c: 'bg-err' },
  { tr: 'Zayıf', en: 'Weak', c: 'bg-err' },
  { tr: 'Orta', en: 'Fair', c: 'bg-warn' },
  { tr: 'Güçlü', en: 'Strong', c: 'bg-ok' },
  { tr: 'Çok güçlü', en: 'Very strong', c: 'bg-accent' },
];

function Strength({ bits }: { bits: number }) {
  const { lang } = useI18n();
  const tr = lang === 'tr';
  const s = strengthLabel(bits);
  return (
    <div className="flex flex-col gap-3">
      <div className="flex gap-1">
        {LABELS.map((_, i) => (
          <div key={i} className={cx('h-1.5 flex-1 rounded-full transition-colors duration-150', i <= s ? LABELS[s].c : 'bg-line')} />
        ))}
      </div>
      <Metrics
        items={[
          { label: tr ? 'Güç' : 'Strength', value: tr ? LABELS[s].tr : LABELS[s].en, accent: s >= 3 },
          { label: tr ? 'Entropi' : 'Entropy', value: `${bits.toFixed(0)} bit` },
          { label: tr ? 'Çevrimiçi saldırı (10⁴/sn)' : 'Online attack (10⁴/s)', value: humanTime(crackSeconds(bits, 1e4), lang) },
          { label: tr ? 'Çevrimdışı GPU (10¹⁰/sn)' : 'Offline GPU (10¹⁰/s)', value: humanTime(crackSeconds(bits, 1e10), lang) },
        ]}
      />
    </div>
  );
}

function BigOutput({ value, onRefresh }: { value: string; onRefresh: () => void }) {
  return (
    <div className="flex items-center gap-2 rounded-lg border border-line bg-sunken p-2 pl-4">
      <span className="min-w-0 flex-1 break-all font-mono text-xl tracking-wide">{value || '—'}</span>
      <Button variant="ghost" onClick={onRefresh}>
        <RefreshCw size={14} />
      </Button>
      <CopyButton text={value} />
    </div>
  );
}

export default function PasswordGen({ section = 'password' }: ToolProps) {
  if (section === 'passphrase') return <Passphrase />;
  if (section === 'check') return <Check />;
  return <Password />;
}

function Password() {
  const { lang } = useI18n();
  const tr = lang === 'tr';
  const [length, setLength] = useState(20);
  const [sets, setSets] = useState<SetName[]>(['lower', 'upper', 'digits', 'symbols']);
  const [excl, setExcl] = useState(true);
  const [nonce, setNonce] = useState(0);
  const len = Math.max(4, Math.min(128, Math.round(length) || 4));
  const opts = { length: len, sets, excludeAmbiguous: excl };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const pw = useMemo(() => generatePassword(opts), [len, sets, excl, nonce]);
  const bits = entropyBits(pool(opts).join('').length, len);
  const toggle = (s: SetName) => setSets((x) => (x.includes(s) ? (x.length > 1 ? x.filter((y) => y !== s) : x) : [...x, s]));

  return (
    <ToolBody>
      <BigOutput value={pw} onRefresh={() => setNonce((n) => n + 1)} />
      <Toolbar>
        <Field label={`${tr ? 'Uzunluk' : 'Length'}: ${len}`} className="w-64">
          <input type="range" min={6} max={64} value={len} onChange={(e) => setLength(+e.target.value)} className="accent-[var(--accent)]" />
        </Field>
        <NumField lang={lang} value={length} onChange={setLength} className="w-20" />
        {(['lower', 'upper', 'digits', 'symbols'] as SetName[]).map((s) => (
          <Toggle key={s} checked={sets.includes(s)} onChange={() => toggle(s)} label={{ lower: 'a–z', upper: 'A–Z', digits: '0–9', symbols: '!@#' }[s]} />
        ))}
        <Toggle checked={excl} onChange={setExcl} label={tr ? 'Karışanları çıkar (l 1 O 0)' : 'No look-alikes (l 1 O 0)'} />
      </Toolbar>
      <Strength bits={bits} />
    </ToolBody>
  );
}

function Passphrase() {
  const { lang } = useI18n();
  const tr = lang === 'tr';
  const [listLang, setListLang] = useState<'tr' | 'en'>(lang);
  const [words, setWords] = useState(5);
  const [sep, setSep] = useState('-');
  const [cap, setCap] = useState(true);
  const [num, setNum] = useState(true);
  const [nonce, setNonce] = useState(0);
  const list = listLang === 'tr' ? TR_LIST : EN_LIST;
  const n = Math.max(3, Math.min(12, Math.round(words) || 3));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const pp = useMemo(() => generatePassphrase(list, { words: n, separator: sep, capitalize: cap, addNumber: num }), [list, n, sep, cap, num, nonce]);

  return (
    <ToolBody>
      <BigOutput value={pp.text} onRefresh={() => setNonce((x) => x + 1)} />
      <Toolbar>
        <Segmented
          id="pp-lang"
          value={listLang}
          onChange={setListLang}
          options={[
            { value: 'tr', label: `Türkçe · ${TR_LIST.length}` },
            { value: 'en', label: `English · ${EN_LIST.length}` },
          ]}
        />
        <Field label={`${tr ? 'Kelime' : 'Words'}: ${n}`} className="w-48">
          <input type="range" min={3} max={10} value={n} onChange={(e) => setWords(+e.target.value)} className="accent-[var(--accent)]" />
        </Field>
        <Field label={tr ? 'Ayraç' : 'Separator'}>
          <Input value={sep} onChange={(e) => setSep(e.target.value.slice(0, 3))} className="w-14 text-center font-mono" />
        </Field>
        <Toggle checked={cap} onChange={setCap} label={tr ? 'Baş harf büyük' : 'Capitalize'} />
        <Toggle checked={num} onChange={setNum} label={tr ? 'Sayı ekle' : 'Add a number'} />
      </Toolbar>
      <Strength bits={pp.bits} />
      <p className="text-2xs text-faint">
        {tr
          ? `Entropi, listedeki ${list.length} kelimeden rastgele seçime göre hesaplanır (kelime başına ${Math.log2(list.length).toFixed(1)} bit).`
          : `Entropy assumes random picks from ${list.length} words (${Math.log2(list.length).toFixed(1)} bits per word).`}
      </p>
    </ToolBody>
  );
}

function Check() {
  const { lang } = useI18n();
  const [pw, setPw] = useState('');
  const [show, setShow] = useState(false);
  return (
    <ToolBody>
      <Panel bodyClassName="flex items-center gap-2 p-3">
        <input
          type={show ? 'text' : 'password'}
          value={pw}
          onChange={(e) => setPw(e.target.value)}
          autoFocus
          autoComplete="off"
          placeholder={lang === 'tr' ? 'Parolanızı yazın (cihazdan çıkmaz)' : 'Type a password (never leaves this device)'}
          className="h-11 flex-1 bg-transparent font-mono text-lg outline-none"
        />
        <Toggle checked={show} onChange={setShow} label={lang === 'tr' ? 'Göster' : 'Show'} />
      </Panel>
      <Strength bits={estimateBits(pw)} />
      <p className="text-2xs text-faint">
        {lang === 'tr'
          ? 'Kaba bir tahmindir: karakter çeşitliliği ve uzunluk ölçülür; sık parolalar, tarihler ve diziler cezalandırılır.'
          : 'A rough estimate: charset and length, with penalties for common passwords, dates and sequences.'}
      </p>
    </ToolBody>
  );
}
