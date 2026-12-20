import { useEffect, useState } from 'react';
import { useI18n } from '@/lib/i18n';
import { Button, cx, Input, KVList, Metrics, Panel, Status, ToolBody } from '@/design/ui';
import type { ToolProps } from '@/lib/types';
import { dayOfYear, inZone, isoWeek, parseAny, relative, rfc2822 } from './core';

const ZONES = ['Europe/Istanbul', 'UTC', 'Europe/London', 'Europe/Berlin', 'America/New_York', 'America/Los_Angeles', 'Asia/Dubai', 'Asia/Tokyo'];

function useNow(ms = 1000) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), ms);
    return () => clearInterval(id);
  }, [ms]);
  return now;
}

export default function EpochConverter({ input }: ToolProps) {
  const { lang } = useI18n();
  const tr = lang === 'tr';
  const now = useNow();
  const [raw, setRaw] = useState(() => String(Math.floor(Date.now() / 1000)));

  useEffect(() => {
    if (input?.text) setRaw(input.text.trim());
  }, [input]);

  const parsed = parseAny(raw, now);
  const d = parsed?.date;
  const unitLabel: Record<string, string> = {
    s: tr ? 'saniye' : 'seconds',
    ms: tr ? 'milisaniye' : 'milliseconds',
    us: tr ? 'mikrosaniye' : 'microseconds',
    ns: tr ? 'nanosaniye' : 'nanoseconds',
    iso: 'ISO 8601',
    text: tr ? 'tarih metni' : 'date text',
  };
  const week = d && isoWeek(d);

  return (
    <ToolBody>
      <Metrics
        items={[
          { label: tr ? 'Şu an (saniye)' : 'Now (seconds)', value: Math.floor(now.getTime() / 1000), accent: true },
          { label: tr ? 'Şu an (ms)' : 'Now (ms)', value: now.getTime() },
          { label: 'UTC', value: now.toISOString().slice(11, 19) },
          { label: tr ? 'Yerel' : 'Local', value: now.toLocaleTimeString(tr ? 'tr-TR' : 'en-GB') },
        ]}
      />
      <div className="flex items-center gap-2">
        <Input
          value={raw}
          onChange={(e) => setRaw(e.target.value)}
          autoFocus
          className={cx('h-11 flex-1 px-3 font-mono text-lg', raw && !parsed && 'border-err')}
          placeholder="1798761600 · 2027-01-01T00:00:00Z · 05.01.2027 14:30"
        />
        <Button onClick={() => setRaw(String(Math.floor(Date.now() / 1000)))}>{tr ? 'Şimdi' : 'Now'}</Button>
      </div>
      {d ? (
        <div className="grid gap-3 lg:grid-cols-2">
          <Panel label={tr ? 'Biçimler' : 'Formats'}>
            <KVList
              rows={[
                [tr ? 'Unix (saniye)' : 'Unix (seconds)', Math.floor(d.getTime() / 1000), String(Math.floor(d.getTime() / 1000))],
                [tr ? 'Unix (ms)' : 'Unix (ms)', d.getTime(), String(d.getTime())],
                ['ISO 8601 (UTC)', d.toISOString(), d.toISOString()],
                ['RFC 2822', rfc2822(d), rfc2822(d)],
                [tr ? 'Yerel' : 'Local', inZone(d, Intl.DateTimeFormat().resolvedOptions().timeZone, lang), inZone(d, Intl.DateTimeFormat().resolvedOptions().timeZone, lang)],
                [tr ? 'Göreli' : 'Relative', relative(d, now, lang)],
                [tr ? 'Hafta (ISO)' : 'ISO week', `${week!.year}-W${String(week!.week).padStart(2, '0')}`],
                [tr ? 'Yılın günü' : 'Day of year', dayOfYear(d)],
              ]}
            />
          </Panel>
          <Panel label={tr ? 'Saat dilimleri' : 'Time zones'}>
            <KVList rows={ZONES.map((z) => [z, inZone(d, z, lang), inZone(d, z, lang)] as [string, string, string])} />
          </Panel>
        </div>
      ) : (
        raw && <p className="text-xs text-err">{tr ? 'Tarih veya zaman damgası tanınmadı.' : 'Not a recognisable date or timestamp.'}</p>
      )}
      <Status items={[parsed && `${tr ? 'Algılanan' : 'Detected'}: ${unitLabel[parsed.unit]}`]} />
    </ToolBody>
  );
}
