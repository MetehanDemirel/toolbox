export interface Unit {
  id: string;
  tr: string;
  en: string;
  /** factor to the base unit, or custom converters */
  f?: number;
  to?: (v: number) => number; // unit → base
  from?: (v: number) => number; // base → unit
}

export interface Quantity {
  id: string;
  tr: string;
  en: string;
  units: Unit[];
}

const u = (id: string, tr: string, en: string, f: number): Unit => ({ id, tr, en, f });

export const QUANTITIES: Quantity[] = [
  {
    id: 'length', tr: 'Uzunluk', en: 'Length',
    units: [u('mm', 'milimetre', 'millimetre', 0.001), u('cm', 'santimetre', 'centimetre', 0.01), u('m', 'metre', 'metre', 1), u('km', 'kilometre', 'kilometre', 1000), u('in', 'inç', 'inch', 0.0254), u('ft', 'fit', 'foot', 0.3048), u('yd', 'yarda', 'yard', 0.9144), u('mi', 'mil', 'mile', 1609.344), u('nmi', 'deniz mili', 'nautical mile', 1852)],
  },
  {
    id: 'mass', tr: 'Ağırlık', en: 'Mass',
    units: [u('mg', 'miligram', 'milligram', 1e-6), u('g', 'gram', 'gram', 0.001), u('kg', 'kilogram', 'kilogram', 1), u('t', 'ton', 'tonne', 1000), u('oz', 'ons', 'ounce', 0.028349523125), u('lb', 'libre (pound)', 'pound', 0.45359237), u('st', 'stone', 'stone', 6.35029318), u('ct', 'karat', 'carat', 0.0002)],
  },
  {
    id: 'volume', tr: 'Hacim', en: 'Volume',
    units: [u('ml', 'mililitre', 'millilitre', 0.001), u('cl', 'santilitre', 'centilitre', 0.01), u('l', 'litre', 'litre', 1), u('m3', 'metreküp', 'cubic metre', 1000), u('tsp', 'çay kaşığı', 'teaspoon', 0.00492892), u('tbsp', 'yemek kaşığı', 'tablespoon', 0.0147868), u('cup', 'su bardağı (200 ml)', 'cup (TR, 200 ml)', 0.2), u('uscup', 'ABD kupası', 'US cup', 0.236588), u('floz', 'sıvı ons (ABD)', 'fl oz (US)', 0.0295735), u('gal', 'galon (ABD)', 'gallon (US)', 3.785411784), u('ukgal', 'galon (İng.)', 'gallon (UK)', 4.54609)],
  },
  {
    id: 'temp', tr: 'Sıcaklık', en: 'Temperature',
    units: [
      { id: 'c', tr: 'Celsius', en: 'Celsius', to: (v) => v, from: (v) => v },
      { id: 'f', tr: 'Fahrenheit', en: 'Fahrenheit', to: (v) => ((v - 32) * 5) / 9, from: (v) => (v * 9) / 5 + 32 },
      { id: 'k', tr: 'Kelvin', en: 'Kelvin', to: (v) => v - 273.15, from: (v) => v + 273.15 },
    ],
  },
  {
    id: 'speed', tr: 'Hız', en: 'Speed',
    units: [u('ms', 'm/sn', 'm/s', 1), u('kmh', 'km/sa', 'km/h', 1 / 3.6), u('mph', 'mil/sa', 'mph', 0.44704), u('kn', 'knot', 'knot', 0.514444), u('fts', 'fit/sn', 'ft/s', 0.3048)],
  },
  {
    id: 'area', tr: 'Alan', en: 'Area',
    units: [u('cm2', 'cm²', 'cm²', 1e-4), u('m2', 'm²', 'm²', 1), u('donum', 'dönüm', 'dönüm', 1000), u('ha', 'hektar', 'hectare', 1e4), u('km2', 'km²', 'km²', 1e6), u('ft2', 'ft²', 'ft²', 0.09290304), u('ac', 'akre', 'acre', 4046.8564224)],
  },
  {
    id: 'data', tr: 'Veri', en: 'Data',
    units: [u('b', 'bit', 'bit', 0.125), u('B', 'bayt', 'byte', 1), u('KB', 'KB (1000)', 'KB (1000)', 1e3), u('KiB', 'KiB (1024)', 'KiB (1024)', 1024), u('MB', 'MB', 'MB', 1e6), u('MiB', 'MiB', 'MiB', 1024 ** 2), u('GB', 'GB', 'GB', 1e9), u('GiB', 'GiB', 'GiB', 1024 ** 3), u('TB', 'TB', 'TB', 1e12), u('TiB', 'TiB', 'TiB', 1024 ** 4)],
  },
  {
    id: 'time', tr: 'Zaman', en: 'Time',
    units: [u('ms', 'milisaniye', 'millisecond', 0.001), u('s', 'saniye', 'second', 1), u('min', 'dakika', 'minute', 60), u('h', 'saat', 'hour', 3600), u('d', 'gün', 'day', 86400), u('wk', 'hafta', 'week', 604800), u('mo', 'ay (ort.)', 'month (avg)', 2629746), u('y', 'yıl', 'year', 31556952)],
  },
  {
    id: 'pressure', tr: 'Basınç', en: 'Pressure',
    units: [u('pa', 'pascal', 'pascal', 1), u('kpa', 'kilopascal', 'kilopascal', 1000), u('bar', 'bar', 'bar', 1e5), u('atm', 'atmosfer', 'atmosphere', 101325), u('psi', 'psi', 'psi', 6894.757), u('mmhg', 'mmHg', 'mmHg', 133.322)],
  },
  {
    id: 'energy', tr: 'Enerji', en: 'Energy',
    units: [u('j', 'joule', 'joule', 1), u('kj', 'kilojoule', 'kilojoule', 1000), u('cal', 'kalori', 'calorie', 4.184), u('kcal', 'kilokalori', 'kilocalorie', 4184), u('wh', 'Wh', 'Wh', 3600), u('kwh', 'kWh', 'kWh', 3.6e6), u('btu', 'BTU', 'BTU', 1055.06)],
  },
  {
    id: 'power', tr: 'Güç', en: 'Power',
    units: [u('w', 'watt', 'watt', 1), u('kw', 'kilowatt', 'kilowatt', 1000), u('hp', 'beygir (metrik)', 'horsepower (metric)', 735.49875), u('bhp', 'beygir (mekanik)', 'horsepower (mech.)', 745.699872)],
  },
  {
    id: 'fuel', tr: 'Yakıt tüketimi', en: 'Fuel economy',
    units: [
      { id: 'l100', tr: 'L/100 km', en: 'L/100 km', to: (v) => v, from: (v) => v },
      { id: 'kml', tr: 'km/L', en: 'km/L', to: (v) => 100 / v, from: (v) => 100 / v },
      { id: 'mpg', tr: 'mpg (ABD)', en: 'mpg (US)', to: (v) => 235.214583 / v, from: (v) => 235.214583 / v },
      { id: 'mpguk', tr: 'mpg (İng.)', en: 'mpg (UK)', to: (v) => 282.480936 / v, from: (v) => 282.480936 / v },
    ],
  },
];

const toBase = (x: Unit, v: number) => (x.to ? x.to(v) : v * x.f!);
const fromBase = (x: Unit, v: number) => (x.from ? x.from(v) : v / x.f!);

export function convert(q: Quantity, from: string, to: string, v: number): number {
  const a = q.units.find((x) => x.id === from)!;
  const b = q.units.find((x) => x.id === to)!;
  return fromBase(b, toBase(a, v));
}

/** Human-friendly number: up to 6 significant digits, scientific for extremes. */
export function nice(n: number, lang: 'tr' | 'en'): string {
  if (!Number.isFinite(n)) return '—';
  if (n !== 0 && (Math.abs(n) >= 1e12 || Math.abs(n) < 1e-6)) return n.toExponential(4);
  return n.toLocaleString(lang === 'tr' ? 'tr-TR' : 'en-US', { maximumSignificantDigits: 8 });
}
