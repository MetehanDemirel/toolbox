# toolbox

Offline all-in-one micro tools. Download, run, done. Everything runs on your device and nothing is uploaded.

- **Native window + localhost:** the app opens its own window and serves the same UI at `http://127.0.0.1:47800`, so you can also use it from any browser.
- **LAN sharing (opt-in):** turn it on and scan the QR code to use the tools from your phone on the same Wi‑Fi. Each session has its own key.
- **Ctrl+K** command palette (Turkish and English, accent-insensitive), **smart paste/drop** (paste a JWT or drop a PDF and the right tool is suggested) and **pipes** (send one tool's output to another).
- Türkçe / English, dark / light.

## Download

From [Releases](../../releases):

| Platform | File |
| --- | --- |
| Windows | `toolbox-vX.Y.Z-windows-x64.exe`. Just run it; there's no installer |
| macOS | `.dmg` (unsigned for now: right-click → Open the first time) |
| Linux | `.AppImage` or `.deb` |

Settings, favourites and notes are stored in `%APPDATA%\toolbox` (macOS: `~/Library/Application Support/toolbox`, Linux: `~/.local/share/toolbox`), so you can move or replace the exe freely. Windows 10/11 already include the WebView2 runtime the window uses.

## Develop

Requirements: Node 22+, Rust stable, plus the [Tauri prerequisites](https://v2.tauri.app/start/prerequisites/) for your OS.

```sh
npm install
npm run app            # native window with hot reload (Vite on :5173, API on :47800)
npm run dev            # browser only; settings fall back to localStorage
npm test               # tool logic unit tests
cargo test --manifest-path src-tauri/Cargo.toml
npm run build:portable # portable exe → src-tauri/target/release/toolbox.exe
```

### Adding a tool

Create `src/tools/<id>/` with:

- `manifest.ts`: id, category, TR/EN name and description, keywords, input/output port types, an optional `detect()` for smart paste, and `load: () => import('./Tool')`
- `core.ts` + `core.test.ts`: the pure logic, unit-tested
- `Tool.tsx`: the UI, built from the primitives in `src/design/ui.tsx`

The registry picks it up automatically. Tool UIs are lazy-loaded, so adding tools doesn't slow down startup.

## Security model

The server binds to `127.0.0.1` only. LAN mode adds a listener on the LAN IP and can be switched off at any time. Every request needs a per-launch random token, which is exchanged once for an HttpOnly cookie. Requests with an unexpected `Host` header are rejected to block DNS rebinding. Changing network exposure and opening the browser are only allowed from this machine.
