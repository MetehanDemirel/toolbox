import { cx } from './ui';

/** Small ring showing the remaining fraction of a period (TOTP windows, timers). */
export function Countdown({ left, total, size = 22 }: { left: number; total: number; size?: number }) {
  const r = size / 2 - 2;
  const c = 2 * Math.PI * r;
  const urgent = left <= 5;
  return (
    <span className="relative inline-grid place-items-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--line)" strokeWidth={2} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={urgent ? 'var(--err)' : 'var(--accent)'}
          strokeWidth={2}
          strokeDasharray={c}
          strokeDashoffset={c * (1 - left / total)}
          strokeLinecap="round"
          className="transition-[stroke-dashoffset] duration-1000 ease-linear"
        />
      </svg>
      <span className={cx('absolute font-mono text-[9px]', urgent ? 'text-err' : 'text-muted')}>{left}</span>
    </span>
  );
}
