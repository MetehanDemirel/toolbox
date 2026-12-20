export interface Rate {
  code: string;
  name: string;
  unit: number;
  buy: number;
  sell: number;
}

/** Parse TCMB today.xml (no DOM needed so it is testable). Values are TRY per `unit` of currency. */
export function parseTcmb(xml: string): { date: string; rates: Rate[] } {
  const date = xml.match(/Tarih="([^"]+)"/)?.[1] ?? xml.match(/Date="([^"]+)"/)?.[1] ?? '';
  const rates: Rate[] = [];
  for (const m of xml.matchAll(/<Currency[^>]*Kod="([A-Z]{3})"[^>]*>([\s\S]*?)<\/Currency>/g)) {
    const body = m[2];
    const tag = (t: string) => body.match(new RegExp(`<${t}>([^<]*)</${t}>`))?.[1]?.trim() ?? '';
    const num = (t: string) => parseFloat(tag(t).replace(',', '.'));
    const buy = num('ForexBuying') || num('BanknoteBuying') || num('CrossRateOther');
    const sell = num('ForexSelling') || num('BanknoteSelling') || buy;
    if (!buy) continue;
    rates.push({ code: m[1], name: tag('Isim') || tag('CurrencyName'), unit: parseInt(tag('Unit')) || 1, buy, sell });
  }
  return { date, rates };
}

/** Convert `amount` of `from` into `to`, using TRY as the pivot. */
export function convert(amount: number, from: string, to: string, rates: Rate[], side: 'buy' | 'sell' | 'mid' = 'mid'): number | null {
  const per = (code: string) => {
    if (code === 'TRY') return 1;
    const r = rates.find((x) => x.code === code);
    if (!r) return null;
    const v = side === 'buy' ? r.buy : side === 'sell' ? r.sell : (r.buy + r.sell) / 2;
    return v / r.unit;
  };
  const a = per(from);
  const b = per(to);
  return a === null || b === null ? null : (amount * a) / b;
}
