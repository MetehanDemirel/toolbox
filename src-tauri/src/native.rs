//! Native tools exposed under /api/native/*. Every route here is loopback-only: requests from LAN
//! devices are rejected in `loopback_only` before reaching a handler.

use std::{
    collections::HashMap,
    net::{IpAddr, SocketAddr},
    path::{Path as FsPath, PathBuf},
    process::Command,
    sync::{Arc, Mutex},
    time::{Duration, Instant},
};

use axum::{
    body::Bytes,
    extract::{ConnectInfo, Query, Request, State},
    http::{header, StatusCode},
    middleware::{self, Next},
    response::{IntoResponse, Response},
    routing::{get, post},
    Json, Router,
};
use base64::{engine::general_purpose::STANDARD as B64, Engine};
use serde::Deserialize;
use serde_json::{json, Value};
use tokio::{net::TcpStream, sync::oneshot};

use crate::server::AppState;

type Res = Result<Json<Value>, (StatusCode, String)>;
fn err<E: std::fmt::Display>(e: E) -> (StatusCode, String) {
    (StatusCode::INTERNAL_SERVER_ERROR, e.to_string())
}
fn bad(msg: &str) -> (StatusCode, String) {
    (StatusCode::BAD_REQUEST, msg.to_string())
}

/// Mutable native state: background helpers the user switched on.
#[derive(Default)]
pub struct NativeState {
    awake: Mutex<Option<keepawake::KeepAwake>>,
    servers: Mutex<HashMap<u16, (PathBuf, oneshot::Sender<()>)>>,
    pub clipboard: Mutex<ClipHistory>,
    rename_undo: Mutex<Vec<(PathBuf, PathBuf)>>,
}

#[derive(Default)]
pub struct ClipHistory {
    pub enabled: bool,
    pub items: Vec<(u64, String)>,
}

pub fn router() -> Router<Arc<AppState>> {
    Router::new()
        .route("/sysinfo", get(sysinfo_h))
        .route("/processes", get(processes))
        .route("/kill", post(kill))
        .route("/ports", get(ports))
        .route("/http", post(http_proxy))
        .route("/dns", get(dns))
        .route("/ping", post(ping))
        .route("/traceroute", post(traceroute))
        .route("/portscan", post(portscan))
        .route("/interfaces", get(interfaces))
        .route("/lanscan", post(lanscan))
        .route("/wifi", get(wifi))
        .route("/pick", post(pick))
        .route("/list", post(list_dir))
        .route("/shred", post(shred))
        .route("/rename", post(rename))
        .route("/rename/undo", post(rename_undo))
        .route("/duplicates", post(duplicates))
        .route("/trash", post(trash_files))
        .route("/du", post(disk_usage))
        .route("/reveal", post(reveal))
        .route("/open", post(open_path))
        .route("/save", post(save_file).layer(axum::extract::DefaultBodyLimit::max(4 << 30)))
        .route("/screenshot", get(screenshot))
        .route("/clipboard", get(clip_get).post(clip_set))
        .route("/clipboard/settings", post(clip_settings))
        .route("/keepawake", get(awake_get).post(awake_set))
        .route("/shutdown", post(shutdown))
        .route("/static", get(static_list).post(static_start))
        .route("/static/stop", post(static_stop))
        .route("/env", get(env))
        .route("/battery", get(battery))
        .route("/tts", post(tts))
        .route("/voices", get(voices))
        .route("/tcmb", get(tcmb))
        .layer(axum::extract::DefaultBodyLimit::max(64 * 1024 * 1024))
        .layer(middleware::from_fn(loopback_only))
}

/// Native tools act on this PC, so only this PC may call them.
async fn loopback_only(ConnectInfo(peer): ConnectInfo<SocketAddr>, req: Request, next: Next) -> Response {
    if !peer.ip().is_loopback() {
        return (StatusCode::FORBIDDEN, "native tools are only available on this PC").into_response();
    }
    next.run(req).await
}

async fn blocking<T: Send + 'static>(f: impl FnOnce() -> T + Send + 'static) -> Result<T, (StatusCode, String)> {
    tokio::task::spawn_blocking(f).await.map_err(err)
}

/// Run a console command and decode its output. On Windows the code page is switched to UTF-8 first
/// so Turkish labels (and SSIDs) survive.
fn run(cmd: &str, args: &[&str]) -> Result<String, String> {
    #[cfg(windows)]
    let out = {
        use std::os::windows::process::CommandExt;
        let line = std::iter::once(cmd).chain(args.iter().copied()).map(|a| if a.contains(' ') { format!("\"{a}\"") } else { a.to_string() }).collect::<Vec<_>>().join(" ");
        Command::new("cmd").args(["/C", &format!("chcp 65001 >nul & {line}")]).creation_flags(0x0800_0000).output()
    };
    #[cfg(not(windows))]
    let out = Command::new(cmd).args(args).output();
    let out = out.map_err(|e| e.to_string())?;
    let mut s = String::from_utf8_lossy(&out.stdout).into_owned();
    if !out.status.success() && s.trim().is_empty() {
        s = String::from_utf8_lossy(&out.stderr).into_owned();
    }
    Ok(s)
}

/// Run a PowerShell script without any shell quoting (UTF-16 base64 via -EncodedCommand), UTF-8 output.
fn powershell(script: &str) -> Result<String, String> {
    let full = format!("[Console]::OutputEncoding = [Text.Encoding]::UTF8; {script}");
    let utf16: Vec<u8> = full.encode_utf16().flat_map(|u| u.to_le_bytes()).collect();
    let mut cmd = Command::new("powershell");
    cmd.args(["-NoProfile", "-NonInteractive", "-EncodedCommand", &B64.encode(utf16)]);
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        cmd.creation_flags(0x0800_0000);
    }
    let out = cmd.output().map_err(|e| e.to_string())?;
    if !out.status.success() {
        return Err(String::from_utf8_lossy(&out.stderr).into_owned());
    }
    Ok(String::from_utf8_lossy(&out.stdout).into_owned())
}

/* ── system ──────────────────────────────────────────────── */

async fn sysinfo_h() -> Res {
    blocking(|| {
        use sysinfo::{Disks, System};
        let mut sys = System::new_all();
        std::thread::sleep(sysinfo::MINIMUM_CPU_UPDATE_INTERVAL);
        sys.refresh_cpu_usage();
        let disks: Vec<Value> = Disks::new_with_refreshed_list()
            .iter()
            .map(|d| json!({ "name": d.name().to_string_lossy(), "mount": d.mount_point().to_string_lossy(), "fs": d.file_system().to_string_lossy(), "total": d.total_space(), "free": d.available_space(), "removable": d.is_removable() }))
            .collect();
        let cpus = sys.cpus();
        json!({
            "os": System::long_os_version(),
            "kernel": System::kernel_version(),
            "host": System::host_name(),
            "arch": System::cpu_arch(),
            "uptime": System::uptime(),
            "boot": System::boot_time(),
            "cpu": { "brand": cpus.first().map(|c| c.brand().trim().to_string()), "cores": System::physical_core_count(), "threads": cpus.len(), "usage": sys.global_cpu_usage(), "freq": cpus.first().map(|c| c.frequency()) },
            "memory": { "total": sys.total_memory(), "used": sys.used_memory(), "swapTotal": sys.total_swap(), "swapUsed": sys.used_swap() },
            "disks": disks,
        })
    })
    .await
    .map(Json)
}

async fn processes() -> Res {
    blocking(|| {
        use sysinfo::{ProcessesToUpdate, System};
        let mut sys = System::new();
        sys.refresh_processes(ProcessesToUpdate::All, true);
        std::thread::sleep(sysinfo::MINIMUM_CPU_UPDATE_INTERVAL);
        sys.refresh_processes(ProcessesToUpdate::All, true);
        let cores = sys.cpus().len().max(1) as f32;
        let list: Vec<Value> = sys
            .processes()
            .iter()
            .map(|(pid, p)| json!({ "pid": pid.as_u32(), "name": p.name().to_string_lossy(), "cpu": p.cpu_usage() / cores, "mem": p.memory(), "exe": p.exe().map(|e| e.to_string_lossy().into_owned()), "start": p.start_time() }))
            .collect();
        json!(list)
    })
    .await
    .map(Json)
}

#[derive(Deserialize)]
struct KillReq {
    pid: u32,
}
async fn kill(Json(r): Json<KillReq>) -> Res {
    blocking(move || {
        use sysinfo::{Pid, ProcessesToUpdate, System};
        let mut sys = System::new();
        let pid = Pid::from_u32(r.pid);
        sys.refresh_processes(ProcessesToUpdate::Some(&[pid]), true);
        match sys.process(pid) {
            Some(p) => Ok(json!({ "killed": p.kill() })),
            None => Err(bad("no such process")),
        }
    })
    .await?
    .map(Json)
}

async fn ports() -> Res {
    blocking(|| {
        use netstat2::{get_sockets_info, AddressFamilyFlags, ProtocolFlags, ProtocolSocketInfo, TcpState};
        use sysinfo::{ProcessesToUpdate, System};
        let mut sys = System::new();
        sys.refresh_processes(ProcessesToUpdate::All, true);
        let name = |pid: u32| sys.process(sysinfo::Pid::from_u32(pid)).map(|p| p.name().to_string_lossy().into_owned());
        let socks = get_sockets_info(AddressFamilyFlags::IPV4 | AddressFamilyFlags::IPV6, ProtocolFlags::TCP | ProtocolFlags::UDP).map_err(err)?;
        let list: Vec<Value> = socks
            .into_iter()
            .filter_map(|s| {
                let pid = s.associated_pids.first().copied().unwrap_or(0);
                match s.protocol_socket_info {
                    ProtocolSocketInfo::Tcp(t) if t.state == TcpState::Listen => Some(json!({ "proto": "TCP", "addr": t.local_addr.to_string(), "port": t.local_port, "pid": pid, "process": name(pid) })),
                    ProtocolSocketInfo::Udp(u) => Some(json!({ "proto": "UDP", "addr": u.local_addr.to_string(), "port": u.local_port, "pid": pid, "process": name(pid) })),
                    _ => None,
                }
            })
            .collect();
        Ok(json!(list))
    })
    .await?
    .map(Json)
}

/* ── network ─────────────────────────────────────────────── */

#[derive(Deserialize)]
struct HttpReq {
    method: String,
    url: String,
    #[serde(default)]
    headers: Vec<(String, String)>,
    #[serde(default)]
    body: Option<String>,
    #[serde(default)]
    body_base64: bool,
    #[serde(default = "default_timeout")]
    timeout_ms: u64,
    #[serde(default = "yes")]
    follow: bool,
}
fn default_timeout() -> u64 {
    30_000
}
fn yes() -> bool {
    true
}

/// Postman-style HTTP client. Runs here so the request isn't limited by browser CORS rules.
async fn http_proxy(Json(r): Json<HttpReq>) -> Res {
    let url = reqwest::Url::parse(&r.url).map_err(|_| bad("invalid URL"))?;
    if !matches!(url.scheme(), "http" | "https") {
        return Err(bad("only http and https"));
    }
    let client = reqwest::Client::builder()
        .timeout(Duration::from_millis(r.timeout_ms.clamp(1000, 300_000)))
        .redirect(if r.follow { reqwest::redirect::Policy::limited(10) } else { reqwest::redirect::Policy::none() })
        .user_agent(concat!("toolbox/", env!("CARGO_PKG_VERSION")))
        .build()
        .map_err(err)?;
    let method = reqwest::Method::from_bytes(r.method.to_uppercase().as_bytes()).map_err(|_| bad("invalid method"))?;
    let mut req = client.request(method, url);
    for (k, v) in &r.headers {
        req = req.header(k, v);
    }
    if let Some(b) = r.body {
        req = req.body(if r.body_base64 { B64.decode(b).map_err(|_| bad("bad base64 body"))? } else { b.into_bytes() });
    }
    let t0 = Instant::now();
    let res = req.send().await.map_err(|e| (StatusCode::BAD_GATEWAY, e.to_string()))?;
    let ttfb = t0.elapsed().as_millis();
    let status = res.status();
    let final_url = res.url().to_string();
    let headers: Vec<(String, String)> = res.headers().iter().map(|(k, v)| (k.to_string(), v.to_str().unwrap_or("").to_string())).collect();
    let bytes = res.bytes().await.map_err(|e| (StatusCode::BAD_GATEWAY, e.to_string()))?;
    let text = std::str::from_utf8(&bytes).ok();
    Ok(Json(json!({
        "status": status.as_u16(),
        "statusText": status.canonical_reason(),
        "url": final_url,
        "headers": headers,
        "size": bytes.len(),
        "ms": t0.elapsed().as_millis(),
        "ttfb": ttfb,
        "text": text,
        "base64": if text.is_none() { Some(B64.encode(&bytes)) } else { None },
    })))
}

#[derive(Deserialize)]
struct DnsQ {
    name: String,
    #[serde(default = "a_record")]
    kind: String,
}
fn a_record() -> String {
    "A".into()
}
async fn dns(Query(q): Query<DnsQ>) -> Res {
    use hickory_resolver::{proto::rr::RecordType, TokioResolver};
    let rt: RecordType = q.kind.to_uppercase().parse().map_err(|_| bad("unknown record type"))?;
    let resolver = TokioResolver::builder_tokio().map_err(err)?.build();
    let t0 = Instant::now();
    let res = resolver.lookup(q.name.trim(), rt).await;
    let ms = t0.elapsed().as_millis();
    match res {
        Ok(l) => Ok(Json(json!({ "ms": ms, "records": l.record_iter().map(|r| json!({ "type": r.record_type().to_string(), "ttl": r.ttl(), "data": r.data().to_string() })).collect::<Vec<_>>() }))),
        Err(e) => Ok(Json(json!({ "ms": ms, "records": [], "error": e.to_string() }))),
    }
}

#[derive(Deserialize)]
struct HostReq {
    host: String,
    #[serde(default)]
    count: Option<u32>,
}

fn safe_host(h: &str) -> Result<String, (StatusCode, String)> {
    let h = h.trim();
    // Hostnames and IPs only: these strings are passed to system commands.
    if h.is_empty() || h.len() > 253 || !h.chars().all(|c| c.is_ascii_alphanumeric() || ".-:_".contains(c)) || h.starts_with('-') {
        return Err(bad("invalid host"));
    }
    Ok(h.to_string())
}

async fn ping(Json(r): Json<HostReq>) -> Res {
    let host = safe_host(&r.host)?;
    let n = r.count.unwrap_or(4).clamp(1, 20).to_string();
    let out = blocking(move || {
        if cfg!(windows) { run("ping", &["-n", &n, "-w", "2000", &host]) } else { run("ping", &["-c", &n, "-W", "2", &host]) }
    })
    .await?
    .map_err(err)?;
    Ok(Json(json!({ "output": out })))
}

async fn traceroute(Json(r): Json<HostReq>) -> Res {
    let host = safe_host(&r.host)?;
    let out = blocking(move || if cfg!(windows) { run("tracert", &["-d", "-w", "800", "-h", "24", &host]) } else { run("traceroute", &["-n", "-w", "1", "-m", "24", &host]) }).await?.map_err(err)?;
    Ok(Json(json!({ "output": out })))
}

#[derive(Deserialize)]
struct ScanReq {
    host: String,
    ports: Vec<u16>,
    #[serde(default = "default_scan_timeout")]
    timeout_ms: u64,
}
fn default_scan_timeout() -> u64 {
    800
}
async fn portscan(Json(r): Json<ScanReq>) -> Res {
    let host = safe_host(&r.host)?;
    let addrs: Vec<IpAddr> = tokio::net::lookup_host(format!("{host}:0")).await.map_err(|e| bad(&e.to_string()))?.map(|a| a.ip()).collect();
    let ip = *addrs.first().ok_or_else(|| bad("host not found"))?;
    let to = Duration::from_millis(r.timeout_ms.clamp(100, 5000));
    let ports: Vec<u16> = r.ports.into_iter().take(1024).collect();
    let mut tasks = Vec::new();
    for p in ports {
        tasks.push(tokio::spawn(async move {
            let t0 = Instant::now();
            let open = matches!(tokio::time::timeout(to, TcpStream::connect((ip, p))).await, Ok(Ok(_)));
            json!({ "port": p, "open": open, "ms": t0.elapsed().as_millis() })
        }));
    }
    let mut res = Vec::new();
    for t in tasks {
        res.push(t.await.map_err(err)?);
    }
    Ok(Json(json!({ "ip": ip.to_string(), "results": res })))
}

async fn interfaces() -> Res {
    let list = local_ip_address::list_afinet_netifas().map_err(err)?;
    let primary = local_ip_address::local_ip().ok().map(|i| i.to_string());
    Ok(Json(json!({ "primary": primary, "interfaces": list.into_iter().map(|(n, ip)| json!({ "name": n, "ip": ip.to_string(), "v6": ip.is_ipv6(), "loopback": ip.is_loopback() })).collect::<Vec<_>>() })))
}

/// Find devices on the local /24: probe common ports to populate the ARP cache, then read it.
async fn lanscan() -> Res {
    let ip = match local_ip_address::local_ip().map_err(err)? {
        IpAddr::V4(v4) => v4,
        IpAddr::V6(_) => return Err(bad("IPv4 network required")),
    };
    let [a, b, c, _] = ip.octets();
    let mut tasks = Vec::new();
    for d in 1..=254u8 {
        tasks.push(tokio::spawn(async move {
            let target = std::net::Ipv4Addr::new(a, b, c, d);
            let mut open = Vec::new();
            for p in [80u16, 443, 22, 445, 139, 8080, 62078, 554] {
                if let Ok(Ok(_)) = tokio::time::timeout(Duration::from_millis(350), TcpStream::connect((target, p))).await {
                    open.push(p);
                }
            }
            (target, open)
        }));
    }
    let mut found: HashMap<String, Value> = HashMap::new();
    for t in tasks {
        let (ip, open) = t.await.map_err(err)?;
        if !open.is_empty() {
            found.insert(ip.to_string(), json!({ "ip": ip.to_string(), "ports": open }));
        }
    }
    let arp = blocking(|| run("arp", &["-a"])).await?.unwrap_or_default();
    let prefix = format!("{a}.{b}.{c}.");
    for line in arp.lines() {
        let parts: Vec<&str> = line.split_whitespace().collect();
        if let Some(ipstr) = parts.iter().find(|p| p.starts_with(&prefix)) {
            let ipstr = ipstr.trim_matches(|c| c == '(' || c == ')');
            let mac = parts.iter().find(|p| p.len() == 17 && (p.contains('-') || p.contains(':'))).map(|m| m.to_lowercase());
            if ipstr.ends_with(".255") || mac.as_deref() == Some("ff-ff-ff-ff-ff-ff") {
                continue;
            }
            let e = found.entry(ipstr.to_string()).or_insert_with(|| json!({ "ip": ipstr, "ports": [] }));
            e["mac"] = json!(mac);
        }
    }
    let mut list: Vec<Value> = found.into_values().collect();
    list.sort_by_key(|v| v["ip"].as_str().and_then(|s| s.rsplit('.').next()).and_then(|s| s.parse::<u16>().ok()).unwrap_or(0));
    Ok(Json(json!({ "self": ip.to_string(), "devices": list })))
}

/// Saved Wi‑Fi profiles and their keys (Windows). Labels are matched in English and Turkish.
async fn wifi() -> Res {
    if !cfg!(windows) {
        return Err(bad("only on Windows"));
    }
    blocking(|| {
        let profiles = run("netsh", &["wlan", "show", "profiles"])?;
        let names: Vec<String> = profiles.lines().filter_map(|l| l.split_once(':')).filter(|(k, _)| k.contains("Profile") || k.contains("Profil")).map(|(_, v)| v.trim().to_string()).filter(|v| !v.is_empty()).collect();
        let mut out = Vec::new();
        for n in names {
            let d = run("netsh", &["wlan", "show", "profile", &format!("name={n}"), "key=clear"]).unwrap_or_default();
            let field = |labels: &[&str]| d.lines().find_map(|l| l.split_once(':').filter(|(k, _)| labels.iter().any(|x| k.trim() == *x)).map(|(_, v)| v.trim().to_string()));
            out.push(json!({
                "ssid": n,
                "key": field(&["Key Content", "Anahtar İçeriği"]),
                "auth": field(&["Authentication", "Kimlik doğrulaması"]),
            }));
        }
        Ok::<_, String>(json!(out))
    })
    .await?
    .map(Json)
    .map_err(err)
}

/* ── files ───────────────────────────────────────────────── */

#[derive(Deserialize)]
struct PickReq {
    kind: String,
    #[serde(default)]
    title: Option<String>,
}
/// Native file/folder picker so tools can work with real paths.
async fn pick(Json(r): Json<PickReq>) -> Res {
    blocking(move || {
        let mut d = rfd::FileDialog::new();
        if let Some(t) = r.title {
            d = d.set_title(t);
        }
        let paths: Vec<PathBuf> = match r.kind.as_str() {
            "folder" => d.pick_folder().into_iter().collect(),
            "files" => d.pick_files().unwrap_or_default(),
            "file" => d.pick_file().into_iter().collect(),
            "save" => d.save_file().into_iter().collect(),
            _ => vec![],
        };
        json!(paths.iter().map(|p| p.to_string_lossy()).collect::<Vec<_>>())
    })
    .await
    .map(Json)
}

#[derive(Deserialize)]
struct PathReq {
    path: String,
}
async fn list_dir(Json(r): Json<PathReq>) -> Res {
    blocking(move || {
        let mut out = Vec::new();
        for e in std::fs::read_dir(&r.path).map_err(err)?.flatten() {
            let m = e.metadata().ok();
            out.push(json!({
                "name": e.file_name().to_string_lossy(),
                "path": e.path().to_string_lossy(),
                "dir": m.as_ref().is_some_and(|m| m.is_dir()),
                "size": m.as_ref().map(|m| m.len()).unwrap_or(0),
                "modified": m.and_then(|m| m.modified().ok()).and_then(|t| t.duration_since(std::time::UNIX_EPOCH).ok()).map(|d| d.as_millis() as u64),
            }));
        }
        Ok(json!(out))
    })
    .await?
    .map(Json)
}

#[derive(Deserialize)]
struct ShredReq {
    paths: Vec<String>,
    #[serde(default = "one")]
    passes: u8,
}
fn one() -> u8 {
    1
}
/// Overwrite with random data, rename, then delete. (On SSDs wear-levelling means this is best-effort.)
async fn shred(Json(r): Json<ShredReq>) -> Res {
    blocking(move || {
        use std::io::{Seek, SeekFrom, Write};
        let mut done = Vec::new();
        for p in r.paths {
            let res = (|| -> std::io::Result<()> {
                let path = PathBuf::from(&p);
                if !path.is_file() {
                    return Err(std::io::Error::other("not a file"));
                }
                let len = path.metadata()?.len();
                let mut f = std::fs::OpenOptions::new().write(true).open(&path)?;
                let mut buf = vec![0u8; 1 << 20];
                for _ in 0..r.passes.clamp(1, 7) {
                    f.seek(SeekFrom::Start(0))?;
                    let mut left = len;
                    while left > 0 {
                        let n = left.min(buf.len() as u64) as usize;
                        getrandom::fill(&mut buf[..n]).map_err(std::io::Error::other)?;
                        f.write_all(&buf[..n])?;
                        left -= n as u64;
                    }
                    f.sync_all()?;
                }
                drop(f);
                let tmp = path.with_file_name(format!("{:016x}.tmp", u64::from_le_bytes(buf[..8].try_into().unwrap())));
                std::fs::rename(&path, &tmp)?;
                std::fs::remove_file(tmp)
            })();
            done.push(json!({ "path": p, "ok": res.is_ok(), "error": res.err().map(|e| e.to_string()) }));
        }
        json!(done)
    })
    .await
    .map(Json)
}

#[derive(Deserialize)]
struct RenameReq {
    ops: Vec<(String, String)>,
}
async fn rename(State(st): State<Arc<AppState>>, Json(r): Json<RenameReq>) -> Res {
    blocking(move || {
        let mut undo = Vec::new();
        let mut results = Vec::new();
        // Two phases through temporary names, so swaps like a→b, b→a work.
        let mut temps = Vec::new();
        for (from, to) in &r.ops {
            let f = PathBuf::from(from);
            let t = PathBuf::from(to);
            if f.parent() != t.parent() {
                results.push(json!({ "from": from, "ok": false, "error": "must stay in the same folder" }));
                continue;
            }
            let tmp = f.with_file_name(format!(".tb-rename-{}", temps.len()));
            match std::fs::rename(&f, &tmp) {
                Ok(_) => temps.push((f, tmp, t)),
                Err(e) => results.push(json!({ "from": from, "ok": false, "error": e.to_string() })),
            }
        }
        for (f, tmp, t) in temps {
            let target = if t.exists() { f.clone() } else { t.clone() };
            match std::fs::rename(&tmp, &target) {
                Ok(_) if target == t => {
                    undo.push((t.clone(), f.clone()));
                    results.push(json!({ "from": f.to_string_lossy(), "to": t.to_string_lossy(), "ok": true }));
                }
                Ok(_) => results.push(json!({ "from": f.to_string_lossy(), "ok": false, "error": "target exists" })),
                Err(e) => results.push(json!({ "from": f.to_string_lossy(), "ok": false, "error": e.to_string() })),
            }
        }
        *st.native.rename_undo.lock().unwrap() = undo;
        json!(results)
    })
    .await
    .map(Json)
}

async fn rename_undo(State(st): State<Arc<AppState>>) -> Res {
    let ops = std::mem::take(&mut *st.native.rename_undo.lock().unwrap());
    let n = ops.iter().filter(|(cur, orig)| std::fs::rename(cur, orig).is_ok()).count();
    Ok(Json(json!({ "restored": n })))
}

#[derive(Deserialize)]
struct DupReq {
    paths: Vec<String>,
    #[serde(default)]
    min_size: u64,
}
/// Group by size, then by a 64 KiB head hash, then by a full BLAKE3 hash.
async fn duplicates(Json(r): Json<DupReq>) -> Res {
    blocking(move || {
        use std::io::Read;
        let mut by_size: HashMap<u64, Vec<PathBuf>> = HashMap::new();
        let mut scanned = 0u64;
        for root in &r.paths {
            for e in walkdir::WalkDir::new(root).into_iter().filter_map(Result::ok).filter(|e| e.file_type().is_file()) {
                let len = e.metadata().map(|m| m.len()).unwrap_or(0);
                scanned += 1;
                if len > 0 && len >= r.min_size {
                    by_size.entry(len).or_default().push(e.into_path());
                }
            }
        }
        let hash = |p: &FsPath, limit: Option<usize>| -> Option<String> {
            let mut f = std::fs::File::open(p).ok()?;
            let mut h = blake3::Hasher::new();
            match limit {
                Some(n) => {
                    let mut buf = vec![0u8; n];
                    let k = f.read(&mut buf).ok()?;
                    h.update(&buf[..k]);
                }
                None => {
                    std::io::copy(&mut f, &mut h).ok()?;
                }
            }
            Some(h.finalize().to_hex().to_string())
        };
        let mut groups = Vec::new();
        for (size, files) in by_size.into_iter().filter(|(_, v)| v.len() > 1) {
            let mut by_head: HashMap<String, Vec<PathBuf>> = HashMap::new();
            for f in files {
                if let Some(h) = hash(&f, Some(65536)) {
                    by_head.entry(h).or_default().push(f);
                }
            }
            for (_, cands) in by_head.into_iter().filter(|(_, v)| v.len() > 1) {
                let mut by_full: HashMap<String, Vec<PathBuf>> = HashMap::new();
                for f in cands {
                    if let Some(h) = if size <= 65536 { hash(&f, Some(65536)) } else { hash(&f, None) } {
                        by_full.entry(h).or_default().push(f);
                    }
                }
                for (h, same) in by_full.into_iter().filter(|(_, v)| v.len() > 1) {
                    groups.push(json!({ "size": size, "hash": h, "files": same.iter().map(|p| p.to_string_lossy()).collect::<Vec<_>>() }));
                }
            }
        }
        groups.sort_by_key(|g| std::cmp::Reverse(g["size"].as_u64().unwrap_or(0) * (g["files"].as_array().map(|a| a.len()).unwrap_or(1) as u64 - 1)));
        json!({ "scanned": scanned, "groups": groups })
    })
    .await
    .map(Json)
}

#[derive(Deserialize)]
struct PathsReq {
    paths: Vec<String>,
}
async fn trash_files(Json(r): Json<PathsReq>) -> Res {
    blocking(move || {
        let res: Vec<Value> = r.paths.iter().map(|p| match trash::delete(p) {
            Ok(_) => json!({ "path": p, "ok": true }),
            Err(e) => json!({ "path": p, "ok": false, "error": e.to_string() }),
        }).collect();
        json!(res)
    })
    .await
    .map(Json)
}

#[derive(Deserialize)]
struct DuReq {
    path: String,
    #[serde(default = "three")]
    depth: usize,
}
fn three() -> usize {
    3
}
/// Folder sizes as a tree (children below 0.5% of their parent are folded into "other").
async fn disk_usage(Json(r): Json<DuReq>) -> Res {
    blocking(move || {
        fn walk(p: &FsPath, depth: usize, max: usize) -> (u64, u64, Value) {
            let mut size = 0u64;
            let mut files = 0u64;
            let mut kids: Vec<(u64, Value)> = Vec::new();
            if let Ok(rd) = std::fs::read_dir(p) {
                for e in rd.flatten() {
                    let Ok(ft) = e.file_type() else { continue };
                    if ft.is_symlink() {
                        continue;
                    }
                    if ft.is_dir() {
                        let (s, f, node) = walk(&e.path(), depth + 1, max);
                        size += s;
                        files += f;
                        kids.push((s, node));
                    } else {
                        let s = e.metadata().map(|m| m.len()).unwrap_or(0);
                        size += s;
                        files += 1;
                        if depth < max {
                            kids.push((s, json!({ "name": e.file_name().to_string_lossy(), "size": s, "file": true })));
                        }
                    }
                }
            }
            kids.sort_by_key(|k| std::cmp::Reverse(k.0));
            let limit = size / 200;
            let (keep, rest): (Vec<_>, Vec<_>) = kids.into_iter().partition(|k| k.0 >= limit.max(1));
            let mut children: Vec<Value> = if depth < max { keep.into_iter().map(|k| k.1).collect() } else { vec![] };
            let other: u64 = rest.iter().map(|k| k.0).sum();
            if depth < max && other > 0 {
                children.push(json!({ "name": "…", "size": other, "other": true }));
            }
            (size, files, json!({ "name": p.file_name().map(|n| n.to_string_lossy().into_owned()).unwrap_or_else(|| p.to_string_lossy().into_owned()), "path": p.to_string_lossy(), "size": size, "files": files, "children": children }))
        }
        walk(FsPath::new(&r.path), 0, r.depth.clamp(1, 6)).2
    })
    .await
    .map(Json)
}

async fn reveal(Json(r): Json<PathReq>) -> StatusCode {
    let p = PathBuf::from(&r.path);
    let res = if cfg!(windows) {
        Command::new("explorer").arg(format!("/select,{}", p.display())).spawn()
    } else if cfg!(target_os = "macos") {
        Command::new("open").arg("-R").arg(&p).spawn()
    } else {
        Command::new("xdg-open").arg(p.parent().unwrap_or(&p)).spawn()
    };
    if res.is_ok() { StatusCode::NO_CONTENT } else { StatusCode::INTERNAL_SERVER_ERROR }
}

/// Open a file with its default app.
async fn open_path(Json(r): Json<PathReq>) -> StatusCode {
    let p = PathBuf::from(&r.path);
    let res = if cfg!(windows) {
        Command::new("explorer").arg(&p).spawn()
    } else if cfg!(target_os = "macos") {
        Command::new("open").arg(&p).spawn()
    } else {
        Command::new("xdg-open").arg(&p).spawn()
    };
    if res.is_ok() { StatusCode::NO_CONTENT } else { StatusCode::INTERNAL_SERVER_ERROR }
}

#[derive(Deserialize)]
struct SaveQuery {
    name: String,
}

/// Write an export into Downloads/toolbox (never overwriting) and return where it went.
async fn save_file(axum::extract::Query(q): axum::extract::Query<SaveQuery>, body: axum::body::Bytes) -> Res {
    let dir = dirs::download_dir().unwrap_or_else(|| dirs::home_dir().unwrap_or_default().join("Downloads")).join("toolbox");
    tokio::fs::create_dir_all(&dir).await.map_err(err)?;
    let clean: String = q
        .name
        .chars()
        .map(|c| if c.is_control() || r#"<>:"/\|?*"#.contains(c) { '_' } else { c })
        .collect();
    let clean = clean.trim().trim_matches('.').to_string();
    let clean = if clean.is_empty() { "export".to_string() } else { clean };
    let (stem, ext) = match clean.rsplit_once('.') {
        Some((s, e)) if !s.is_empty() => (s.to_string(), format!(".{e}")),
        _ => (clean.clone(), String::new()),
    };
    let mut path = dir.join(&clean);
    let mut n = 1;
    while path.exists() {
        n += 1;
        path = dir.join(format!("{stem} ({n}){ext}"));
    }
    tokio::fs::write(&path, &body).await.map_err(err)?;
    Ok(Json(json!({ "path": path.display().to_string(), "dir": dir.display().to_string(), "size": body.len() })))
}

/* ── screen & clipboard ──────────────────────────────────── */

#[cfg(target_os = "linux")]
pub fn capture_png() -> Result<Vec<u8>, String> {
    Err("screen capture is not available on Linux yet; paste a screenshot instead".into())
}

#[cfg(not(target_os = "linux"))]
pub fn capture_png() -> Result<Vec<u8>, String> {
    let monitors = xcap::Monitor::all().map_err(|e| e.to_string())?;
    let m = monitors.iter().find(|m| m.is_primary().unwrap_or(false)).or(monitors.first()).ok_or("no monitor")?;
    let img = m.capture_image().map_err(|e| e.to_string())?;
    let mut out = Vec::new();
    {
        let mut enc = png::Encoder::new(&mut out, img.width(), img.height());
        enc.set_color(png::ColorType::Rgba);
        enc.set_depth(png::BitDepth::Eight);
        enc.set_compression(png::Compression::Fast);
        let mut w = enc.write_header().map_err(|e| e.to_string())?;
        w.write_image_data(img.as_raw()).map_err(|e| e.to_string())?;
    }
    Ok(out)
}

async fn screenshot(State(st): State<Arc<AppState>>) -> Response {
    // A capture made by the global hotkey waits here; otherwise take one now.
    if let Some(png) = st.last_shot.lock().unwrap().take() {
        return ([(header::CONTENT_TYPE, "image/png")], png).into_response();
    }
    match blocking(capture_png).await {
        Ok(Ok(png)) => ([(header::CONTENT_TYPE, "image/png")], png).into_response(),
        Ok(Err(e)) | Err((_, e)) => (StatusCode::INTERNAL_SERVER_ERROR, e).into_response(),
    }
}

async fn clip_get(State(st): State<Arc<AppState>>) -> Res {
    let c = st.native.clipboard.lock().unwrap();
    Ok(Json(json!({ "enabled": c.enabled, "items": c.items.iter().rev().map(|(t, s)| json!({ "t": t, "text": s })).collect::<Vec<_>>() })))
}

#[derive(Deserialize)]
struct ClipSet {
    text: String,
}
async fn clip_set(Json(r): Json<ClipSet>) -> Res {
    blocking(move || arboard::Clipboard::new().and_then(|mut c| c.set_text(r.text)).map_err(err)).await??;
    Ok(Json(json!({ "ok": true })))
}

#[derive(Deserialize)]
struct ClipSettings {
    enabled: Option<bool>,
    #[serde(default)]
    clear: bool,
    #[serde(default)]
    remove: Option<u64>,
}
async fn clip_settings(State(st): State<Arc<AppState>>, Json(r): Json<ClipSettings>) -> Res {
    let mut c = st.native.clipboard.lock().unwrap();
    if let Some(e) = r.enabled {
        c.enabled = e;
        let _ = st.kv.set("clipboard-enabled", &e.to_string());
    }
    if r.clear {
        c.items.clear();
    }
    if let Some(t) = r.remove {
        c.items.retain(|(ts, _)| *ts != t);
    }
    Ok(Json(json!({ "enabled": c.enabled })))
}

/// Background watcher; only records while the user has the feature switched on. Kept in memory only.
pub fn spawn_clipboard_watcher(st: Arc<AppState>) {
    std::thread::spawn(move || {
        let mut last = String::new();
        loop {
            std::thread::sleep(Duration::from_millis(900));
            if !st.native.clipboard.lock().unwrap().enabled {
                continue;
            }
            let Ok(text) = arboard::Clipboard::new().and_then(|mut c| c.get_text()) else { continue };
            if text.is_empty() || text == last || text.len() > 100_000 {
                continue;
            }
            last = text.clone();
            let mut c = st.native.clipboard.lock().unwrap();
            c.items.retain(|(_, s)| *s != text);
            let ts = std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).map(|d| d.as_millis() as u64).unwrap_or(0);
            c.items.push((ts, text));
            if c.items.len() > 100 {
                c.items.remove(0);
            }
        }
    });
}

/* ── power ───────────────────────────────────────────────── */

async fn awake_get(State(st): State<Arc<AppState>>) -> Res {
    Ok(Json(json!({ "on": st.native.awake.lock().unwrap().is_some() })))
}

#[derive(Deserialize)]
struct AwakeReq {
    on: bool,
    #[serde(default)]
    display: bool,
}
async fn awake_set(State(st): State<Arc<AppState>>, Json(r): Json<AwakeReq>) -> Res {
    let mut a = st.native.awake.lock().unwrap();
    *a = None;
    if r.on {
        *a = Some(keepawake::Builder::default().display(r.display).idle(true).sleep(true).reason("toolbox keep-awake").app_name("toolbox").app_reverse_domain("app.toolbox").create().map_err(err)?);
    }
    Ok(Json(json!({ "on": a.is_some() })))
}

#[derive(Deserialize)]
struct ShutdownReq {
    action: String,
    #[serde(default)]
    seconds: u64,
}
async fn shutdown(Json(r): Json<ShutdownReq>) -> Res {
    let secs = r.seconds.min(7 * 86400).to_string();
    let res = if cfg!(windows) {
        match r.action.as_str() {
            "shutdown" => run("shutdown", &["/s", "/t", &secs]),
            "restart" => run("shutdown", &["/r", "/t", &secs]),
            "hibernate" => run("shutdown", &["/h"]),
            "cancel" => run("shutdown", &["/a"]),
            _ => return Err(bad("unknown action")),
        }
    } else {
        let mins = format!("+{}", (r.seconds / 60).max(1));
        match r.action.as_str() {
            "shutdown" => run("shutdown", &["-h", &mins]),
            "restart" => run("shutdown", &["-r", &mins]),
            "cancel" => run("shutdown", &["-c"]),
            _ => return Err(bad("unknown action")),
        }
    };
    Ok(Json(json!({ "output": res.map_err(err)? })))
}

/* ── local static server ─────────────────────────────────── */

#[derive(Deserialize)]
struct StaticReq {
    path: String,
    port: u16,
    #[serde(default)]
    lan: bool,
}
async fn static_start(State(st): State<Arc<AppState>>, Json(r): Json<StaticReq>) -> Res {
    let dir = PathBuf::from(&r.path);
    if !dir.is_dir() {
        return Err(bad("not a folder"));
    }
    let bind: IpAddr = if r.lan { local_ip_address::local_ip().map_err(err)? } else { IpAddr::from([127, 0, 0, 1]) };
    let listener = tokio::net::TcpListener::bind((bind, r.port)).await.map_err(|e| bad(&e.to_string()))?;
    let port = listener.local_addr().map_err(err)?.port();
    let (tx, rx) = oneshot::channel::<()>();
    let svc = tower_http::services::ServeDir::new(&dir).append_index_html_on_directories(true);
    let app = Router::new().fallback_service(svc);
    tauri::async_runtime::spawn(async move {
        let _ = axum::serve(listener, app).with_graceful_shutdown(async { let _ = rx.await; }).await;
    });
    st.native.servers.lock().unwrap().insert(port, (dir, tx));
    Ok(Json(json!({ "url": format!("http://{bind}:{port}/"), "port": port })))
}

async fn static_list(State(st): State<Arc<AppState>>) -> Res {
    let s = st.native.servers.lock().unwrap();
    Ok(Json(json!(s.iter().map(|(p, (d, _))| json!({ "port": p, "path": d.to_string_lossy() })).collect::<Vec<_>>())))
}

#[derive(Deserialize)]
struct StopReq {
    port: u16,
}
async fn static_stop(State(st): State<Arc<AppState>>, Json(r): Json<StopReq>) -> Res {
    if let Some((_, tx)) = st.native.servers.lock().unwrap().remove(&r.port) {
        let _ = tx.send(());
    }
    Ok(Json(json!({ "ok": true })))
}

/* ── environment, battery, speech, currency ─────────────── */

async fn env() -> Res {
    let vars: Vec<Value> = std::env::vars_os().map(|(k, v)| json!({ "key": k.to_string_lossy(), "value": v.to_string_lossy() })).collect();
    let sep = if cfg!(windows) { ';' } else { ':' };
    let path = std::env::var_os("PATH").unwrap_or_default().to_string_lossy().into_owned();
    let mut seen = std::collections::HashSet::new();
    let entries: Vec<Value> = path
        .split(sep)
        .filter(|s| !s.is_empty())
        .map(|p| {
            let key = if cfg!(windows) { p.to_lowercase().trim_end_matches('\\').to_string() } else { p.trim_end_matches('/').to_string() };
            json!({ "path": p, "exists": FsPath::new(p).is_dir(), "duplicate": !seen.insert(key) })
        })
        .collect();
    Ok(Json(json!({ "vars": vars, "path": entries })))
}

async fn battery() -> Res {
    blocking(|| {
        let m = starship_battery::Manager::new().map_err(err)?;
        let mut out = Vec::new();
        for b in m.batteries().map_err(err)?.flatten() {
            use starship_battery::units::{energy::watt_hour, power::watt, ratio::percent};
            out.push(json!({
                "vendor": b.vendor(),
                "model": b.model(),
                "state": format!("{:?}", b.state()),
                "charge": b.state_of_charge().get::<percent>(),
                "health": b.state_of_health().get::<percent>(),
                "energyFull": b.energy_full().get::<watt_hour>(),
                "energyDesign": b.energy_full_design().get::<watt_hour>(),
                "rate": b.energy_rate().get::<watt>(),
                "cycles": b.cycle_count(),
                "toEmpty": b.time_to_empty().map(|t| t.value),
                "toFull": b.time_to_full().map(|t| t.value),
            }));
        }
        Ok(json!(out))
    })
    .await?
    .map(Json)
}

fn ps_escape(s: &str) -> String {
    s.replace('\'', "''")
}

async fn voices() -> Res {
    if !cfg!(windows) {
        return Ok(Json(json!([])));
    }
    let out = blocking(|| powershell("Add-Type -AssemblyName System.Speech; (New-Object System.Speech.Synthesis.SpeechSynthesizer).GetInstalledVoices() | ForEach-Object { $_.VoiceInfo.Name + '|' + $_.VoiceInfo.Culture }")).await?.map_err(err)?;
    Ok(Json(json!(out.lines().filter_map(|l| l.split_once('|')).map(|(n, c)| json!({ "name": n.trim(), "lang": c.trim() })).collect::<Vec<_>>())))
}

#[derive(Deserialize)]
struct TtsReq {
    text: String,
    voice: Option<String>,
    #[serde(default)]
    rate: i32,
}
/// Speak to a WAV file with the Windows speech engine (browser speech can't be recorded).
async fn tts(State(st): State<Arc<AppState>>, Json(r): Json<TtsReq>) -> Response {
    if !cfg!(windows) {
        return (StatusCode::NOT_IMPLEMENTED, "only on Windows").into_response();
    }
    let dir = st.data_dir.join("tmp");
    let _ = std::fs::create_dir_all(&dir);
    let wav = dir.join(format!("tts-{}.wav", crate::server::new_token()));
    let txt = dir.join(format!("tts-{}.txt", crate::server::new_token()));
    if std::fs::write(&txt, r.text.as_bytes()).is_err() {
        return StatusCode::INTERNAL_SERVER_ERROR.into_response();
    }
    let voice = r.voice.map(|v| format!("$s.SelectVoice('{}');", ps_escape(&v))).unwrap_or_default();
    let script = format!(
        "Add-Type -AssemblyName System.Speech; $s = New-Object System.Speech.Synthesis.SpeechSynthesizer; {voice} $s.Rate = {}; $s.SetOutputToWaveFile('{}'); $s.Speak([IO.File]::ReadAllText('{}', [Text.Encoding]::UTF8)); $s.Dispose()",
        r.rate.clamp(-10, 10),
        ps_escape(&wav.to_string_lossy()),
        ps_escape(&txt.to_string_lossy())
    );
    let res = blocking(move || powershell(&script)).await;
    let bytes = std::fs::read(&wav);
    let _ = std::fs::remove_file(&wav);
    let _ = std::fs::remove_file(&txt);
    match (res, bytes) {
        (Ok(_), Ok(b)) => ([(header::CONTENT_TYPE, "audio/wav")], b).into_response(),
        _ => (StatusCode::INTERNAL_SERVER_ERROR, "speech failed").into_response(),
    }
}

/// Central Bank of Turkey daily rates (opt-in network call made only when the user asks).
async fn tcmb() -> Response {
    let res = async {
        let c = reqwest::Client::builder().timeout(Duration::from_secs(15)).build()?;
        c.get("https://www.tcmb.gov.tr/kurlar/today.xml").send().await?.error_for_status()?.bytes().await
    }
    .await;
    match res {
        Ok(b) => ([(header::CONTENT_TYPE, "application/xml")], Bytes::from(b.to_vec())).into_response(),
        Err(e) => (StatusCode::BAD_GATEWAY, e.to_string()).into_response(),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn host_validation() {
        assert!(safe_host("example.com").is_ok());
        assert!(safe_host("192.168.1.1").is_ok());
        assert!(safe_host("::1").is_ok());
        assert!(safe_host("a.com & calc").is_err());
        assert!(safe_host("-n 5").is_err());
        assert!(safe_host("").is_err());
    }
}
