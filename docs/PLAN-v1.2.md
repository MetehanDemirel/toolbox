# toolbox v1.2+ plan

Decided with the user on 2026-12-21. These answers override HANDOFF where they conflict.

## Decisions
- **Maps:** online by default (OSM vector tiles + online routing). Regions can be made offline per region (PMTiles + a routing graph) in these packs: Turkey, Europe, North America, Asia (split into parts), and the rest.
- **AI:** small downloadable ONNX models, plus an optional "connect AI provider" setting (an OpenAI-compatible URL and key, or localhost such as Ollama or LM Studio). There is still no bundled LLM.
- **Workspace:** browser-style tabs, each with its own back/forward history, and any tab can split into 2 panes. The layout is saved.
- **Permissions:** a first-run onboarding wizard, plus Settings > Permissions with status, Grant/Revoke and Reset.
- **Share:** all four kinds: LAN QR link, saving to Downloads\toolbox with a toast (Done / Open folder / Open file), OS share or copy to clipboard, and Send-to another pane.
- **Demo text:** shown only as a placeholder plus a "Load example" button, and never written over user data.
- **Crafts:** phased (below).
- **storytold:** its repos are pure-Rust egui apps. The UI can't be reused in React, but the Rust cores (craft-libs, gridcraft formula engine, pdfcraft parser and writer, filmcraft timeline/render, photocraft filters) can be used through Tauri commands where the licence allows. Check each repo's licence before copying anything.

## v1.2: fixes and foundation
1. **Permissions:** a central registry (screen, clipboard, mic/cam, notifications, fs, LAN, hotkeys). Each entry gets a state probe and request/reset. WebView2 permission reset clears its stored permission state, so a rejected prompt can be asked again. Includes the onboarding wizard.
2. **LAN phone fix.** The symptom is that the page never loads. Fixes: add a Windows Firewall rule (netsh, through an elevated one-click action), pick the right adapter (skip virtual/VPN adapters and let the user choose), bind check, and a diagnostics panel that self-tests the LAN URL.
3. **Pipeline audit:** fix smart-paste detection scoring (add confidence and an explicit picker when the result is ambiguous) and the Send-to race (input delivered before the tool mounts, so it gets lost). Add chained pipelines (A→B→C) that are saved and can be replayed.
4. **Workspace:** tabs, per-tab history, Alt+←/→, a split pane, applets able to talk to each other through Send-to.
5. **Progress:** a shared `useJob` hook with determinate/indeterminate state, ETA, cancel, and a global job tray. Every long-running op (FFmpeg, ONNX, downloads, exports) goes through it.
6. **Save/share:** default to Downloads\toolbox; result toast; share sheet.
7. **Demo text audit** across notepad, clipboard and the rest.
8. **Maps:** a MapLibre GL vector renderer (fixes the broken render), real OSM data worldwide, search (Nominatim online / offline index), routing (online OSRM/Valhalla, offline per region), and a region download manager with sizes and progress.
9. **Prayer times:** any world city or coordinates, with method selection (Diyanet, MWL, ISNA, and others).
10. **AI tools:** OCR, background removal, upscale, Whisper-tiny STT, translation, face blur, plus the provider connector (summarize, rewrite and similar tasks when it is connected).
11. **Crafts, wave A:** WordCraft (rich text, docx/pdf export), GridCraft (formulas, csv/xlsx), PdfCraft (view, annotate, merge/split, fill, sign).

## v1.3: media
- PhotoCraft: layers, masks, adjustments, selection tools, brushes, text, AI tools hooked in.
- FilmCraft: a multi-track timeline, trim/split, transitions, titles, audio levels, export through FFmpeg with progress.

## v1.4
- DeckCraft (slides, present mode, pptx/pdf export) and CadCraft (2D drafting, dxf/svg).

## Working rules (unchanged)
Lean batches, typecheck and test once per batch, commit once per finished wave, and don't push without being asked.
