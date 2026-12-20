<p align="center"><img src="docs/screenshots/hero.png" alt="toolbox" width="900"></p>

<h1 align="center">toolbox</h1>

<p align="center"><b>125 offline micro-tools in one small portable app.</b><br>
<a href="../../releases/latest">Download</a> · Windows · macOS · Linux · Türkçe / English</p>

<p align="center"><img src="docs/screenshots/demo.gif" alt="Search a tool, make a QR code, build a palette, merge PDFs" width="820"></p>

**125 offline micro-tools in one small portable app.** Text, data, developer, image, design, PDF, audio & video, security, network, finance, daily life and on-device AI — Turkish and English.

Everything runs on your computer. Nothing you open, paste or convert is uploaded anywhere.

> **TR:** Tek bir taşınabilir uygulamada 125 çevrimdışı araç: metin, veri, geliştirici, görsel, tasarım, PDF, ses-video, güvenlik, ağ, finans, günlük işler ve cihazda çalışan yapay zekâ. Dosyalarınız bilgisayarınızdan hiç çıkmaz.

## Download

Get the latest build from [Releases](../../releases):

| Platform | File | Notes |
| --- | --- | --- |
| Windows 10/11 | `toolbox-vX-windows-x64.exe` | Portable, no installer. Just run it. |
| macOS | `.dmg` | Unsigned: right-click → Open the first time. |
| Linux | `.AppImage` / `.deb` | `chmod +x` the AppImage. |

Settings live in `%APPDATA%\toolbox`. For a USB stick, put an empty folder named `toolbox-data` (or a file named `portable`) next to the exe and everything is stored there instead.

## A look inside

| | |
| --- | --- |
| ![Command palette](docs/screenshots/palette.png) **Ctrl+K** finds any tool, in Turkish or English | ![PDF organiser](docs/screenshots/pdf-organizer.png) Merge, split and reorder PDFs with thumbnails |
| ![Colour toolkit](docs/screenshots/color-palette.png) Tailwind-ready OKLCH palettes and harmonies | ![Code screenshot](docs/screenshots/code-screenshot.png) Shareable code images with Shiki themes |
| ![Invoice maker](docs/screenshots/invoice-maker.png) Turkish invoices and quotes with KDV and "yalnız … TL" | ![QR studio](docs/screenshots/qr-studio.png) QR codes for links, Wi‑Fi and contacts, with a logo |
| ![Screenshot beautifier](docs/screenshots/screenshot-beautifier.png) Screenshots ready to post | ![Light theme](docs/screenshots/json-light.png) Dark, light and high-contrast themes |

## What's inside

| Category | Tools |
| --- | --- |
| Text | Text inspector, case & slug, line toolkit, diff, Markdown studio, Turkish fixer, PII masker, fancy text, Unicode inspector, number → words, Morse/NATO, text-to-speech (+ WAV/MP3), offline TR↔EN translator |
| Data | JSON studio, CSV/JSON/YAML/XML converter, encoders, SQL playground on files, Excel viewer, JSON → types, fake data |
| Developer | JWT, regex lab, SQL formatter, cron, timestamps, IDs, chmod, git & .gitignore, log viewer, cheat sheets, code screenshots, **code editor (Monaco)**, HTTP client, local static server, env/PATH |
| Image | Image studio (crop/rotate/resize/convert, social sizes), batch optimiser (WebP/AVIF/HEIC), EXIF viewer & stripper, redact & watermark, passport photo, screenshot beautifier, before/after, collage & Instagram split, meme maker, vectoriser, OCR (TR+EN), AI: background removal, 2× upscale, face blur, object eraser |
| Design | Colour toolkit (OKLCH, contrast, palettes, colour blindness), CSS lab, SVG optimiser, pattern generator, icon library, favicon pack, font previewer, device mockups, OG cards, QR studio, barcodes, placeholder images |
| PDF | Merge/split/reorder, stamp & page numbers, images ↔ PDF, text & metadata, protect/unlock (AES-256), compress, sign, form fill & true redaction, invoice/quote maker (KDV, stopaj), CV maker |
| Audio & video | Audio editor & ringtones, video trimmer & frames, video → GIF, size-targeted compressor, join & speed, subtitle studio, screen/camera/mic recorder, speech-to-text (Whisper), karaoke vocal remover |
| Security & network | Passwords, hashes, TOTP, authenticator, vault, certificates, subnet calculator, steganography, ping/DNS/traceroute/port check/LAN scan, saved Wi‑Fi passwords, secure shredder |
| Math, finance, daily | Unit/base converters, date tools, statistics, scientific calculator, student & health calculators, salary/severance/loan/interest/inflation/KDV, currency (TCMB), prayer times, timers, notes, raffles, checklists, typing test, offline map & trip planner |
| System | Device check, system info & battery health, disk-usage map, process & port manager, bulk renamer, duplicate finder, screenshot & annotate, clipboard history (opt-in), phone ↔ PC file drop, keep-awake & shutdown timer, AI model manager |

**Hotkeys** (while the app runs, configurable in Settings): `Alt+Space` command palette · `Ctrl+Shift+S` screenshot · `Alt+Shift+V` clipboard history.

## Privacy & network

- The UI is served by the app itself on `127.0.0.1` with a per-launch key; other sites cannot talk to it.
- **LAN sharing** is off by default. When you turn it on, phones on the same Wi‑Fi can use the tools through a QR code. Tools that touch your PC (files, processes, Wi‑Fi keys…) always refuse requests from other devices.
- The app only goes online when you ask it to: downloading an optional AI model (from Hugging Face, stored locally), updating TCMB exchange rates, or using the HTTP client / network tools.
- Closing the window quits completely. Keeping it in the tray is an opt-in setting.

## Build from source

Requirements: Node 22+, Rust stable, and on Linux the Tauri system packages (see `.github/workflows/ci.yml`).

```sh
npm ci
npm run app              # desktop app in dev mode
npm run dev              # UI only, in a browser
npm test                 # unit tests
npm run build:portable   # → src-tauri/target/release/toolbox(.exe)
```

Architecture notes and conventions for contributors are in [HANDOFF.md](HANDOFF.md).

## License

GPL-3.0-or-later (see [LICENSE](LICENSE)). The bundled ffmpeg.wasm core is GPL-2.0-or-later; all other third-party licences are listed in the app under **Settings → Licences & attribution** and in `src/data/licenses.json`.
