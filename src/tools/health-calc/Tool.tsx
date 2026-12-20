import { useEffect, useState } from 'react';
import { useI18n } from '@/lib/i18n';
import { kvGet, kvSet } from '@/lib/storage';
import { fmtNum } from '@/lib/format';
import { cx, KVList, Metrics, NumField, Panel, Segmented, Select, ToolBody } from '@/design/ui';
import type { ToolProps } from '@/lib/types';
import { ACTIVITY, bmi, bmiClass, bmr, healthyRange, macros, navyBodyFat, waterLitres, type Sex } from './core';

interface Profile {
  sex: Sex;
  age: number;
  cm: number;
  kg: number;
  act: number;
  goal: 'lose' | 'keep' | 'gain';
  waist: number;
  neck: number;
  hip: number;
}

export default function HealthCalc(_: ToolProps) {
  const { lang } = useI18n();
  const tr = lang === 'tr';
  const [p, setP] = useState<Profile>({ sex: 'f', age: 30, cm: 168, kg: 62, act: 2, goal: 'keep', waist: 72, neck: 33, hip: 96 });
  useEffect(() => {
    void kvGet<Profile | null>('health.profile', null).then((x) => x && setP(x));
  }, []);
  const set = (patch: Partial<Profile>) => {
    const n = { ...p, ...patch };
    setP(n);
    void kvSet('health.profile', n);
  };
  const f = (n: number, d = 1) => fmtNum(n, lang, d);

  const b = bmi(p.kg, p.cm);
  const cls = bmiClass(b);
  const base = bmr(p.sex, p.kg, p.cm, p.age);
  const tdee = base * ACTIVITY[p.act].f;
  const target = tdee + { lose: -500, keep: 0, gain: 300 }[p.goal];
  const m = macros(target, { p: 0.3, c: 0.4, f: 0.3 });
  const [lo, hi] = healthyRange(p.cm);
  const bf = navyBodyFat(p.sex, p.cm, p.waist, p.neck, p.hip);
  const ok = p.kg > 0 && p.cm > 0 && p.age > 0;

  return (
    <ToolBody>
      <Panel bodyClassName="flex flex-wrap items-end gap-3 p-3">
        <Segmented id="sex" value={p.sex} onChange={(sex) => set({ sex })} options={[{ value: 'f', label: tr ? 'Kadın' : 'Female' }, { value: 'm', label: tr ? 'Erkek' : 'Male' }]} />
        <NumField lang={lang} label={tr ? 'Yaş' : 'Age'} value={p.age} onChange={(age) => set({ age })} className="w-20" />
        <NumField lang={lang} label={tr ? 'Boy' : 'Height'} value={p.cm} onChange={(cm) => set({ cm })} suffix="cm" className="w-24" />
        <NumField lang={lang} label={tr ? 'Kilo' : 'Weight'} value={p.kg} onChange={(kg) => set({ kg })} suffix="kg" className="w-24" />
        <label className="flex flex-col gap-1">
          <span className="text-2xs text-faint">{tr ? 'Aktivite' : 'Activity'}</span>
          <Select value={String(p.act)} onChange={(v) => set({ act: +v })} options={ACTIVITY.map((a, i) => ({ value: String(i), label: tr ? a.tr : a.en }))} className="w-44" />
        </label>
        <Segmented id="goal" value={p.goal} onChange={(goal) => set({ goal })} options={[{ value: 'lose', label: tr ? 'Kilo ver' : 'Lose' }, { value: 'keep', label: tr ? 'Koru' : 'Maintain' }, { value: 'gain', label: tr ? 'Kilo al' : 'Gain' }]} />
      </Panel>
      {ok && (
        <>
          <Metrics
            items={[
              { label: 'BMI', value: f(b), hint: <span className={cx(cls.tone === 'ok' ? 'text-ok' : cls.tone === 'warn' ? 'text-warn' : 'text-err')}>{tr ? cls.tr : cls.en}</span> },
              { label: tr ? 'Hedef kalori' : 'Target calories', value: `${f(target, 0)} kcal`, accent: true },
              { label: tr ? 'Su ihtiyacı' : 'Water', value: `${f(waterLitres(p.kg))} L` },
              { label: tr ? 'Sağlıklı kilo aralığı' : 'Healthy weight', value: `${f(lo, 0)}–${f(hi, 0)} kg` },
            ]}
          />
          <div className="grid gap-3 lg:grid-cols-2">
            <Panel label={tr ? 'Enerji' : 'Energy'}>
              <KVList
                rows={[
                  [tr ? 'Bazal metabolizma (BMR)' : 'Basal metabolic rate', `${f(base, 0)} kcal`],
                  [tr ? 'Günlük harcama (TDEE)' : 'Daily expenditure (TDEE)', `${f(tdee, 0)} kcal`],
                  [tr ? 'Protein (%30)' : 'Protein (30%)', `${f(m.protein, 0)} g`],
                  [tr ? 'Karbonhidrat (%40)' : 'Carbs (40%)', `${f(m.carbs, 0)} g`],
                  [tr ? 'Yağ (%30)' : 'Fat (30%)', `${f(m.fat, 0)} g`],
                ]}
              />
            </Panel>
            <Panel label={tr ? 'Vücut yağ oranı (ABD Donanması yöntemi)' : 'Body fat (US Navy method)'} bodyClassName="flex flex-col gap-3 p-3">
              <div className="flex flex-wrap gap-2">
                <NumField lang={lang} label={tr ? 'Bel' : 'Waist'} value={p.waist} onChange={(waist) => set({ waist })} suffix="cm" className="w-24" />
                <NumField lang={lang} label={tr ? 'Boyun' : 'Neck'} value={p.neck} onChange={(neck) => set({ neck })} suffix="cm" className="w-24" />
                {p.sex === 'f' && <NumField lang={lang} label={tr ? 'Kalça' : 'Hip'} value={p.hip} onChange={(hip) => set({ hip })} suffix="cm" className="w-24" />}
              </div>
              <span className="font-mono text-2xl text-accent">{Number.isFinite(bf) && bf > 0 ? `%${f(bf)}` : '—'}</span>
            </Panel>
          </div>
        </>
      )}
      <p className="text-2xs text-faint">{tr ? 'Bilgilendirme amaçlıdır, tıbbi tavsiye değildir. Bilgileriniz yalnızca bu cihazda saklanır.' : 'For information only, not medical advice. Your data stays on this device.'}</p>
    </ToolBody>
  );
}
