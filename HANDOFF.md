# toolbox: Handoff Notes

The current state of the project, for whoever continues it.
Last updated: 2026-12-21. **v1.4.0**: Craft Studio, workspace, maps, Phone Link, AI connection (see "v1.2–1.4" below).

## What this is

**toolbox** is an offline, all-in-one micro-tools desktop app, built as a portable Tauri v2 exe (Windows first; macOS and Linux via CI).
- It opens a native window and also serves the same UI at `http://127.0.0.1:47800`.
- LAN sharing is opt-in and uses a QR code.
- The UI is Turkish and English, with Turkish as the default. The intended users are everyday Turkish users, developers and creators.

The tool catalog and build waves are summarised in the Progress section below.

## Decisions the user made (don't change without asking)
- **Distribution:** a portable exe only, with no installer. Data lives in `%APPDATA%\toolbox` (Rust kv: `src-tauri/src/storage.rs`).
- **Stack:** Tauri v2 (stable, not the v3 alpha), React 19, Vite 8, Tailwind v4, wouter, cmdk, motion (LazyMotion), lucide icons. No Next.js.
- **Categories:** 12 content-type categories. Related functions become **hybrid tools** whose tabs are `sections` in the manifest; each tab is searchable and deep-linkable at `/t/<id>/<section>`.
- **Offline:** fully offline. Assets up to ~10–15 MB ship inside the exe; FFmpeg.wasm is bundled as an agreed exception. Large AI models are one-click downloads from a GitHub `models-v1` release into `%APPDATA%\toolbox\models`. **No bundled LLM**; since 1.4 the user can connect their own provider (Claude API, OpenAI-compatible, Ollama, LM Studio) through `/api/ai`.
- **Maps (1.4, user decision):** online by default (OpenFreeMap tiles, OSRM routing, Photon search, all proxied by `/api/geo`), with downloadable offline regions and approximate offline routing built from cached tiles.
- **Native (Rust) tools** are allowed only for this PC: the server must reject `/api/native/*` from non-loopback peers. The one exception is LAN File Drop.
- **Hotkeys and tray:** Alt+Space opens the palette, Ctrl+Shift+S takes a screenshot, Alt+Shift+V opens clipboard history (opt-in, off by default), and closing the window **quits completely** (user request 2026-12-20). Staying in the tray is an opt-in setting (`close-to-tray` kv key).
- **Ranking:** Home/sidebar order uses usage counts snapshotted at launch (`usageAtLaunch`), so lists never reshuffle while clicking (user request).
- **Turkey-specific yearly figures** (rates, brackets, caps) are bundled, labelled with their year, and editable. They live in `src/data/tr/rates.ts`; values marked VERIFY need checking.
- **Git:** commit once per finished wave, and don't push or release until the user asks. Commit as `MetehanDemirel <62381863+MetehanDemirel@users.noreply.github.com>` with no co-author trailers.
- **Look:** "precision instrument": dark-first, lime accent, dense, keyboard-driven, sentence-case labels. No emoji icons, no decorative stagger animations.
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

- **Python on Windows:** run edit scripts with `PYTHONUTF8=1` and `open(p, newline='')`, or Turkish text fails to encode and CRLF gets added. Opening a file for writing before the write fails truncates it, which happened once. Python string escapes also mangle ``/`
` in regexes, so use the Edit tool for those.
- **Working copy line endings:** `core.autocrlf=true`, and all sources were normalised to LF on 2026-12-21. Multi-line search/replace assumes LF.
- **Routing is per pane:** wouter runs with in-memory location hooks (`src/app/wsStore.ts`), so `location.pathname` is not the current route; use `useLocation()`/`useSearch()`. Outside panes, `useLocation` follows the focused pane and `navigate` = `openPage` (reuse a tab or open a new one).
- **MapLibre** can't parse `oklch()` colours (convert to rgb first), and its container class sets `position: relative`, so give the map div an inline absolute style.
- **happy-dom** is used for DOM tests (`// @vitest-environment happy-dom`); its XML namespace support is weak, so DOCX parsing matches elements by `localName`.

## Commands
```sh
npm run dev              # browser only (API calls 502 → localStorage fallback; expected)
npm run app              # tauri dev
npm test                 # vitest (258 tests)
npx tsc -b
npm run build:portable   # → src-tauri/target/release/toolbox.exe
cargo test --manifest-path src-tauri/Cargo.toml
MSYS_NO_PATHCONV=1 node scripts/smoke.mjs        # open every route/section, report errors (dev server must run)
MSYS_NO_PATHCONV=1 node scripts/shots.mjs <outDir> /t/<id> ...   # screenshots
UILANG=en node scripts/craft-smoke.mjs <outDir> wordcraft gridcraft …  # open each craft's 2nd template, screenshot
node scripts/ws-smoke.mjs <outDir> · node scripts/map-smoke.mjs <outDir>  # workspace / maps (map needs cargo run)
LIVE=1 [LONG=1] npx vitest run graph.live   # offline router against real tiles (needs cargo run)
node scripts/cities.mjs <geonames dir>      # rebuild public/data/world-cities.tsv
```
Playwright MCP is registered at user scope; it becomes available in a new session.

## v1.5 (2026-12-21): Hub
Plan: `docs/PLAN-v1.5.md`. Batches 5–10 are still open, for the next chat.
- **Hub** (`src-tauri/src/hub.rs`, `src/lib/hub.ts`, `src/lib/rtc.ts`, `tools/hub`):
  - WebSocket hub hosted by one PC, with history in `<data>/hub`.
  - Another PC joins through its own `/api/hub/remote/ws` and `/api/hub/remote/http/*` relay, so its page stays on 127.0.0.1 and keeps mic and screen access.
  - Phones talk to the host directly and keep their identity in localStorage.
  - Voice and screen share: WebRTC full mesh with perfect negotiation, up to 1080p60, bitrate 4–20 Mbps.
  - Remote control: consent prompt, then a data channel feeding `/api/input` (Windows `SendInput`, loopback only).
  - The Hub opens as its own window via `/api/window/hub` (`/hub-solo`, `solo` in wsStore).
- **Shared folders** (`src-tauri/src/share.rs`): read-only or read & write per folder, range requests, deletes go to the recycle bin, path escape is tested.
- **LAN watchdog** (`server::spawn_lan_watchdog`): rebinds if the listener died or its IP vanished. This was a cause of "LAN on but the phone is refused".
- **Tests:** `node scripts/hub-smoke.mjs <lanIp:port> <token> <out>` runs host + phone + relayed PC. It checks chat, attachments, members and screen-share frames. It needs `cargo run` and vite, with LAN on.
- **Dev:** the Vite proxy now passes WebSockets (`ws: true`).

## v1.2–1.4 (done 2026-12-21)
Plan and the user's answers: `docs/PLAN-v1.2.md`. Everything there shipped in 1.4.0.
- **Permissions** (`src-tauri/src/perms.rs`, `src/app/Permissions.tsx`): WebView2 `PermissionRequested` is answered from kv `permissions` and never saved in the profile; stale saved states are reset at launch. There is a first-run wizard (`onboarded` kv) and Settings › Permissions.
- **LAN / Phone Link** (`server.rs`, `drop.rs`, `tools/lan-drop`): adapter ranking (virtual/VPN adapters last), `/api/lan/diag`, `/api/lan/firewall` (UAC netsh rule, also removes the block rules Windows adds), cookie `SameSite=Lax` (QR scans are cross-site), session token persisted in kv `session-token` (`/api/drop/revoke` rotates it on the next launch), shared notes, devices, unshare, PC→phone upload `?to=phone`.
- **Jobs & saving** (`src/lib/jobs.ts`, `src/app/JobTray.tsx`): `startJob/withJob`; `downloadBlob` → `saveFile` → `/api/native/save` (Downloads	oolbox) with an Open/Folder/To phone/Done toast; `useBusy` drop-in; ffmpeg and model loads report progress.
- **Workspace** (`src/app/wsStore.ts`, `Workspace.tsx`, `TitleBar.tsx`, `ContextMenu.tsx`): tabs × panes with per-pane history, saved in kv `workspace` (app window only, `?app=1`); frameless window driven by `/api/window/{action}`.
- **Themes:** `theme` (dark, dim, midnight, light, paper, contrast), `accent` (hue var `--ah`), `backdrop`, `macCursor`.
- **Smart paste:** detector fixes and `suggestTools` fallback; `pipes.test.ts` pins the routing. Example text: `useSample()` in `ui.tsx` (dimmed, select-on-focus, never saved).
- **Maps** (`src-tauri/src/geo.rs`, `tools/offline-map`): style/tiles/assets cache under `<data>/maps`, regions under `<data>/maps/regions/<id>`; worker router `graph.ts` + `router.worker.ts`. World cities: `src/data/world.ts` (also prayer times).
- **AI** (`src-tauri/src/ai.rs`, `src/lib/llm.ts`, `tools/ai-assistant`): provider kv `ai-provider`; streams plain text back; the Anthropic default is `claude-opus-5-5` with `fallbacks: "default"`.
- **Craft Studio** (`src/design/craft.tsx`, `/api/docs` in `src-tauri/src/docs.rs`): Word (`docx.ts`), Grid (`formula.ts`), Pdf (absorbs the old organiser/sign/stamp/forms as tabs), Photo, Film (`timeline.ts`), Deck (`deck.ts` incl. the PPTX writer), Cad (`cad.ts` incl. DXF). Merged tool ids redirect via `MOVED` in `ToolHost.tsx`.
- **Ideas not done:** FilmCraft renders in real time (export takes the video's length); PdfCraft can't edit existing text; GridCraft has no conditional formatting or merged cells; DeckCraft doesn't import .pptx; CadCraft has no trim/extend/offset; PhotoCraft has no lasso or magic wand.

## Progress
**v1.0.0 — all six waves and the backlog are done (125 tools).**
- Wave 1 (61 pure-TS tools), 1.5 (a11y/appearance/discovery), 2 (image & design), 3 (PDF), 4 (ffmpeg media), 5 (native Rust tools, hotkeys, LAN drop), 6 (on-device AI + downloads manager).
- Backlog done: portable mode (`toolbox-data` next to exe), licences page + `scripts/licenses.mjs`, GPL-3.0 LICENSE (ffmpeg core is GPL), Monaco code editor, offline map & trip planner (.pmtiles), editable global hotkeys, CI bundle-size check (`scripts/check-bundle.mjs`, 160 KB).
- Key runtime pieces: `/api/native/*` (loopback only, tested), `/api/drop/*` (LAN allowed), `/api/models/{hf,cdn,pm}/*` (download-once cache in `<data>/models`).
- ffmpeg uses the single-threaded core on purpose (the MT core deadlocks on audio+video).
- Known limits (1.0):  vocal remover is the classic phase-cancel method; EN→TR uses opus-mt-en-mul (weaker than TR→EN).

## Wave 1.5 (done): preferences & discovery
- Settings: theme dark / light / **high contrast**, UI scale 90–130% (root `zoom`), code font size (`--code-size`, used by CodeArea), density (`--row-h`), motion system/reduced/full (CSS + `MotionConfig`), focus ring subtle/bold (`--focus-w`), shortcut legend, reset usage.
- Home and sidebar rank tools by local usage, then the editorial list in `src/tools/rank.ts`, and show the top 5 per category with "show more". Categories hide from a hover button on Home or the toggles in Settings; "always show every tool" setting.
- A11y: skip-to-content link, `#sr-live` region + `announce()` (`src/lib/a11y.ts`), CopyButton announces, `Status` has `role=status` and pairs ok/err/warn with an icon.
- Tailwind now ignores root `*.md` (`@source not` in tokens.css); the handoff text itself had broken the build.

## Backlog from the user's notes (still open)
- **Accessibility:** shortcut remapping that avoids AltGr/Turkish-layout collisions, tab-order audit inside hybrid sections, aria-live for pipe results, colour-blind-safe diff colours.
- **Craft follow-ups:** see "Ideas not done" under v1.2–1.4.
