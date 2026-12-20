import { useEffect, useState } from 'react';
import { Plus, X } from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import { kvGet, kvSet } from '@/lib/storage';
import { Button, IconButton, Input, Metrics, NumField, Panel, Select, ToolBody } from '@/design/ui';
import type { ToolProps } from '@/lib/types';
import { gpa, LETTERS, LGS, net, TYT, weighted, type Course, type Section } from './core';

export default function StudentCalc({ section = 'gpa' }: ToolProps) {
  if (section === 'yks') return <Exam key="yks" sections={TYT} penalty={4} base={100} max={500} title="TYT" />;
  if (section === 'lgs') return <Exam key="lgs" sections={LGS} penalty={3} base={194.7} max={500} title="LGS" />;
  return <Gpa />;
}

function Gpa() {
  const { lang } = useI18n();
  const tr = lang === 'tr';
  const [rows, setRows] = useState<Course[]>([
    { name: tr ? 'Matematik' : 'Calculus', credit: 6, letter: 'BA' },
    { name: tr ? 'Fizik' : 'Physics', credit: 5, letter: 'BB' },
    { name: tr ? 'Programlama' : 'Programming', credit: 4, letter: 'AA' },
  ]);
  const [prev, setPrev] = useState({ gpa: 0, credits: 0 });
  useEffect(() => {
    void kvGet<Course[] | null>('student.gpa', null).then((r) => r && setRows(r));
  }, []);
  const update = (r: Course[]) => {
    setRows(r);
    void kvSet('student.gpa', r);
  };
  const r = gpa(rows);
  const totalCredits = r.credits + (prev.credits || 0);
  const cumulative = totalCredits ? (r.gpa * r.credits + (prev.gpa || 0) * (prev.credits || 0)) / totalCredits : 0;

  return (
    <ToolBody>
      <Metrics
        items={[
          { label: tr ? 'Dönem ortalaması' : 'Term GPA', value: r.gpa.toFixed(2), accent: true },
          { label: tr ? 'Genel ortalama (AGNO)' : 'Cumulative GPA', value: cumulative.toFixed(2) },
          { label: tr ? 'Kredi / AKTS' : 'Credits', value: r.credits },
          { label: tr ? '100’lük karşılık (doğrusal)' : 'Out of 100 (linear)', value: ((r.gpa / 4) * 100).toFixed(1) },
        ]}
      />
      <Panel label={tr ? 'Dersler' : 'Courses'} bodyClassName="flex flex-col gap-2 p-3">
        {rows.map((c, i) => (
          <div key={i} className="grid grid-cols-[1fr_90px_90px_auto] gap-2">
            <Input value={c.name} onChange={(e) => update(rows.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)))} />
            <NumField lang={lang} value={c.credit} onChange={(v) => update(rows.map((x, j) => (j === i ? { ...x, credit: v } : x)))} suffix={tr ? 'kr' : 'cr'} />
            <Select value={c.letter} onChange={(v) => update(rows.map((x, j) => (j === i ? { ...x, letter: v } : x)))} options={LETTERS.map(([l, v]) => ({ value: l, label: `${l} · ${v.toFixed(1)}` }))} />
            <IconButton label="remove" onClick={() => update(rows.filter((_, j) => j !== i))}>
              <X size={13} />
            </IconButton>
          </div>
        ))}
        <div>
          <Button variant="ghost" onClick={() => update([...rows, { name: '', credit: 3, letter: 'BB' }])}>
            <Plus size={13} /> {tr ? 'Ders ekle' : 'Add course'}
          </Button>
        </div>
      </Panel>
      <Panel label={tr ? 'Önceki dönemler (isteğe bağlı)' : 'Previous terms (optional)'} bodyClassName="flex gap-3 p-3">
        <NumField lang={lang} label={tr ? 'Önceki AGNO' : 'Previous GPA'} value={prev.gpa} onChange={(v) => setPrev({ ...prev, gpa: v })} />
        <NumField lang={lang} label={tr ? 'Önceki toplam kredi' : 'Previous credits'} value={prev.credits} onChange={(v) => setPrev({ ...prev, credits: v })} />
      </Panel>
      <p className="text-2xs text-faint">{tr ? '100’lük karşılık doğrusal hesaplanır; YÖK dönüşüm tablosu farklı olabilir.' : 'The 100-scale value is linear; the official YÖK table may differ.'}</p>
    </ToolBody>
  );
}

function Exam({ sections: initial, penalty, base: baseInit, max, title }: { sections: Section[]; penalty: number; base: number; max: number; title: string }) {
  const { lang } = useI18n();
  const tr = lang === 'tr';
  const [sections, setSections] = useState(initial);
  const [base, setBase] = useState(baseInit);
  const [ans, setAns] = useState<Record<string, { c: number; w: number }>>({});
  const nets = Object.fromEntries(sections.map((s) => [s.id, net(ans[s.id]?.c ?? 0, ans[s.id]?.w ?? 0, penalty)]));
  const total = Object.values(nets).reduce((a, b) => a + b, 0);
  const score = Math.min(max, weighted(sections, nets, base));

  return (
    <ToolBody>
      <Metrics
        items={[
          { label: tr ? 'Toplam net' : 'Total net', value: total.toFixed(2), accent: true },
          { label: tr ? 'Tahmini puan' : 'Estimated score', value: score.toFixed(2) },
          { label: tr ? 'Yanlış cezası' : 'Wrong penalty', value: `${penalty} ${tr ? 'yanlış = 1 doğru' : 'wrong = 1 correct'}` },
        ]}
      />
      <Panel label={title} bodyClassName="p-3">
        <div className="grid grid-cols-[1fr_80px_80px_70px_80px] items-center gap-2 text-xs">
          <span className="text-faint">{tr ? 'Bölüm' : 'Section'}</span>
          <span className="text-faint">{tr ? 'Doğru' : 'Correct'}</span>
          <span className="text-faint">{tr ? 'Yanlış' : 'Wrong'}</span>
          <span className="text-right text-faint">Net</span>
          <span className="text-faint">{tr ? 'Katsayı' : 'Coef.'}</span>
          {sections.map((s) => {
            const a = ans[s.id] ?? { c: 0, w: 0 };
            const over = a.c + a.w > s.questions;
            return [
              <span key={s.id + 'n'}>
                {s.tr} <span className="text-faint">({s.questions})</span>
              </span>,
              <NumField key={s.id + 'c'} lang={lang} value={a.c} onChange={(v) => setAns({ ...ans, [s.id]: { ...a, c: v || 0 } })} className={over ? 'border-err' : ''} />,
              <NumField key={s.id + 'w'} lang={lang} value={a.w} onChange={(v) => setAns({ ...ans, [s.id]: { ...a, w: v || 0 } })} className={over ? 'border-err' : ''} />,
              <span key={s.id + 'net'} className="text-right font-mono text-accent">{nets[s.id].toFixed(2)}</span>,
              <NumField key={s.id + 'k'} lang={lang} value={s.coef} onChange={(v) => setSections(sections.map((x) => (x.id === s.id ? { ...x, coef: v || 0 } : x)))} />,
            ];
          })}
        </div>
      </Panel>
      <NumField lang={lang} label={tr ? 'Taban puan' : 'Base score'} value={base} onChange={setBase} className="w-32" />
      <p className="text-2xs text-warn">
        {tr
          ? 'Netler kesin kurala göre hesaplanır. Puan tahminidir: katsayılar ve taban puan her yıl değişir; ÖSYM/MEB kılavuzundaki değerlerle güncelleyin.'
          : 'Nets follow the exact rule. The score is an estimate: coefficients and base change yearly; update them from the official guide.'}
      </p>
    </ToolBody>
  );
}
