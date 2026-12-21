//! LAN File Drop: the one native feature reachable from other devices (still behind the session
//! token). Phones upload into Downloads/toolbox-drop; this PC can offer files for download.

use std::{
    collections::HashMap,
    net::SocketAddr,
    path::PathBuf,
    sync::{Arc, LazyLock, Mutex},
};

use axum::{
    body::Body,
    extract::{ConnectInfo, DefaultBodyLimit, Path, Query},
    http::{header, StatusCode},
    response::{IntoResponse, Response},
    routing::{get, post},
    Json, Router,
};
use futures_util::StreamExt;
use serde::Deserialize;
use serde_json::json;
use tokio::io::AsyncWriteExt;

use crate::server::AppState;

/// Offered files; a removed slot stays `None` so ids already on a phone screen stay valid.
static SHARED: Mutex<Vec<Option<PathBuf>>> = Mutex::new(Vec::new());

/// Text thread shared between this PC and phones (links, codes, notes): newest last, max 100.
#[derive(Clone, serde::Serialize)]
struct Note {
    id: u64,
    text: String,
    from: String,
    at: u64,
}
static NOTES: Mutex<Vec<Note>> = Mutex::new(Vec::new());
static NOTE_SEQ: std::sync::atomic::AtomicU64 = std::sync::atomic::AtomicU64::new(1);

/// Phones seen recently (by IP), so the PC can show who is connected.
static DEVICES: LazyLock<Mutex<HashMap<String, (String, u64)>>> = LazyLock::new(Default::default);

fn now_ms() -> u64 {
    std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).map(|d| d.as_millis() as u64).unwrap_or(0)
}

/// Short device name from a user agent: "iPhone", "Android · Samsung", "Windows"…
fn device_name(ua: &str) -> String {
    let l = ua.to_lowercase();
    if l.contains("iphone") {
        "iPhone".into()
    } else if l.contains("ipad") {
        "iPad".into()
    } else if l.contains("android") {
        // "(Linux; Android 14; SM-S918B Build/…)": the part after the Android version is the model;
        // Chrome's reduced UA sends "K" there instead
        let inner = ua.split_once('(').and_then(|(_, r)| r.split_once(')')).map(|(i, _)| i).unwrap_or("");
        let parts: Vec<&str> = inner.split(';').map(str::trim).collect();
        let model = parts.iter().position(|p| p.starts_with("Android")).and_then(|i| parts.get(i + 1)).map(|m| m.split(" Build/").next().unwrap_or(m).trim());
        match model {
            Some(m) if m.len() > 1 && m != "wv" => format!("Android · {m}"),
            _ => "Android".into(),
        }
    } else if l.contains("windows") {
        "Windows".into()
    } else if l.contains("mac os") {
        "Mac".into()
    } else {
        "Device".into()
    }
}

pub fn inbox() -> PathBuf {
    dirs::download_dir().unwrap_or_else(std::env::temp_dir).join("toolbox-drop")
}

pub fn router() -> Router<Arc<AppState>> {
    Router::new()
        .route("/files", get(files))
        .route("/upload", post(upload).layer(DefaultBodyLimit::disable()))
        .route("/download/{id}", get(download))
        .route("/share", post(share))
        .route("/open-inbox", post(open_inbox))
        .route("/unshare", post(unshare))
        .route("/note", post(add_note))
        .route("/note/delete", post(delete_note))
        .route("/received/{name}", get(received_file))
        .route("/revoke", post(revoke))
}

/// Keep only a plain file name: no separators, no reserved Windows names, no leading dots.
pub fn sanitize(name: &str) -> String {
    let base = name.rsplit(['/', '\\']).next().unwrap_or("");
    let mut s: String = base.chars().map(|c| if c.is_control() || "<>:\"|?*".contains(c) { '_' } else { c }).collect();
    s = s.trim().trim_start_matches('.').trim_end_matches(['.', ' ']).to_string();
    let stem = s.split('.').next().unwrap_or("").to_ascii_uppercase();
    if s.is_empty() || ["CON", "PRN", "AUX", "NUL", "COM1", "COM2", "COM3", "LPT1", "LPT2"].contains(&stem.as_str()) {
        s = format!("file-{s}");
    }
    s.chars().take(180).collect()
}

fn unique(dir: &std::path::Path, name: &str) -> PathBuf {
    let p = dir.join(name);
    if !p.exists() {
        return p;
    }
    let (stem, ext) = match name.rsplit_once('.') {
        Some((s, e)) => (s.to_string(), format!(".{e}")),
        None => (name.to_string(), String::new()),
    };
    (2..).map(|i| dir.join(format!("{stem} ({i}){ext}"))).find(|p| !p.exists()).unwrap()
}

async fn files(ConnectInfo(peer): ConnectInfo<SocketAddr>, headers: axum::http::HeaderMap) -> Json<serde_json::Value> {
    if !peer.ip().is_loopback() {
        let ua = headers.get(header::USER_AGENT).and_then(|v| v.to_str().ok()).unwrap_or("");
        DEVICES.lock().unwrap().insert(peer.ip().to_string(), (device_name(ua), now_ms()));
    }
    let shared: Vec<_> = SHARED
        .lock()
        .unwrap()
        .iter()
        .enumerate()
        .filter_map(|(i, p)| p.as_ref().filter(|p| p.is_file()).map(|p| (i, p)))
        .map(|(i, p)| json!({ "id": i, "name": p.file_name().map(|n| n.to_string_lossy().into_owned()), "size": p.metadata().map(|m| m.len()).unwrap_or(0) }))
        .collect();
    let mut received = Vec::new();
    if let Ok(rd) = std::fs::read_dir(inbox()) {
        for e in rd.flatten() {
            if let Ok(m) = e.metadata() {
                if m.is_file() {
                    received.push(json!({ "name": e.file_name().to_string_lossy(), "size": m.len(), "modified": m.modified().ok().and_then(|t| t.duration_since(std::time::UNIX_EPOCH).ok()).map(|d| d.as_millis() as u64) }));
                }
            }
        }
    }
    received.sort_by_key(|v| std::cmp::Reverse(v["modified"].as_u64().unwrap_or(0)));
    let cutoff = now_ms().saturating_sub(10_000);
    let devices: Vec<_> = DEVICES.lock().unwrap().iter().filter(|(_, d)| d.1 > cutoff).map(|(ip, d)| json!({ "ip": ip, "name": d.0 })).collect();
    let notes = NOTES.lock().unwrap().clone();
    Json(json!({ "shared": shared, "received": received, "inbox": inbox().to_string_lossy(), "notes": notes, "devices": devices, "you": peer.ip().to_string() }))
}

#[derive(Deserialize)]
struct UploadQ {
    name: String,
    /// "phone": a file dropped on this PC's page, offered to phones (kept in the outbox folder)
    #[serde(default)]
    to: String,
}
async fn upload(ConnectInfo(peer): ConnectInfo<SocketAddr>, Query(q): Query<UploadQ>, body: Body) -> Response {
    let outgoing = q.to == "phone" && peer.ip().is_loopback();
    let dir = if outgoing { inbox().join("outbox") } else { inbox() };
    if tokio::fs::create_dir_all(&dir).await.is_err() {
        return StatusCode::INTERNAL_SERVER_ERROR.into_response();
    }
    let path = unique(&dir, &sanitize(&q.name));
    let part = path.with_extension("part");
    let Ok(mut f) = tokio::fs::File::create(&part).await else { return StatusCode::INTERNAL_SERVER_ERROR.into_response() };
    let mut stream = body.into_data_stream();
    let mut total = 0u64;
    while let Some(chunk) = stream.next().await {
        let Ok(chunk) = chunk else {
            let _ = tokio::fs::remove_file(&part).await;
            return StatusCode::BAD_REQUEST.into_response();
        };
        total += chunk.len() as u64;
        if f.write_all(&chunk).await.is_err() {
            let _ = tokio::fs::remove_file(&part).await;
            return StatusCode::INSUFFICIENT_STORAGE.into_response();
        }
    }
    let _ = f.flush().await;
    drop(f);
    if tokio::fs::rename(&part, &path).await.is_err() {
        return StatusCode::INTERNAL_SERVER_ERROR.into_response();
    }
    if outgoing {
        SHARED.lock().unwrap().push(Some(path.clone()));
    }
    Json(json!({ "name": path.file_name().map(|n| n.to_string_lossy().into_owned()), "size": total })).into_response()
}

async fn download(Path(id): Path<usize>) -> Response {
    let Some(p) = SHARED.lock().unwrap().get(id).cloned().flatten() else { return StatusCode::NOT_FOUND.into_response() };
    let Ok(f) = tokio::fs::File::open(&p).await else { return StatusCode::NOT_FOUND.into_response() };
    let len = f.metadata().await.map(|m| m.len()).unwrap_or(0);
    let name = p.file_name().map(|n| n.to_string_lossy().into_owned()).unwrap_or_default();
    let body = Body::from_stream(tokio_util::io::ReaderStream::new(f));
    (
        [
            (header::CONTENT_TYPE, mime_guess::from_path(&p).first_or_octet_stream().to_string()),
            (header::CONTENT_LENGTH, len.to_string()),
            (header::CONTENT_DISPOSITION, format!("attachment; filename*=UTF-8''{}", urlencode(&name))),
        ],
        body,
    )
        .into_response()
}

fn urlencode(s: &str) -> String {
    s.bytes().map(|b| if b.is_ascii_alphanumeric() || b"-._~".contains(&b) { (b as char).to_string() } else { format!("%{b:02X}") }).collect()
}

#[derive(Deserialize)]
struct ShareReq {
    paths: Vec<String>,
    #[serde(default)]
    replace: bool,
}
/// Only this PC decides what is offered for download.
async fn share(ConnectInfo(peer): ConnectInfo<SocketAddr>, Json(r): Json<ShareReq>) -> StatusCode {
    if !peer.ip().is_loopback() {
        return StatusCode::FORBIDDEN;
    }
    let mut s = SHARED.lock().unwrap();
    if r.replace {
        s.clear();
    }
    for p in r.paths.into_iter().map(PathBuf::from).filter(|p| p.is_file()) {
        if !s.iter().any(|x| x.as_ref() == Some(&p)) {
            s.push(Some(p));
        }
    }
    StatusCode::NO_CONTENT
}

async fn open_inbox(ConnectInfo(peer): ConnectInfo<SocketAddr>) -> StatusCode {
    if !peer.ip().is_loopback() {
        return StatusCode::FORBIDDEN;
    }
    let dir = inbox();
    let _ = std::fs::create_dir_all(&dir);
    let _ = webbrowser::open(&dir.to_string_lossy());
    StatusCode::NO_CONTENT
}


#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn names_are_sanitised() {
        assert_eq!(sanitize("../../etc/passwd"), "passwd");
        assert_eq!(sanitize("C:\\Windows\\evil.exe"), "evil.exe");
        assert_eq!(sanitize("fo<o>.txt"), "fo_o_.txt");
        assert_eq!(sanitize(".hidden"), "hidden");
        assert_eq!(sanitize("CON.txt"), "file-CON.txt");
        assert_eq!(sanitize("tatil fotoğrafı.jpg"), "tatil fotoğrafı.jpg");
    }
}

#[derive(Deserialize)]
struct IdReq {
    id: u64,
}

async fn unshare(ConnectInfo(peer): ConnectInfo<SocketAddr>, Json(r): Json<IdReq>) -> StatusCode {
    if !peer.ip().is_loopback() {
        return StatusCode::FORBIDDEN;
    }
    if let Some(slot) = SHARED.lock().unwrap().get_mut(r.id as usize) {
        *slot = None;
    }
    StatusCode::NO_CONTENT
}

#[derive(Deserialize)]
struct NoteReq {
    text: String,
}

async fn add_note(ConnectInfo(peer): ConnectInfo<SocketAddr>, headers: axum::http::HeaderMap, Json(r): Json<NoteReq>) -> StatusCode {
    let text: String = r.text.chars().take(20_000).collect();
    if text.trim().is_empty() {
        return StatusCode::BAD_REQUEST;
    }
    let from = if peer.ip().is_loopback() {
        "pc".to_string()
    } else {
        device_name(headers.get(header::USER_AGENT).and_then(|v| v.to_str().ok()).unwrap_or(""))
    };
    let mut n = NOTES.lock().unwrap();
    n.push(Note { id: NOTE_SEQ.fetch_add(1, std::sync::atomic::Ordering::Relaxed), text, from, at: now_ms() });
    let len = n.len();
    if len > 100 {
        n.drain(..len - 100);
    }
    StatusCode::NO_CONTENT
}

async fn delete_note(Json(r): Json<IdReq>) -> StatusCode {
    NOTES.lock().unwrap().retain(|n| n.id != r.id);
    StatusCode::NO_CONTENT
}

/// A file a phone sent, for previews and for fetching it on another device.
async fn received_file(Path(name): Path<String>) -> Response {
    let clean = sanitize(&name);
    if clean != name {
        return StatusCode::BAD_REQUEST.into_response();
    }
    let p = inbox().join(&clean);
    match tokio::fs::read(&p).await {
        Ok(b) => ([(header::CONTENT_TYPE, mime_guess::from_path(&p).first_or_octet_stream().to_string()), (header::CACHE_CONTROL, "max-age=3600".to_string())], b).into_response(),
        Err(_) => StatusCode::NOT_FOUND.into_response(),
    }
}

/// Sign out every paired device: a new session key is used from the next launch.
async fn revoke(axum::extract::State(st): axum::extract::State<Arc<AppState>>, ConnectInfo(peer): ConnectInfo<SocketAddr>) -> StatusCode {
    if !peer.ip().is_loopback() {
        return StatusCode::FORBIDDEN;
    }
    let t = crate::server::new_token();
    match st.kv.set("session-token", &serde_json::to_string(&t).unwrap_or_default()) {
        Ok(_) => StatusCode::NO_CONTENT,
        Err(_) => StatusCode::INTERNAL_SERVER_ERROR,
    }
}

#[cfg(test)]
mod device_tests {
    use super::device_name;
    #[test]
    fn names_devices() {
        assert_eq!(device_name("Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)"), "iPhone");
        assert_eq!(device_name("Mozilla/5.0 (Linux; Android 14; SM-S918B Build/UP1A) AppleWebKit"), "Android · SM-S918B");
        assert_eq!(device_name("Mozilla/5.0 (Linux; Android 14; K) AppleWebKit/537.36"), "Android");
    }
}
