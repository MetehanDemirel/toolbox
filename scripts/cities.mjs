// Build public/data/world-cities.tsv from GeoNames (CC-BY 4.0): node scripts/cities.mjs <dir with cities15000.txt + countryInfo.txt>
// Row: name \t ascii \t country code \t lat \t lon \t population \t timezone; first line: CC=Country pairs.
import fs from 'node:fs';
const dir = process.argv[2];
const countries = fs
  .readFileSync(`${dir}/countryInfo.txt`, 'utf8')
  .split('\n')
  .filter((l) => l && !l.startsWith('#'))
  .map((l) => l.split('\t'))
  .map((c) => `${c[0]}=${c[4]}`);
const rows = fs
  .readFileSync(`${dir}/cities15000.txt`, 'utf8')
  .split('\n')
  .filter(Boolean)
  .map((l) => l.split('\t'))
  .map((c) => ({ name: c[1], ascii: c[2], cc: c[8], lat: (+c[4]).toFixed(4), lon: (+c[5]).toFixed(4), pop: +c[14], tz: c[17] }))
  .sort((a, b) => b.pop - a.pop);
fs.mkdirSync('public/data', { recursive: true });
const out = [countries.join('|'), ...rows.map((r) => [r.name, r.ascii === r.name ? '' : r.ascii, r.cc, r.lat, r.lon, r.pop, r.tz].join('\t'))].join('\n');
fs.writeFileSync('public/data/world-cities.tsv', out);
console.log(rows.length, 'cities', (out.length / 1024).toFixed(0), 'KB');
