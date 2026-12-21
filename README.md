<p align="center"><img src="docs/screenshots/workspace.png" alt="toolbox: two tools side by side in one tab" width="900"></p>

<h1 align="center">toolbox</h1>

<p align="center"><b>A small portable office and 120+ offline tools in one app.</b><br>
<a href="../../releases/latest">Download</a> · Windows · macOS · Linux · Türkçe / English</p>

**toolbox 1.4** brings **Craft Studio**: seven light but capable apps for documents, spreadsheets, PDFs, photos, video, slides and 2D drawings. Next to them are more than 120 quick tools for text, data, development, images, design, audio and video, security, finance and everyday life. They all run on your computer, and nothing you open, paste or convert is uploaded anywhere.

> **TR:** **toolbox 1.4** ile gelen **Craft Stüdyo**: belge, hesap tablosu, PDF, fotoğraf, video, sunum ve 2B çizim için yedi hafif ama yetenekli uygulama. Yanında metin, veri, geliştirme, görsel, tasarım, ses-video, güvenlik, finans ve günlük işler için 120'yi aşkın hızlı araç var. Hepsi bilgisayarınızda çalışır; açtığınız hiçbir dosya bir yere yüklenmez.

## Download

Get the latest build from [Releases](../../releases):

| Platform | File | Notes |
| --- | --- | --- |
| Windows 10/11 | `toolbox-v1.4.0-windows-x64.exe` | Portable, no installer. Just run it. |
| macOS | `.dmg` | Unsigned: right-click → Open the first time. |
| Linux | `.AppImage` / `.deb` | `chmod +x` the AppImage. |

Settings live in `%APPDATA%\toolbox`. For a USB stick, put an empty folder named `toolbox-data` (or a file named `portable`) next to the exe and everything is stored there instead.

## Craft Studio

| | |
| --- | --- |
| ![WordCraft](docs/screenshots/wordcraft.png) **WordCraft**: a word processor on a real page, with styles, tables, images, find & replace. Opens and saves **.docx**, and exports PDF, HTML and Markdown. | ![GridCraft](docs/screenshots/gridcraft.png) **GridCraft**: a spreadsheet with 60+ formulas, number formats, sorting, charts and several sheets. Opens and saves **.xlsx** and CSV. |
| ![DeckCraft](docs/screenshots/deckcraft.png) **DeckCraft**: slides with themes, layouts, smart guides, speaker notes and a full-screen present mode. Saves **.pptx** and PDF. | ![CadCraft](docs/screenshots/cadcraft.png) **CadCraft**: 2D drafting in millimetres with snapping, ortho, typed coordinates, dimensions and layers. Opens and saves **DXF**, and exports SVG to scale. |

- **PhotoCraft**: a layered photo editor with brush, eraser, selection, text, shapes, blend modes, adjustments and filters, plus on-device AI background removal.
- **FilmCraft**: a multi-track video editor. Trim, split and snap clips; add titles, subtitles, fades and picture-in-picture; export MP4.
- **PdfCraft**: add text, highlights, drawings and images to PDFs. Its tabs also merge, split, sign, number pages, watermark, fill forms and redact.

Documents save automatically and show up under "Recent" in each app.

## The workspace

- **Tabs and split view.** Each tool opens in its own tab, with back/forward history like a browser. Split any tab to run two tools side by side, and use *Send to → open beside* to pipe one tool's output into the other.
- **Shortcuts:** `Ctrl+T` new tab · `Ctrl+W` close tab · `Ctrl+Tab` next tab · `Ctrl+\` split · `Alt+←/→` back/forward · `Ctrl+K` search · middle-click a tool to open it in a new tab.
- **Borderless window** with its own title bar, a right-click menu, an optional macOS-style cursor, and six themes (dark, midnight, dim, light, paper, high contrast) in seven accent colours, with optional gradient backdrops.
- **Progress you can see.** Every long job shows a percentage, the time left and a cancel button. Exports go to `Downloads\toolbox` with *Open*, *Show in folder* and *Send to phone* buttons.

| | |
| --- | --- |
| ![Maps](docs/screenshots/maps.png) **Maps & Routes**: a world map with real roads, worldwide search, and car, bike or walking directions. Download regions (Turkey, Europe, the Americas, parts of Asia…) to use them offline, including approximate offline routing. | ![Themes](docs/screenshots/themes.png) **Themes**: dark, midnight, dim, light, paper and high contrast, in seven accents, with flat, gradient or aurora backdrops. |

## Hub: your own LAN messenger (new in 1.5)

Hub is a small private Discord/WhatsApp for your home or office network. It needs no internet and no accounts.

- **Hosting and joining:** one PC hosts it. Other PCs running toolbox join with an invite link; phones join by scanning a QR code.
- **Chat:** text channels with replies, edits, reactions, images, videos and file attachments. History is kept on the host PC.
- **Voice channels:** noise suppression, push-to-talk, and indicators showing who's speaking.
- **Screen sharing:** up to 1080p60, at 8–20 Mbps.
- **Remote control (TeamViewer-like):** ask to control someone's shared screen. Their PC asks them to allow it first and shows a banner the whole time. They can stop it any time, and you release it with Ctrl+Alt+X.
- **Shared folders (FTP-like):** share folders as read-only or editable. Members can browse, preview, stream, download and upload.
- **Own window:** Hub can open in a separate window, like its own app.

## Phone Link

Turn on network sharing and scan the QR code with your phone, which must be on the same Wi‑Fi. You can then send photos and files in both directions, share a clipboard thread for links and codes, and see which phones are connected. The phone stays paired after the app restarts, and *Sign out all devices* revokes access. If Windows Firewall blocks the phone, a one-click fix adds the rule.

## AI

- **On-device models** (one-time download): speech-to-text (Whisper), TR↔EN translation, OCR, background removal, 2× upscaling and face blur.
- **Bring your own model** (optional): connect a Claude API key, any OpenAI-compatible service, or a local Ollama / LM Studio server. *AI Assistant* can then chat, summarize, rewrite, translate and explain, and WordCraft gets *AI* menu actions. The key stays on your PC and the page never sees it.

## All tools

| Category | Tools |
| --- | --- |
| Craft Studio | WordCraft, GridCraft, PdfCraft, PhotoCraft, FilmCraft, DeckCraft, CadCraft |
| Text | Text inspector, case & slug, line toolkit, diff, Markdown studio, Turkish fixer, PII masker, fancy text, Unicode inspector, number → words, Morse/NATO, text-to-speech, offline TR↔EN translator, **AI Assistant** |
| Data | JSON studio, CSV/JSON/YAML/XML converter, encoders, SQL playground on files, JSON → types, fake data |
| Developer | JWT, regex lab, SQL formatter, cron, timestamps, IDs, chmod, git & .gitignore, log viewer, cheat sheets, code screenshots, code editor (Monaco), HTTP client, local static server, env/PATH |
| Image | Image studio, batch optimiser (WebP/AVIF/HEIC), EXIF, redact & watermark, passport photo, screenshot beautifier, before/after, collage, meme maker, vectoriser, OCR, AI image tools |
| Design | Colour toolkit (OKLCH, contrast, palettes), CSS lab, SVG optimiser, patterns, icons, favicon pack, fonts, device mockups, OG cards, QR studio, barcodes, placeholders |
| PDF | PdfCraft (above), images ↔ PDF, text & metadata, protect/unlock (AES-256), compress, invoice/quote maker, CV maker |
| Audio & video | Audio editor & ringtones, video trimmer, video → GIF, size-targeted compressor, join & speed, subtitle studio, recorder, speech-to-text, vocal remover |
| Security & network | Passwords, hashes, TOTP, authenticator, vault, certificates, subnets, steganography, ping/DNS/traceroute/ports/LAN scan, Wi‑Fi passwords, shredder |
| Math, finance, daily | Converters, dates, statistics, calculators, salary/severance/loan/interest/inflation/KDV, currency (TCMB), **prayer times for any city**, timers, notes, raffles, checklists, typing test, **Maps & Routes** |
| System | Device check, system info, disk usage, processes & ports, bulk renamer, duplicates, screenshot & annotate, clipboard history (opt-in), **Phone Link**, keep-awake, AI model manager |

**Hotkeys** (while the app runs, configurable in Settings): `Alt+Space` command palette · `Ctrl+Shift+S` screenshot · `Alt+Shift+V` clipboard history.

## Privacy & network

- The app serves its own UI on `127.0.0.1`, behind a session key that other websites can't use.
- **Permissions** (microphone, camera, clipboard, notifications…) are managed in *Settings → Permissions*. Saying no once never locks a feature; you can change any of them later.
- **LAN sharing** is off by default. Tools that touch your PC (files, processes, Wi‑Fi keys…) always refuse requests from other devices.
- The app only goes online when you use something that needs it:
  - viewing or downloading maps (OpenFreeMap, OpenStreetMap data)
  - directions (OSRM) and place search (Photon)
  - downloading an optional AI model
  - a connected AI provider
  - TCMB exchange rates
  - the HTTP client and network tools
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

## Credits

Craft Studio's app names and feature scope follow the open-source [storytold Crafting Apps](https://github.com/storytold) (Apache-2.0). toolbox's versions are written from scratch for this app. Map data © OpenStreetMap contributors; tiles by OpenFreeMap; world cities from GeoNames (CC-BY 4.0).

## License

GPL-3.0-or-later (see [LICENSE](LICENSE)). The bundled ffmpeg.wasm core is GPL-2.0-or-later. All other third-party licences are listed in the app under **Settings → Licences & attribution** and in `src/data/licenses.json`.
