// Collect licences of everything shipped: production npm packages, Rust crates and bundled data.
// Usage: node scripts/licenses.mjs  → src/data/licenses.json (committed; regenerate before a release)
import { execSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';

const lock = JSON.parse(readFileSync('package-lock.json', 'utf8'));
const npm = Object.entries(lock.packages)
  .filter(([path, p]) => path.startsWith('node_modules/') && !p.dev && !p.devOptional)
  .map(([path, p]) => {
    let license = p.license;
    if (!license) {
      try {
        license = JSON.parse(readFileSync(`${path}/package.json`, 'utf8')).license;
      } catch {}
    }
    return { name: path.replace(/^.*node_modules\//, ''), version: p.version, license: license ?? 'see package' };
  })
  .sort((a, b) => a.name.localeCompare(b.name));

const meta = JSON.parse(execSync('cargo metadata --format-version 1 --manifest-path src-tauri/Cargo.toml', { maxBuffer: 1 << 28 }).toString());
const cargo = meta.packages
  .filter((p) => p.name !== 'toolbox')
  .map((p) => ({ name: p.name, version: p.version, license: p.license ?? 'see crate' }))
  .sort((a, b) => a.name.localeCompare(b.name));

const bundled = [
  { name: 'ffmpeg.wasm core (FFmpeg + x264, LAME, libvpx, opus…)', license: 'GPL-2.0-or-later', url: 'https://github.com/ffmpegwasm/ffmpeg.wasm' },
  { name: 'Tesseract OCR core + tessdata_fast (tur, eng)', license: 'Apache-2.0', url: 'https://github.com/tesseract-ocr/tessdata_fast' },
  { name: 'pdf.js cmaps & standard fonts', license: 'Apache-2.0', url: 'https://github.com/mozilla/pdf.js' },
  { name: 'Noto Sans (subset, used in generated PDFs)', license: 'OFL-1.1', url: 'https://github.com/notofonts/latin-greek-cyrillic' },
  { name: 'Geist / Geist Mono fonts', license: 'OFL-1.1', url: 'https://github.com/vercel/geist-font' },
  { name: 'MediaPipe BlazeFace short-range model', license: 'Apache-2.0', url: 'https://ai.google.dev/edge/mediapipe' },
  { name: 'Lucide icons', license: 'ISC', url: 'https://lucide.dev' },
  { name: 'GeoNames cities15000 (world cities for search & prayer times)', license: 'CC-BY-4.0', url: 'https://www.geonames.org' },
  { name: 'Craft Studio apps: names and feature scope after storytold Crafting Apps (no code copied)', license: 'Apache-2.0 (reference)', url: 'https://github.com/storytold' },
];
/** Online services used when connected; their data can be saved offline. */
const services = [
  { name: 'Map data © OpenStreetMap contributors', license: 'ODbL-1.0', url: 'https://www.openstreetmap.org/copyright' },
  { name: 'OpenFreeMap vector tiles & styles (OpenMapTiles schema)', license: 'MIT / CC-BY-4.0', url: 'https://openfreemap.org' },
  { name: 'OSRM routing (routing.openstreetmap.de, project-osrm.org)', license: 'BSD-2-Clause (service: fair use)', url: 'https://project-osrm.org' },
  { name: 'Photon geocoder (photon.komoot.io)', license: 'Apache-2.0 (service: fair use)', url: 'https://photon.komoot.io' },
];
const downloadable = [
  { name: 'Whisper base/tiny (Xenova ONNX)', license: 'Apache-2.0 (OpenAI Whisper: MIT)' },
  { name: 'OPUS-MT tr-en, en-mul (Helsinki-NLP)', license: 'CC-BY-4.0' },
  { name: 'MODNet', license: 'Apache-2.0' },
  { name: 'Swin2SR', license: 'Apache-2.0' },
  { name: 'ONNX Runtime Web', license: 'MIT' },
  { name: 'MediaPipe Tasks Vision runtime', license: 'Apache-2.0' },
];

writeFileSync('src/data/licenses.json', JSON.stringify({ generated: new Date().toISOString().slice(0, 10), bundled: [...bundled, ...services], downloadable, npm, cargo }));
console.log(`npm ${npm.length}, cargo ${cargo.length}`);
