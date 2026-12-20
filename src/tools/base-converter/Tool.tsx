import { useEffect, useState } from 'react';
import { useI18n } from '@/lib/i18n';
import { CopyButton, cx, Input, KVList, NumField, Panel, Segmented, ToolBody, Toolbar } from '@/design/ui';
import type { ToolProps } from '@/lib/types';
import { bitOp, group, parseBase, toBase, twos, type BitOp } from './core';

const BASES = [
  { b: 2, tr: 'İkili (2)', en: 'Binary (2)', g: 4 },
  { b: 8, tr: 'Sekizli (8)', en: 'Octal (8)', g: 3 },
  { b: 10, tr: 'Onluk (10)', en: 'Decimal (10)', g: 3 },
  { b: 16, tr: 'Onaltılık (16)', en: 'Hex (16)', g: 4 },
];

export default function BaseConverter({ input }: ToolProps) {
  const { lang } = useI18n();
  const tr = lang === 'tr';
  const [value, setValue] = useState<bigint | null>(255n);
  const [edit, setEdit] = useState<{ base: number; text: string } | null>(null);
  const [custom, setCustom] = useState(36);
  const [op, setOp] = useState<BitOp>('and');
  const [operand, setOperand] = useState('0x0F');
  const [width, setWidth] = useState<'8' | '16' | '32' | '64'>('32');

  useEffect(() => {
    const t = input?.text?.trim();
    if (!t) return;
    setValue(/^0x/i.test(t) ? parseBase(t, 16) : /^0b/i.test(t) ? parseBase(t, 2) : parseBase(t, 10));
  }, [input]);

  const cb = Math.max(2, Math.min(36, Math.round(custom) || 36));
  const field = (base: number, g: number) => {
    const shown = edit?.base === base ? edit.text : value === null ? '' : group(toBase(value, base), g, base === 10 ? (tr ? '.' : ',') : ' ');
    return (
      <div className="flex items-center gap-2">
        <Input
          value={shown}
          onFocus={() => setEdit({ base, text: value === null ? '' : toBase(value, base) })}
          onBlur={() => setEdit(null)}
          onChange={(e) => {
            const text = base === 10 ? e.target.value.replace(/[.,]/g, '') : e.target.value;
            setEdit({ base, text: e.target.value });
            setValue(parseBase(text, base));
          }}
          className={cx('h-10 flex-1 font-mono text-[15px]', edit?.base === base && value === null && 'border-err')}
        />
        <CopyButton text={value === null ? '' : toBase(value, base)} compact />
      </div>
    );
  };

  const bits = Number(width);
  const b = parseBase(operand, /^\s*0x/i.test(operand) ? 16 : /^\s*0b/i.test(operand) ? 2 : 10);
  const res = value !== null && (op === 'not' || b !== null) ? bitOp(value, b ?? 0n, op, bits) : null;

  return (
    <ToolBody>
      <Panel bodyClassName="grid gap-3 p-4 md:grid-cols-2">
        {BASES.map((x) => (
          <label key={x.b} className="flex flex-col gap-1">
            <span className="text-2xs text-faint">{tr ? x.tr : x.en}</span>
            {field(x.b, x.g)}
          </label>
        ))}
        <label className="flex flex-col gap-1">
          <span className="flex items-center gap-2 text-2xs text-faint">
            {tr ? 'Özel taban' : 'Custom base'} <NumField lang={lang} value={custom} onChange={setCustom} className="h-6 w-14" />
          </span>
          {field(cb, 4)}
        </label>
      </Panel>
      {value !== null && (
        <div className="grid gap-3 lg:grid-cols-2">
          <Panel label={tr ? 'Bit görünümü' : 'Bit view'} actions={<Segmented id="bw" value={width} onChange={setWidth} options={['8', '16', '32', '64'].map((w) => ({ value: w as '8', label: w }))} />}>
            <div className="flex flex-wrap gap-x-3 gap-y-1 p-3 font-mono text-sm">
              {group(twos(value, bits), 4).split(' ').map((nib, i) => (
                <span key={i}>
                  {[...nib].map((c, j) => (
                    <span key={j} className={c === '1' ? 'text-accent' : 'text-faint'}>
                      {c}
                    </span>
                  ))}
                </span>
              ))}
            </div>
            <KVList rows={[[tr ? 'Bit sayısı' : 'Bit length', value === 0n ? 1 : toBase(value < 0n ? -value : value, 2).length], [tr ? 'Bir olan bitler' : 'Set bits', [...twos(value, bits)].filter((c) => c === '1').length], ['ASCII', value >= 32n && value < 127n ? String.fromCharCode(Number(value)) : '—']]} />
          </Panel>
          <Panel label={tr ? 'Bit işlemi' : 'Bitwise operation'} bodyClassName="flex flex-col gap-3 p-3">
            <Toolbar>
              <Segmented id="bop" value={op} onChange={setOp} options={(['and', 'or', 'xor', 'shl', 'shr', 'not'] as BitOp[]).map((o) => ({ value: o, label: { and: 'AND', or: 'OR', xor: 'XOR', shl: '<<', shr: '>>', not: 'NOT' }[o] }))} />
              {op !== 'not' && <Input value={operand} onChange={(e) => setOperand(e.target.value)} className="w-32 font-mono" />}
            </Toolbar>
            {res !== null && (
              <KVList className="-mx-3" rows={[['dec', res.toString(), res.toString()], ['hex', '0x' + toBase(res, 16), '0x' + toBase(res, 16)], ['bin', group(twos(res, bits), 4), twos(res, bits)]]} />
            )}
          </Panel>
        </div>
      )}
    </ToolBody>
  );
}
