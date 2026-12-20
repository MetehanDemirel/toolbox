# toolbox: Handoff Notes

The current state of the project, for whoever continues it.
Last updated: 2026-12-20. Wave 1.5 (preferences & discovery) committed after Wave 1.

## What this is

**toolbox** is an offline, all-in-one micro-tools desktop app, built as a portable Tauri v2 exe (Windows first; macOS and Linux via CI).
- It opens a native window and also serves the same UI at `http://127.0.0.1:47800`.
- LAN sharing is opt-in and uses a QR code.
- The UI is Turkish and English, with Turkish as the default. The intended users are everyday Turkish users, developers and creators.

The full plan, including the tool catalog and the 6 build waves, is at `C:\Users\Mete\.claude\plans\floating-tinkering-flask.md` ("Plan v2").

## Decisions the user made (don't change without asking)
- **Distribution:** a portable exe only, with no installer. Data lives in `%APPDATA%\toolbox` (Rust kv: `src-tauri/src/storage.rs`).
- **Stack:** Tauri v2 (stable, not the v3 alpha), React 19, Vite 8, Tailwind v4, wouter, cmdk, motion (LazyMotion), lucide icons. No Next.js.
- **Categories:** 12 content-type categories. Related functions become **hybrid tools** whose tabs are `sections` in the manifest; each tab is searchable and deep-linkable at `/t/<id>/<section>`.
- **Offline:** fully offline. Assets up to ~10–15 MB ship inside the exe; FFmpeg.wasm is bundled as an agreed exception. Large AI models are one-click downloads from a GitHub `models-v1` release into `%APPDATA%\toolbox\models`. **No LLM.**
- **Native (Rust) tools** are allowed only for this PC: the server must reject `/api/native/*` from non-loopback peers. The one exception is LAN File Drop.
- **Hotkeys and tray:** Alt+Space opens the palette, Ctrl+Shift+S takes a screenshot, Alt+Shift+V opens clipboard history (opt-in, off by default), and closing the window **quits completely** (user request 2026-12-20). Staying in the tray is an opt-in setting (`close-to-tray` kv key).
- **Ranking:** Home/sidebar order uses usage counts snapshotted at launch (`usageAtLaunch`), so lists never reshuffle while clicking (user request).
- **Turkey-specific yearly figures** (rates, brackets, caps) are bundled, labelled with their year, and editable. They live in `src/data/tr/rates.ts`; values marked VERIFY need checking.
- **Git:** commit once per finished wave, and don't push or release until the user asks.
- **Look:** "precision instrument": dark-first, lime accent, dense, keyboard-driven, sentence-case labels (the frontend-design skill is installed at `~/.claude/skills/frontend-design`). No emoji icons, no decorative stagger animations.
- **Working style:** the user wants **lean mode** — work in batches, typecheck and test once per batch, take screenshots only of signature tools, test only the tricky logic, keep messages short, and use no subagents.

## Architecture in brief
- `src-tauri/src/server.rs`: an axum server with the frontend embedded via rust-embed. It enforces a per-launch token (exchanged for an HttpOnly cookie), a Host-header check, COOP/COEP and a CSP with `connect-src 'self'`. LAN mode adds a second listener on the LAN IP. Endpoints: `/api/info`, `/api/lan`, `/api/open-browser`, `/api/kv/{key}`.
- `src-tauri/src/lib.rs`: the window loads the localhost URL, plus single-instance handling and a tray.
- **Tool contract:** each tool lives in `src/tools/<id>/` with
  - `manifest.ts`: `defineTool({id, category, icon, name, desc, keywords, inputs, outputs, sections?, detect?, requires?, load})`
  - `core.ts` + `core.test.ts`: the pure logic and its tests
  - `Tool.tsx`: the UI; tools with sections receive the `section` prop

  The registry auto-collects manifests via `import.meta.glob`.
- **Keep manifests light:** a manifest must never import a heavy library, or it ends up in the startup bundle. Put detectors in a separate `detect.ts` if needed, as `cron-explainer` does.
- **Shared code:**
  - `src/design/ui.tsx`: UI primitives (Panel, Split, CodeArea, Segmented, Toggle, NumField, Metrics, KVList, CopyButton, SendTo, DropZone, Status, useTimed…)
  - `src/lib/`: format (TR number parsing), validators (TCKN/IBAN/VKN/Luhn), crypto (Argon2id + AES-GCM envelope), otp, storage (kv with a localStorage fallback), pipes (smart paste and Send-to), fuzzy (Turkish-folded search)
  - `src/data/tr/`: holidays (Hijri-computed), rates, cities (81 provinces), and the `useRates` hook
  - `src/tools/finance-core.ts`: shared finance formulas
- **Capabilities:** `requires: ['native' | 'secureContext' | …]`. Plain-http LAN pages are not secure contexts, so `crypto.subtle` and `randomUUID` are unavailable there.
- **Bundle budget:** the shell must stay ≤160 KB gzipped; it is currently about 146 KB.

## Gotchas found so far
- **Tailwind v4 scans comments and strings.** Text like a bracketed `hh:mm:ss` pattern became an invalid CSS class and broke the build. Avoid `[word:...]` patterns in source text.
- **Python heredocs mangle escapes.** Using them to edit TS files turned `\n` into real newlines. Use the Edit/Write tools for code with escapes.
- **Git Bash path conversion** turns `/routes` into Windows paths. Prefix node script calls with `MSYS_NO_PATHCONV=1`.
- **Portable builds** must be built with `npx tauri build --no-bundle` (`npm run build:portable`) so the `custom-protocol` feature is set. A plain `cargo build` produces a dev-mode exe.
- **Stale dev server:** an old Vite process on :5173 can cache errors. Kill it first (PowerShell: stop the owner of port 5173).
- **`@peculiar/x509` needs `import 'reflect-metadata'`** (already added in cert-inspector).

## Commands
```sh
npm run dev              # browser only (API calls 502 → localStorage fallback; expected)
npm run app              # tauri dev
npm test                 # vitest (173 tests)
npx tsc -b
npm run build:portable   # → src-tauri/target/release/toolbox.exe (~8 MB)
cargo test --manifest-path src-tauri/Cargo.toml
MSYS_NO_PATHCONV=1 node scripts/smoke.mjs        # open every route/section, report errors (dev server must run)
MSYS_NO_PATHCONV=1 node scripts/shots.mjs <outDir> /t/<id> ...   # screenshots
```
Playwright MCP is registered at user scope; it becomes available in a new session.

## Progress
**Wave 1 is done: 61 tools.**
- **Text:** text-inspector, case-studio, line-toolkit, diff-checker, markdown-studio, turkish-fixer, pii-masker, fancy-text, unicode-inspector, number-words, morse-nato, text-to-speech
- **Data:** json-studio, data-converter, encoder-hub, sql-playground, excel-studio, json-types, fake-data
- **Developer:** jwt-decoder, regex-lab, sql-formatter, cron-explainer, epoch-converter, id-generator, chmod, git-wizard, log-viewer, cheatsheets
- **Security:** password-gen, hash-checksum, totp-tester, authenticator, vault, cert-inspector, subnet-calc
- **Math:** unit-converter, base-converter, date-time, statistics, sci-calc, student-calc, health-calc, screen-calc
- **Finance:** salary-calc, severance-calc, freelance-receipt, kdv-percent, loan-card, compound-interest, inflation-rent, everyday-money
- **Daily:** prayer-times, timers, quick-notes, giveaway, decision, checklists, typing-test
- **System:** device-check
- **Media:** metronome-tuner

**Wave 2 is in progress (67 tools total).** Batch 1 done: color-toolkit (convert/contrast/palette/vision), qr-studio (create/read, jsQR; shared decoder in `src/lib/qr-read.ts`, also used by Authenticator's "From QR image"), barcode (jsbarcode), css-lab (gradient/shadow/shape/fluid), pattern-gen, placeholder-image. `ColorSwatch` added to ui.tsx.

**Remaining Wave 2 (canvas-based Image and Design tools):**
- **Image:** Image Studio, Batch Optimizer (jSquash), HEIC → JPG, EXIF viewer/stripper, Redact & Watermark, Passport photo, Screenshot Beautifier, Before/After, Collage/Grid, Meme, Vectorizer (potrace), Social size presets
- **Design:** Color Toolkit, Palette/Tailwind scale, CSS Lab, SVG optimizer, Pattern generator, Icon browser, Favicon pack, Font previewer, Device mockups, Placeholder image, OG card, QR Studio (incl. reading QR codes; also add QR import to the Authenticator), Barcode
- **Also:** Code Screenshot (Shiki) and Image Steganography

**Later waves:**
- **Wave 3:** PDF (11 tools)
- **Wave 4:** FFmpeg media
- **Wave 5:** native Rust tools, hotkeys/tray, HTTP client, TCMB currency, and audio export for TTS
- **Wave 6:** AI model manager and AI tools (bg remover, upscaler, inpaint, Whisper, translator, stems; plus OCR and face blur, which are bundled)

## Small open items

- Remove the stray `// eslint-disable` comments, or set up ESLint with react-hooks.
- Add a bundle-size check to CI.

## Wave 1.5 (done): preferences & discovery
- Settings: theme dark / light / **high contrast**, UI scale 90–130% (root `zoom`), code font size (`--code-size`, used by CodeArea), density (`--row-h`), motion system/reduced/full (CSS + `MotionConfig`), focus ring subtle/bold (`--focus-w`), shortcut legend, reset usage.
- Home and sidebar rank tools by local usage, then the editorial list in `src/tools/rank.ts`, and show the top 5 per category with "show more". Categories hide from a hover button on Home or the toggles in Settings; "always show every tool" setting.
- A11y: skip-to-content link, `#sr-live` region + `announce()` (`src/lib/a11y.ts`), CopyButton announces, `Status` has `role=status` and pairs ok/err/warn with an icon.
- Tailwind now ignores root `*.md` (`@source not` in tokens.css); the handoff text itself had broken the build.

## Backlog from the user's notes (not done yet)
- **Accessibility, more:** shortcut remapping (avoid AltGr/Turkish-layout collisions), audit tab order inside hybrid sections, aria-live for pipe results and validation in the remaining tools, diff colour themes (colourblind-safe diff in diff-checker).
- **Release compliance:** inventory every bundled binary/script/dependency/runtime with licence (generate `THIRD_PARTY_LICENSES` from npm + cargo, e.g. `license-checker` / `cargo about`); add an in-app "Licences & attribution" page; check for redistribution limits (FFmpeg.wasm build must be LGPL, not GPL with non-free codecs; OSM data is ODbL and needs attribution). Verify no hard-coded drive letters or user paths; all state under `%APPDATA%\toolbox` (consider a `portable` marker file next to the exe that switches data to `.\data`).
- **Hotkeys & background, file/batch ergonomics, localisation completeness:** headings only in the user's notes; flesh out with the user. Covered partly by Wave 5.
- **Travel wave (new, after Wave 6 or in place of a later slot):** offline maps (MapLibre GL + PMTiles, Turkey vector tile pack as a one-click download like the AI models), route planner (offline routing needs a graph pack; evaluate a wasm router), trip tools (packing list, fuel cost, time zones, currency via TCMB).
- **Code editor:** embedding VSCodium itself is not practical (an Electron app of ~100 MB+). Proposed instead: a "Code editor" tool built on Monaco (MIT, the VS Code editor core), lazily loaded, with tabs, file open/save, and language highlighting. Ask the user before adding it.
