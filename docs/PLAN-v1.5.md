# toolbox v1.5 plan

Decided with the user on 2026-12-21.

## Decisions
- **Hub (private messenger):** toolbox PCs get every feature. Phones join from the browser for chat, files and watching streams. Phone voice needs HTTPS, so each phone trusts a local certificate once.
- **Remote control:** watch and control another PC only after its user clicks Allow, every session. There is no unattended access.
- **Diagrams:** embed the real draw.io editor (Apache-2.0) offline as **DiagramCraft**. CadCraft stays for technical drawing.
- **Converter:** covers images, audio and video, documents, data, ebooks, fonts and archives. Lossless where the target format allows it.
- **Shared folders:** each folder is shared as read-only or read & write.
- **Hub history:** kept on the host PC. Members pick a name and avatar when they first join.
- **DeckCraft:** animations, presenter view, rich content, and PPTX import with templates.
- **FilmCraft:** linked clips, which move, trim and split together, plus track lock.

## Status (2026-12-21)
**Shipped in v1.5.0:** batches 1–4 (Hub chat, voice and screen share, remote control, shared folders).
**Next chat:** batches 5–10 (converter, PdfCraft single document, FilmCraft linked clips, DeckCraft upgrade, DiagramCraft/draw.io, craft depth pass), plus HTTPS for voice from phones (batch 2's phone part). The user asked to note these for a later chat.

## Batches
1. **Hub core** (new Rust `hub.rs` with a WebSocket server):
   - Members and presence: the host is the PC that turns the hub on; others join by QR code or automatically on the LAN.
   - Channels: text with replies, images and files, and pasted screenshots.
   - History in `<data>/hub`.
   - Opens as its own tab and also in its own window (`/hub`).
2. **Voice and screen:**
   - WebRTC with signalling through the hub socket.
   - Voice channels with Opus, noise suppression and push-to-talk.
   - Screen and window sharing at up to 1080p60. Bitrate defaults to 8 Mbps and can be raised to 20 Mbps.
   - Viewers can watch several streams.
   - HTTPS listener with a locally generated certificate, used by phones.
3. **Remote control:** a "Request control" prompt on the target PC. Mouse and keyboard events go over a WebRTC data channel and are injected on Windows (`SendInput`). A visible "being controlled" banner and a stop hotkey are always shown.
4. **Shared folders (FTP-like):** add folders, then browse, preview, download, upload, rename and delete (only in read & write folders). Changes show live. Phone Link links to them.
5. **Converter:** one drop zone for any input; it lists every possible output with quality options.
   - Images: native codecs.
   - Audio and video: ffmpeg, remuxing without re-encoding when possible.
   - Documents: DOCX/MD/HTML/TXT/PDF via the WordCraft code.
   - Spreadsheets: XLSX/CSV/ODS.
   - Slides: PPTX → PDF via DeckCraft.
   - Data: JSON/YAML/XML/CSV/TOML.
   - Ebooks: EPUB ↔ TXT/HTML.
   - Fonts: TTF/OTF/WOFF2.
   - Archives: ZIP/TAR/GZ.
   - Batch mode with progress.
6. **PdfCraft:** one shared document across all tabs. Open a file once; edit, organise, split, sign and stamp it without opening it again. Adding more files merges them. Undo works across tabs.
7. **FilmCraft:** linked clips and groups, track lock, and ripple trim. Transitions (crossfade, dip to black, wipe), speed, crop, colour adjust, keyframed position and scale, audio ducking, markers, and an export queue.
8. **DeckCraft:**
   - Entrance animations and build order, more transitions, auto-advance.
   - Presenter view in a second window: notes, timer, next slide.
   - Rich text with bullet levels, tables, charts, icons and video.
   - Multi-select with align, distribute and group, plus master layouts.
   - PPTX import.
9. **DiagramCraft:** draw.io bundled offline. Opens and saves `.drawio`, and exports PNG, SVG and PDF.
10. **Craft depth pass:**
    - WordCraft: headers and footers, table of contents, comments, page numbers.
    - GridCraft: conditional formatting, merged cells, filters, more functions.
    - PhotoCraft: lasso and magic wand, masks, healing brush, curves.
    - CadCraft: trim, extend, offset, fillet, hatch, blocks, layers export.

## Risks
- 1080p60 depends on the host's GPU encoder and on Wi‑Fi. Plain Wi‑Fi often caps out at 30–50 Mbps in practice.
- Phone voice needs the certificate trusted once per phone.
- draw.io adds about 40–60 MB to the exe.
- Remote input on Windows can't control elevated (admin) windows unless toolbox itself runs elevated.
- Each batch is large. I'll commit one batch at a time, with tests for the tricky parts (protocol, converter matrix, link/group maths).
