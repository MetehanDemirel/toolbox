import { useState } from 'react';
import { Plus, Trophy, X } from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import { fmtMoney, fmtNum } from '@/lib/format';
import { Button, cx, IconButton, Input, Metrics, NumField, Panel, Select, ToolBody, Toolbar } from '@/design/ui';
import type { ToolProps } from '@/lib/types';

export default function EverydayMoney({ section = 'split' }: ToolProps) {
  if (section === 'unit') return <UnitPrice />;
  if (section === 'fuel') return <Fuel />;
  return <Split />;
}

function Split() {
  const { lang } = useI18n();
  const tr = lang === 'tr';
  const [bill, setBill] = useState(2450);
  const [people, setPeople] = useState(4);
  const [tip, setTip] = useState(10);
  const [round, setRound] = useState(true);
  const n = Math.max(1, Math.round(people) || 1);
  const total = (bill || 0) * (1 + (tip || 0) / 100);
  const each = round ? Math.ceil(total / n / 5) * 5 : total / n;
  const m = (x: number) => fmtMoney(x, lang);
  return (
    <ToolBody>
      <Toolbar>
        <NumField lang={lang} label={tr ? 'Hesap' : 'Bill'} value={bill} onChange={setBill} suffix="₺" className="w-36" />
        <NumField lang={lang} label={tr ? 'Kişi' : 'People'} value={people} onChange={setPeople} className="w-20" />
        <div className="flex items-end gap-1">
          {[0, 5, 10, 15].map((t) => (
            <button key={t} type="button" onClick={() => setTip(t)} className={cx('h-8 rounded-md px-3 font-mono text-xs', tip === t ? 'bg-accent-soft text-accent' : 'text-muted hover:bg-surface-2')}>
              %{t}
            </button>
          ))}
          <NumField lang={lang} label={tr ? 'Bahşiş' : 'Tip'} value={tip} onChange={setTip} suffix="%" className="w-20" />
        </div>
        <Button variant={round ? 'solid' : 'ghost'} onClick={() => setRound(!round)}>
          {tr ? '5 ₺’ye yuvarla' : 'Round up to 5'}
        </Button>
      </Toolbar>
      <Metrics
        items={[
          { label: tr ? 'Kişi başı' : 'Per person', value: m(each), accent: true },
          { label: tr ? 'Bahşiş' : 'Tip', value: m(total - (bill || 0)) },
          { label: tr ? 'Toplam' : 'Total', value: m(total) },
          { label: tr ? 'Yuvarlama fazlası' : 'Round-up extra', value: m(each * n - total) },
        ]}
      />
    </ToolBody>
  );
}

const UNITS = { g: 0.001, kg: 1, ml: 0.001, l: 1, adet: 1 } as const;
type U = keyof typeof UNITS;
interface Item {
  name: string;
  price: number;
  qty: number;
  unit: U;
  pack: number;
}

function UnitPrice() {
  const { lang } = useI18n();
  const tr = lang === 'tr';
  const [items, setItems] = useState<Item[]>([
    { name: 'A', price: 89.9, qty: 750, unit: 'ml', pack: 1 },
    { name: 'B', price: 139.5, qty: 1.2, unit: 'l', pack: 1 },
    { name: 'C', price: 239, qty: 500, unit: 'ml', pack: 4 },
  ]);
  const per = (i: Item) => i.price / (i.qty * UNITS[i.unit] * (i.pack || 1));
  const values = items.map(per);
  const best = values.indexOf(Math.min(...values.filter(Number.isFinite)));
  const base = (u: U) => (u === 'g' || u === 'kg' ? 'kg' : u === 'adet' ? (tr ? 'adet' : 'pc') : 'L');
  const set = (i: number, p: Partial<Item>) => setItems(items.map((x, j) => (j === i ? { ...x, ...p } : x)));
  return (
    <ToolBody>
      <Panel bodyClassName="flex flex-col gap-2 p-3">
        {items.map((it, i) => (
          <div key={i} className={cx('grid grid-cols-[60px_1fr_1fr_90px_80px_1fr_auto] items-center gap-2 rounded-md p-1', i === best && 'bg-accent-soft')}>
            <Input value={it.name} onChange={(e) => set(i, { name: e.target.value })} />
            <NumField lang={lang} value={it.price} onChange={(price) => set(i, { price })} suffix="₺" />
            <NumField lang={lang} value={it.qty} onChange={(qty) => set(i, { qty })} />
            <Select value={it.unit} onChange={(unit) => set(i, { unit })} options={(Object.keys(UNITS) as U[]).map((u) => ({ value: u, label: u }))} />
            <NumField lang={lang} value={it.pack} onChange={(pack) => set(i, { pack })} suffix="×" />
            <span className={cx('flex items-center gap-1.5 font-mono text-sm', i === best ? 'text-accent' : 'text-muted')}>
              {i === best && <Trophy size={13} />}
              {Number.isFinite(values[i]) ? `${fmtMoney(values[i], lang)} / ${base(it.unit)}` : '—'}
            </span>
            <IconButton label="remove" onClick={() => setItems(items.filter((_, j) => j !== i))}>
              <X size={13} />
            </IconButton>
          </div>
        ))}
        <div>
          <Button variant="ghost" onClick={() => setItems([...items, { name: String.fromCharCode(65 + items.length), price: 0, qty: 1, unit: 'kg', pack: 1 }])}>
            <Plus size={13} /> {tr ? 'Ürün ekle' : 'Add item'}
          </Button>
        </div>
      </Panel>
      {best >= 0 && items.length > 1 && (
        <p className="text-sm">
          {tr ? 'En ucuzu' : 'Cheapest'}: <span className="text-accent">{items[best].name}</span>
          {(() => {
            const worst = Math.max(...values.filter(Number.isFinite));
            return worst > values[best] ? ` · ${tr ? 'en pahalıdan' : 'vs. the dearest:'} %${fmtNum((1 - values[best] / worst) * 100, lang, 1)} ${tr ? 'daha ucuz' : 'cheaper'}` : '';
          })()}
        </p>
      )}
    </ToolBody>
  );
}

function Fuel() {
  const { lang } = useI18n();
  const tr = lang === 'tr';
  const [km, setKm] = useState(450);
  const [cons, setCons] = useState(6.5);
  const [price, setPrice] = useState(47.5);
  const [people, setPeople] = useState(1);
  const [tolls, setTolls] = useState(0);
  const [round, setRound] = useState(false);
  const dist = (km || 0) * (round ? 2 : 1);
  const litres = (dist * (cons || 0)) / 100;
  const cost = litres * (price || 0) + (tolls || 0);
  const m = (x: number) => fmtMoney(x, lang);
  return (
    <ToolBody>
      <Toolbar>
        <NumField lang={lang} label={tr ? 'Mesafe' : 'Distance'} value={km} onChange={setKm} suffix="km" className="w-28" />
        <NumField lang={lang} label={tr ? 'Tüketim' : 'Consumption'} value={cons} onChange={setCons} suffix="L/100" className="w-32" />
        <NumField lang={lang} label={tr ? 'Litre fiyatı' : 'Price per litre'} value={price} onChange={setPrice} suffix="₺" className="w-28" />
        <NumField lang={lang} label={tr ? 'Köprü / otoyol' : 'Tolls'} value={tolls} onChange={setTolls} suffix="₺" className="w-28" />
        <NumField lang={lang} label={tr ? 'Kişi' : 'People'} value={people} onChange={setPeople} className="w-20" />
        <Button variant={round ? 'solid' : 'ghost'} onClick={() => setRound(!round)}>
          {tr ? 'Gidiş-dönüş' : 'Round trip'}
        </Button>
      </Toolbar>
      <Metrics
        items={[
          { label: tr ? 'Toplam masraf' : 'Total cost', value: m(cost), accent: true },
          { label: tr ? 'Kişi başı' : 'Per person', value: m(cost / Math.max(1, Math.round(people) || 1)) },
          { label: tr ? 'Yakıt' : 'Fuel', value: `${fmtNum(litres, lang, 1)} L` },
          { label: tr ? 'Km başı' : 'Per km', value: m(dist ? (litres * (price || 0)) / dist : 0) },
        ]}
      />
    </ToolBody>
  );
}
