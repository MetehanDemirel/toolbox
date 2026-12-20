import { useEffect, useMemo, useRef, useState } from 'react';
import { create, all, type MathJsInstance } from 'mathjs';
import { CornerDownLeft, Trash2 } from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import { kvGet, kvSet } from '@/lib/storage';
import { Button, CopyButton, cx, IconButton, Input, Panel, Segmented, ToolBody } from '@/design/ui';
import type { ToolProps } from '@/lib/types';

const math: MathJsInstance = create(all, { number: 'number', precision: 64 });

interface Line {
  expr: string;
  result: string;
  error?: boolean;
}

const KEYS = ['sin(', 'cos(', 'tan(', 'sqrt(', 'log(', 'ln(', '^', 'pi', 'e', '!', '(', ')', 'deg', 'abs(', 'round(', 'mod'];

function fmtResult(v: unknown): string {
  if (typeof v === 'function') return 'ƒ';
  return math.format(v as never, { precision: 14, lowerExp: -9, upperExp: 15 });
}

export default function SciCalc({ input }: ToolProps) {
  const { lang } = useI18n();
  const tr = lang === 'tr';
  const scope = useRef<Record<string, unknown>>({});
  const [expr, setExpr] = useState('');
  const [lines, setLines] = useState<Line[]>([]);
  const [angle, setAngle] = useState<'rad' | 'deg'>('deg');
  const [plotFn, setPlotFn] = useState('sin(x) * x');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    void kvGet<Line[]>('sci-calc.history', []).then((h) => setLines(h.slice(-200)));
  }, []);
  useEffect(() => {
    if (input?.text) setExpr(input.text.trim());
  }, [input]);

  // degree mode: wrap trig functions so sin(30) == 0.5
  const evaluate = (e: string) => {
    const ln = e.replace(/\bln\(/g, 'log(');
    const src = angle === 'deg' ? ln.replace(/\b(sin|cos|tan)\(/g, '$1(deg * ') : ln;
    return math.evaluate(src, { deg: math.unit(1, 'deg'), ...scope.current, ans: scope.current.ans });
  };

  const live = useMemo(() => {
    if (!expr.trim()) return '';
    try {
      return fmtResult(evaluate(expr));
    } catch {
      return '';
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [expr, angle]);

  const run = () => {
    if (!expr.trim()) return;
    let line: Line;
    try {
      const r = evaluate(expr);
      const m = /^\s*([a-zA-Z_]\w*)\s*=/.exec(expr);
      if (m) scope.current[m[1]] = r;
      scope.current.ans = r;
      line = { expr, result: fmtResult(r) };
    } catch (err) {
      line = { expr, result: (err as Error).message, error: true };
    }
    const next = [...lines, line].slice(-200);
    setLines(next);
    void kvSet('sci-calc.history', next);
    setExpr('');
  };

  const plot = useMemo(() => {
    try {
      const f = math.compile(plotFn);
      const pts: [number, number][] = [];
      for (let i = 0; i <= 400; i++) {
        const x = -10 + (20 * i) / 400;
        const y = Number(f.evaluate({ x }));
        if (Number.isFinite(y)) pts.push([x, y]);
      }
      if (!pts.length) return null;
      const ys = pts.map((p) => p[1]);
      let lo = Math.min(...ys);
      let hi = Math.max(...ys);
      if (hi - lo < 1e-9) (lo -= 1), (hi += 1);
      const X = (x: number) => ((x + 10) / 20) * 600;
      const Y = (y: number) => 200 - ((y - lo) / (hi - lo)) * 200;
      return { d: pts.map((p, i) => `${i ? 'L' : 'M'}${X(p[0]).toFixed(1)},${Y(p[1]).toFixed(1)}`).join(''), y0: lo <= 0 && hi >= 0 ? Y(0) : null, lo, hi };
    } catch {
      return null;
    }
  }, [plotFn]);

  return (
    <ToolBody>
      <div className="grid min-h-0 flex-1 gap-3 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <Panel
          label={tr ? 'Hesaplama' : 'Calculation'}
          actions={
            <>
              <Segmented id="angle" value={angle} onChange={setAngle} options={[{ value: 'deg', label: 'DEG' }, { value: 'rad', label: 'RAD' }]} />
              <IconButton label={tr ? 'Geçmişi temizle' : 'Clear history'} onClick={() => (setLines([]), void kvSet('sci-calc.history', []))}>
                <Trash2 size={13} />
              </IconButton>
            </>
          }
          className="min-h-0"
          bodyClassName="flex min-h-0 flex-col"
        >
          <div className="flex-1 overflow-auto p-3 font-mono text-sm">
            {lines.map((l, i) => (
              <button key={i} type="button" onClick={() => setExpr(l.expr)} className="group flex w-full flex-col items-end border-b border-line/50 py-1.5 text-right">
                <span className="text-xs text-muted">{l.expr}</span>
                <span className={cx('text-lg', l.error ? 'text-err text-xs' : 'text-fg')}>= {l.result}</span>
              </button>
            ))}
          </div>
          <div className="border-t border-line p-3">
            <div className="flex items-center gap-2">
              <input
                ref={inputRef}
                value={expr}
                onChange={(e) => setExpr(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && run()}
                autoFocus
                spellCheck={false}
                placeholder="2^10 / 3 · sqrt(2) · 5 km to mi · x = 3"
                className="h-11 flex-1 rounded-md border border-line bg-sunken px-3 font-mono text-lg outline-none focus:border-accent"
              />
              <Button variant="accent" onClick={run}>
                <CornerDownLeft size={14} />
              </Button>
            </div>
            <div className="mt-1 flex h-5 items-center justify-end gap-2 font-mono text-sm text-accent">
              {live && (
                <>
                  = {live} <CopyButton text={live} compact />
                </>
              )}
            </div>
            <div className="mt-2 flex flex-wrap gap-1">
              {KEYS.map((k) => (
                <button key={k} type="button" onClick={() => (setExpr((e) => e + k), inputRef.current?.focus())} className="h-7 min-w-9 rounded-md border border-line px-2 font-mono text-xs text-muted hover:border-line-strong hover:text-fg">
                  {k}
                </button>
              ))}
            </div>
          </div>
        </Panel>
        <Panel label={tr ? 'Fonksiyon grafiği · x ∈ [−10, 10]' : 'Function plot · x ∈ [−10, 10]'} bodyClassName="flex flex-col gap-2 p-3">
          <Input value={plotFn} onChange={(e) => setPlotFn(e.target.value)} className="font-mono" placeholder="f(x) = …" />
          <svg viewBox="0 0 600 200" className="h-auto w-full rounded-md bg-sunken">
            <line x1="300" y1="0" x2="300" y2="200" stroke="var(--line)" />
            {plot?.y0 != null && <line x1="0" y1={plot.y0} x2="600" y2={plot.y0} stroke="var(--line)" />}
            {plot && <path d={plot.d} fill="none" stroke="var(--accent)" strokeWidth="1.8" vectorEffect="non-scaling-stroke" />}
          </svg>
          {plot && (
            <div className="flex justify-between font-mono text-2xs text-faint">
              <span>y ∈ [{math.format(plot.lo, { precision: 4 })}, {math.format(plot.hi, { precision: 4 })}]</span>
              <span>{tr ? 'Örnek: x^2 - 4, 1/x, exp(-x^2)' : 'Try: x^2 - 4, 1/x, exp(-x^2)'}</span>
            </div>
          )}
          <p className="mt-auto text-2xs leading-relaxed text-faint">
            {tr
              ? 'Değişken tanımla (a = 5), önceki sonuç için ans, birimler (12 inch to cm), matrisler ([1,2;3,4] * [5;6]), türev: derivative("x^3", "x").'
              : 'Define variables (a = 5), use ans, units (12 inch to cm), matrices ([1,2;3,4] * [5;6]), derivative("x^3", "x").'}
          </p>
        </Panel>
      </div>
    </ToolBody>
  );
}
