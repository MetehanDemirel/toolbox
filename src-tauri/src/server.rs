//! Embedded HTTP server. Serves the bundled UI and a small JSON API to both the app window and
//! any browser tab. Always listens on loopback; LAN sharing adds a second listener on the LAN IP.

use std::{
    net::{IpAddr, Ipv4Addr, SocketAddr},
    sync::{Arc, Mutex},
};

use axum::{
    body::{Body, Bytes},
    extract::{ConnectInfo, Path, Request, State},
    http::{header, HeaderMap, HeaderValue, StatusCode, Uri},
    middleware::{self, Next},
    response::{IntoResponse, Response},
    routing::{get, post},
    Json, Router,
};
use rust_embed::Embed;
use serde::Deserialize;
use serde_json::json;
use tokio::{net::TcpListener, sync::oneshot};

use crate::storage::{valid_key, Kv};

#[derive(Embed)]
#[folder = "$CARGO_MANIFEST_DIR/../dist"]
struct Assets;

pub const PREFERRED_PORT: u16 = 47800;
const COOKIE: &str = "tb_token";
const MAX_BODY: usize = 8 * 1024 * 1024;

struct Lan {
    ip: IpAddr,
    stop: oneshot::Sender<()>,
    task: tauri::async_runtime::JoinHandle<()>,
}

pub struct AppState {
    pub token: String,
    pub port: u16,
    pub kv: Kv,
    /// `tauri dev`: the UI comes from the Vite dev server, so loopback requests skip the token.
    pub dev: bool,
    pub data_dir: std::path::PathBuf,
    pub native: crate::native::NativeState,
    /// Screenshot taken by the global hotkey, picked up by the screenshot tool.
    pub last_shot: Mutex<Option<Vec<u8>>>,
    lan: Mutex<Option<Lan>>,
    /// Set once the Tauri app is up; lets the borderless UI move, resize and close its window.
    pub app: std::sync::OnceLock<tauri::AppHandle>,
}

impl AppState {
    pub fn local_url(&self) -> String {
        format!("http://127.0.0.1:{}/", self.port)
    }

    /// URL that logs a browser in: the token is swapped for an HttpOnly cookie on first hit.
    pub fn login_url(&self) -> String {
        format!("{}?t={}", self.local_url(), self.token)
    }

    fn lan_ip(&self) -> Option<IpAddr> {
        self.lan.lock().unwrap().as_ref().map(|l| l.ip)
    }

    fn info(&self) -> serde_json::Value {
        let ip = self.lan_ip();
        json!({
            "version": env!("CARGO_PKG_VERSION"),
            "port": self.port,
            "lan": ip.is_some(),
            "lanUrl": ip.map(|ip| format!("http://{ip}:{}/?t={}", self.port, self.token)),
            "localUrl": self.local_url(),
        })
    }

    fn host_allowed(&self, host: &str) -> bool {
        let p = self.port;
        if host == format!("127.0.0.1:{p}") || host == format!("localhost:{p}") {
            return true;
        }
        if self.dev && (host == "localhost:5173" || host == "127.0.0.1:5173") {
            return true;
        }
        self.lan_ip().is_some_and(|ip| host == format!("{ip}:{p}"))
    }
}

pub fn new_token() -> String {
    let mut buf = [0u8; 24];
    getrandom::fill(&mut buf).expect("OS random source unavailable");
    buf.iter().map(|b| format!("{b:02x}")).collect()
}

/// Bind loopback on the preferred port, falling back to any free port.
pub async fn bind_loopback() -> std::io::Result<TcpListener> {
    let lo = Ipv4Addr::LOCALHOST;
    match TcpListener::bind((lo, PREFERRED_PORT)).await {
        Ok(l) => Ok(l),
        Err(_) => TcpListener::bind((lo, 0)).await,
    }
}

pub fn router(state: Arc<AppState>) -> Router {
    Router::new()
        .route("/api/info", get(info))
        .route("/api/lan", post(set_lan_handler))
        .route("/api/lan/diag", get(lan_diag))
        .route("/api/lan/firewall", post(lan_firewall))
        .route("/api/window/{action}", post(window_action))
        .route("/api/open-browser", post(open_browser))
        .route("/api/kv/{key}", get(kv_get).put(kv_put))
        .nest("/api/native", crate::native::router())
        .nest("/api/drop", crate::drop::router())
        .nest("/api/models", crate::models::router())
        .nest("/api/geo", crate::geo::router())
        .nest("/api/ai", crate::ai::router())
        .nest("/api/docs", crate::docs::router())
        .nest("/api/hub", crate::hub::router())
        .nest("/api/share", crate::share::router())
        .nest("/api/input", crate::input::router())
        .fallback(get(static_file))
        .layer(axum::extract::DefaultBodyLimit::max(MAX_BODY))
        .layer(middleware::from_fn_with_state(state.clone(), guard))
        .with_state(state)
}

pub fn serve(listener: TcpListener, app: Router, stop: Option<oneshot::Receiver<()>>) -> tauri::async_runtime::JoinHandle<()> {
    tauri::async_runtime::spawn(async move {
        let svc = app.into_make_service_with_connect_info::<SocketAddr>();
        let res = match stop {
            Some(rx) => axum::serve(listener, svc).with_graceful_shutdown(async { let _ = rx.await; }).await,
            None => axum::serve(listener, svc).await,
        };
        if let Err(e) = res {
            eprintln!("server error: {e}");
        }
    })
}

pub async fn set_lan(state: &Arc<AppState>, on: bool) -> Result<(), String> {
    if !on {
        if let Some(lan) = state.lan.lock().unwrap().take() {
            let _ = lan.stop.send(());
        }
        return Ok(());
    }
    if state.lan_ip().is_some() {
        return Ok(());
    }
    let ip = pick_lan_ip(state).ok_or("no LAN address: connect to Wi-Fi or Ethernet first")?;
    let listener = TcpListener::bind((ip, state.port)).await.map_err(|e| e.to_string())?;
    let (tx, rx) = oneshot::channel();
    let task = serve(listener, router(state.clone()), Some(rx));
    *state.lan.lock().unwrap() = Some(Lan { ip, stop: tx, task });
    Ok(())
}

/// Keeps LAN sharing alive: if its listener died (adapter reset, VPN reconnect, sleep/wake) or
/// its address vanished, rebind. Without this the app said "LAN on" while phones got refused.
pub fn spawn_lan_watchdog(state: Arc<AppState>) {
    tauri::async_runtime::spawn(async move {
        loop {
            tokio::time::sleep(std::time::Duration::from_secs(5)).await;
            let broken = {
                let lan = state.lan.lock().unwrap();
                match lan.as_ref() {
                    None => false,
                    Some(l) => l.task.inner().is_finished() || !lan_candidates().iter().any(|(_, ip)| IpAddr::V4(*ip) == l.ip),
                }
            };
            if broken {
                let _ = set_lan(&state, false).await;
                if let Err(e) = set_lan(&state, true).await {
                    eprintln!("LAN rebind failed: {e}");
                }
            }
        }
    });
}

/// IPv4 addresses a phone could reach, best first: real Wi-Fi/Ethernet adapters before virtual
/// ones (Hyper-V, WSL, VirtualBox, VPNs), which `local_ip()` sometimes picked, so phones timed out.
pub fn lan_candidates() -> Vec<(String, Ipv4Addr)> {
    const VIRTUAL: [&str; 18] = [
        "vethernet", "virtualbox", "vmware", "hyper-v", "wsl", "tailscale", "zerotier", "tap", "tun", "vpn", "bluetooth", "docker",
        "wintun", "radmin", "hamachi", "wireguard", "openvpn", "npcap",
    ];
    let mut out: Vec<(String, Ipv4Addr, u8)> = local_ip_address::list_afinet_netifas()
        .unwrap_or_default()
        .into_iter()
        .filter_map(|(name, ip)| match ip {
            IpAddr::V4(v4) if !v4.is_loopback() && !v4.is_link_local() && !v4.is_unspecified() => {
                let lower = name.to_lowercase();
                let mut rank = if VIRTUAL.iter().any(|v| lower.contains(v)) { 2 } else { 0 };
                if !v4.is_private() {
                    rank += 1;
                }
                Some((name, v4, rank))
            }
            _ => None,
        })
        .collect();
    out.sort_by_key(|c| c.2);
    out.into_iter().map(|(n, ip, _)| (n, ip)).collect()
}

fn pick_lan_ip(state: &AppState) -> Option<IpAddr> {
    let cands = lan_candidates();
    let chosen = state
        .kv
        .get("network")
        .and_then(|s| serde_json::from_str::<serde_json::Value>(&s).ok())
        .and_then(|v| v["ip"].as_str().and_then(|s| s.parse::<Ipv4Addr>().ok()));
    chosen
        .filter(|c| cands.iter().any(|(_, ip)| ip == c))
        .or_else(|| cands.first().map(|c| c.1))
        .map(IpAddr::V4)
}

pub fn new_state(token: String, port: u16, kv: Kv, dev: bool, data_dir: std::path::PathBuf) -> Arc<AppState> {
    Arc::new(AppState { token, port, kv, dev, data_dir, native: Default::default(), last_shot: Mutex::new(None), lan: Mutex::new(None), app: Default::default() })
}

/* ── middleware ───────────────────────────────────────────── */

fn cookie_token(headers: &HeaderMap) -> Option<&str> {
    headers
        .get_all(header::COOKIE)
        .iter()
        .filter_map(|v| v.to_str().ok())
        .flat_map(|v| v.split(';'))
        .find_map(|kv| kv.trim().strip_prefix(COOKIE)?.strip_prefix('='))
}

fn ct_eq(a: &str, b: &str) -> bool {
    a.len() == b.len() && a.bytes().zip(b.bytes()).fold(0u8, |acc, (x, y)| acc | (x ^ y)) == 0
}

async fn guard(
    State(st): State<Arc<AppState>>,
    ConnectInfo(peer): ConnectInfo<SocketAddr>,
    req: Request,
    next: Next,
) -> Response {
    // Host check defeats DNS-rebinding: a malicious site can't talk to us under its own name.
    let host = req.headers().get(header::HOST).and_then(|h| h.to_str().ok()).unwrap_or("");
    if !st.host_allowed(host) {
        return (StatusCode::FORBIDDEN, "forbidden host").into_response();
    }

    // ?t=<token> → set the session cookie and redirect to the clean URL.
    if let Some(t) = req.uri().query().and_then(|q| q.split('&').find_map(|p| p.strip_prefix("t="))) {
        if ct_eq(t, &st.token) {
            let cookie = format!("{COOKIE}={}; HttpOnly; SameSite=Lax; Max-Age=31536000; Path=/", st.token);
            return Response::builder()
                .status(StatusCode::SEE_OTHER)
                // keep the app-window marker; drop only the token
                .header(header::LOCATION, if req.uri().query().is_some_and(|q| q.split('&').any(|p| p == "app=1")) { format!("{}?app=1", req.uri().path()) } else { req.uri().path().to_string() })
                .header(header::SET_COOKIE, cookie)
                .body(Body::empty())
                .unwrap();
        }
    }

    let authed = cookie_token(req.headers()).is_some_and(|t| ct_eq(t, &st.token)) || (st.dev && peer.ip().is_loopback());
    if !authed {
        return (StatusCode::UNAUTHORIZED, [(header::CONTENT_TYPE, "text/html; charset=utf-8")], LOCKED_PAGE).into_response();
    }

    let mut res = next.run(req).await;
    let h = res.headers_mut();
    // cross-origin isolation enables SharedArrayBuffer (multi-threaded wasm: ffmpeg, image codecs)
    h.insert("cross-origin-opener-policy", HeaderValue::from_static("same-origin"));
    h.insert("cross-origin-embedder-policy", HeaderValue::from_static("require-corp"));
    h.insert("x-content-type-options", HeaderValue::from_static("nosniff"));
    h.insert("referrer-policy", HeaderValue::from_static("no-referrer"));
    h.insert(
        "content-security-policy",
        HeaderValue::from_static(
            "default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; \
             img-src 'self' data: blob:; media-src 'self' data: blob:; font-src 'self' data:; \
             worker-src 'self' blob:; connect-src 'self' data: blob:; object-src 'none'; frame-ancestors 'none'",
        ),
    );
    res
}

const LOCKED_PAGE: &str = "<!doctype html><meta charset=utf-8><title>toolbox</title>\
<body style=\"font:14px system-ui;background:#16181c;color:#ccc;display:grid;place-items:center;height:100vh;margin:0\">\
<p>Open toolbox from the app window, or scan the LAN QR code. · Uygulama penceresinden açın veya ağ QR kodunu okutun.</p>";

/* ── handlers ─────────────────────────────────────────────── */

async fn info(State(st): State<Arc<AppState>>) -> Json<serde_json::Value> {
    Json(st.info())
}

#[derive(Deserialize)]
struct LanReq {
    on: bool,
    #[serde(default)]
    ip: Option<String>,
}

async fn set_lan_handler(
    State(st): State<Arc<AppState>>,
    ConnectInfo(peer): ConnectInfo<SocketAddr>,
    Json(body): Json<LanReq>,
) -> Response {
    // only this machine may change network exposure
    if !peer.ip().is_loopback() {
        return StatusCode::FORBIDDEN.into_response();
    }
    let prev_ip = st.lan_ip().map(|i| i.to_string());
    if body.ip.is_some() && body.ip != prev_ip {
        // switching adapter: restart the LAN listener on the new address
        let _ = set_lan(&st, false).await;
    }
    let ip = body.ip.clone().or(prev_ip);
    let _ = st.kv.set("network", &json!({ "lan": body.on, "ip": ip }).to_string());
    if let Err(e) = set_lan(&st, body.on).await {
        let _ = st.kv.set("network", &json!({ "lan": false, "ip": ip }).to_string());
        return (StatusCode::INTERNAL_SERVER_ERROR, e).into_response();
    }
    Json(st.info()).into_response()
}

const FW_RULE: &str = "toolbox LAN";

fn firewall_rule_exists() -> bool {
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        std::process::Command::new("netsh")
            .args(["advfirewall", "firewall", "show", "rule", &format!("name={FW_RULE}")])
            .creation_flags(0x0800_0000)
            .output()
            .is_ok_and(|o| o.status.success())
    }
    #[cfg(not(windows))]
    true
}

/// Adapters, the chosen address and whether the firewall lets phones in.
async fn lan_diag(State(st): State<Arc<AppState>>, ConnectInfo(peer): ConnectInfo<SocketAddr>) -> Response {
    if !peer.ip().is_loopback() {
        return StatusCode::FORBIDDEN.into_response();
    }
    let cands: Vec<_> = lan_candidates().into_iter().map(|(n, ip)| json!({ "name": n, "ip": ip.to_string() })).collect();
    let fw = tokio::task::spawn_blocking(firewall_rule_exists).await.unwrap_or(false);
    Json(json!({
        "adapters": cands,
        "current": st.lan_ip().map(|i| i.to_string()),
        "firewall": fw,
        "windows": cfg!(windows),
    }))
    .into_response()
}

/// Adds an inbound allow rule for this exe (one UAC prompt). It also removes the block rules
/// Windows creates when someone clicks "Cancel" on its firewall dialog, the usual cause of
/// "the phone never loads the page".
async fn lan_firewall(State(st): State<Arc<AppState>>, ConnectInfo(peer): ConnectInfo<SocketAddr>) -> StatusCode {
    if !peer.ip().is_loopback() {
        return StatusCode::FORBIDDEN;
    }
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        let Ok(exe) = std::env::current_exe() else { return StatusCode::INTERNAL_SERVER_ERROR };
        let exe = exe.display().to_string().replace('\'', "''");
        let port = st.port;
        let inner = format!(
            "netsh advfirewall firewall delete rule name=all program=\"{exe}\" &              netsh advfirewall firewall delete rule name=\"{FW_RULE}\" &              netsh advfirewall firewall add rule name=\"{FW_RULE}\" dir=in action=allow protocol=TCP localport={port} profile=any &              netsh advfirewall firewall add rule name=\"{FW_RULE}\" dir=in action=allow program=\"{exe}\" profile=any"
        );
        let ps = format!("Start-Process cmd -Verb RunAs -Wait -WindowStyle Hidden -ArgumentList '/c {inner}'");
        let res = tokio::task::spawn_blocking(move || {
            std::process::Command::new("powershell").args(["-NoProfile", "-Command", &ps]).creation_flags(0x0800_0000).status()
        })
        .await;
        return match res {
            Ok(Ok(_)) if firewall_rule_exists() => StatusCode::NO_CONTENT,
            _ => StatusCode::CONFLICT,
        };
    }
    #[cfg(not(windows))]
    {
        let _ = st;
        StatusCode::NO_CONTENT
    }
}

#[derive(Deserialize)]
struct WinQ {
    win: Option<String>,
}

/// Title-bar buttons of the borderless window: minimize, maximize, close, drag, state.
async fn window_action(
    State(st): State<Arc<AppState>>,
    ConnectInfo(peer): ConnectInfo<SocketAddr>,
    Path(action): Path<String>,
    axum::extract::Query(q): axum::extract::Query<WinQ>,
) -> Response {
    use tauri::Manager;
    if !peer.ip().is_loopback() {
        return StatusCode::FORBIDDEN.into_response();
    }
    let label = if q.win.as_deref() == Some("hub") { "hub" } else { "main" };
    let Some(w) = st.app.get().and_then(|a| a.get_webview_window(if action == "hub" { "main" } else { label })) else {
        return StatusCode::NOT_FOUND.into_response();
    };
    let r = match action.as_str() {
        "minimize" => w.minimize(),
        "maximize" => match w.is_maximized() {
            Ok(true) => w.unmaximize(),
            _ => w.maximize(),
        },
        // goes through CloseRequested, so "keep running in tray" still applies
        "close" => w.close(),
        "drag" => w.start_dragging(),
        "state" => Ok(()),
        // the Hub as its own app window (focus it if already open)
        "hub" => {
            let app = st.app.get().unwrap().clone();
            if let Some(h) = app.get_webview_window("hub") {
                let _ = h.unminimize();
                let _ = h.set_focus();
            } else {
                let url = format!("{}hub-solo?t={}&app=1", st.local_url(), st.token);
                let st2 = st.clone();
                let built = url.parse().ok().and_then(|u| {
                    tauri::WebviewWindowBuilder::new(&app, "hub", tauri::WebviewUrl::External(u))
                        .title("toolbox Hub")
                        .inner_size(1180.0, 760.0)
                        .min_inner_size(640.0, 420.0)
                        .decorations(false)
                        .build()
                        .ok()
                });
                if let Some(w) = built {
                    crate::perms::install(&w, st2);
                }
            }
            Ok(())
        }
        _ => return StatusCode::NOT_FOUND.into_response(),
    };
    if r.is_err() {
        return StatusCode::INTERNAL_SERVER_ERROR.into_response();
    }
    Json(json!({ "maximized": w.is_maximized().unwrap_or(false) })).into_response()
}

async fn open_browser(State(st): State<Arc<AppState>>, ConnectInfo(peer): ConnectInfo<SocketAddr>) -> StatusCode {
    if !peer.ip().is_loopback() {
        return StatusCode::FORBIDDEN;
    }
    match webbrowser::open(&st.login_url()) {
        Ok(_) => StatusCode::NO_CONTENT,
        Err(_) => StatusCode::INTERNAL_SERVER_ERROR,
    }
}

async fn kv_get(State(st): State<Arc<AppState>>, Path(key): Path<String>) -> Response {
    if !valid_key(&key) {
        return StatusCode::BAD_REQUEST.into_response();
    }
    match st.kv.get(&key) {
        Some(v) => ([(header::CONTENT_TYPE, "application/json")], v).into_response(),
        // Missing keys are normal (fresh profile); answer `null` instead of a noisy 404.
        None => ([(header::CONTENT_TYPE, "application/json")], "null").into_response(),
    }
}

async fn kv_put(State(st): State<Arc<AppState>>, Path(key): Path<String>, body: Bytes) -> StatusCode {
    if !valid_key(&key) || serde_json::from_slice::<serde_json::Value>(&body).is_err() {
        return StatusCode::BAD_REQUEST;
    }
    match st.kv.set(&key, &String::from_utf8_lossy(&body)) {
        Ok(_) => StatusCode::NO_CONTENT,
        Err(_) => StatusCode::INTERNAL_SERVER_ERROR,
    }
}

async fn static_file(uri: Uri) -> Response {
    let path = uri.path().trim_start_matches('/');
    let (file, path) = match Assets::get(path) {
        Some(f) if !path.is_empty() => (f, path),
        // SPA fallback: unknown routes without an extension get index.html
        _ if !path.rsplit('/').next().unwrap_or("").contains('.') => match Assets::get("index.html") {
            Some(f) => (f, "index.html"),
            None => return (StatusCode::NOT_FOUND, "UI not built").into_response(),
        },
        _ => return StatusCode::NOT_FOUND.into_response(),
    };
    let mime = mime_guess::from_path(path).first_or_octet_stream();
    let cache = if path.starts_with("assets/") { "public, max-age=31536000, immutable" } else { "no-cache" };
    (
        [
            (header::CONTENT_TYPE, mime.as_ref().to_string()),
            (header::CACHE_CONTROL, cache.to_string()),
            (header::HeaderName::from_static("cross-origin-resource-policy"), "same-origin".to_string()),
        ],
        file.data.into_owned(),
    )
        .into_response()
}

#[cfg(test)]
mod tests {
    use super::*;

    fn state() -> Arc<AppState> {
        let dir = std::env::temp_dir().join(format!("toolbox-srv-{}", std::process::id()));
        new_state("abc123".into(), 47800, Kv::open(&dir).unwrap(), false, dir.clone())
    }

    #[test]
    fn host_check() {
        let st = state();
        assert!(st.host_allowed("127.0.0.1:47800"));
        assert!(st.host_allowed("localhost:47800"));
        assert!(!st.host_allowed("evil.com:47800"));
        assert!(!st.host_allowed("127.0.0.1:5173"));
        assert!(!st.host_allowed(""));
    }

    #[test]
    fn cookie_parsing() {
        let mut h = HeaderMap::new();
        h.insert(header::COOKIE, HeaderValue::from_static("a=1; tb_token=abc123; b=2"));
        assert_eq!(cookie_token(&h), Some("abc123"));
        assert!(ct_eq("abc123", "abc123"));
        assert!(!ct_eq("abc123", "abc124"));
        assert!(!ct_eq("abc", "abc123"));
    }

    async fn call(st: &Arc<AppState>, path: &str, peer: &str) -> StatusCode {
        use tower::ServiceExt;
        let peer: SocketAddr = peer.parse().unwrap();
        let mut req = Request::builder()
            .uri(path)
            .header(header::HOST, "127.0.0.1:47800")
            .header(header::COOKIE, "tb_token=abc123")
            .body(Body::empty())
            .unwrap();
        req.extensions_mut().insert(ConnectInfo(peer));
        router(st.clone()).oneshot(req).await.unwrap().status()
    }

    #[tokio::test]
    async fn native_routes_are_loopback_only() {
        let st = state();
        assert_eq!(call(&st, "/api/native/env", "192.168.1.50:5000").await, StatusCode::FORBIDDEN);
        assert_eq!(call(&st, "/api/native/env", "127.0.0.1:5000").await, StatusCode::OK);
        // LAN File Drop is the deliberate exception.
        assert_eq!(call(&st, "/api/drop/files", "192.168.1.50:5000").await, StatusCode::OK);
        // and the token is still required
        let mut req = Request::builder().uri("/api/drop/files").header(header::HOST, "127.0.0.1:47800").body(Body::empty()).unwrap();
        req.extensions_mut().insert(ConnectInfo("192.168.1.50:5000".parse::<SocketAddr>().unwrap()));
        use tower::ServiceExt;
        assert_eq!(router(st.clone()).oneshot(req).await.unwrap().status(), StatusCode::UNAUTHORIZED);
    }

    #[test]
    fn tokens_are_random() {
        let (a, b) = (new_token(), new_token());
        assert_eq!(a.len(), 48);
        assert_ne!(a, b);
    }
}
