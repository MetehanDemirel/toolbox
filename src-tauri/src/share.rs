//! Shared folders: this PC picks folders to share on the local network, each read-only or
//! read & write. Members browse, preview, download (with ranges, so video streams) and, where
//! allowed, upload, create folders, rename and delete.
//!
//! GET    /api/share                       → shared folders
//! POST   /api/share/add {path,name,write} → share a folder (this PC only)
//! POST   /api/share/remove {id}           → stop sharing (this PC only)
//! GET    /api/share/{id}/list?path=       → entries of a folder
//! GET    /api/share/{id}/file?path=       → download / stream a file
//! POST   /api/share/{id}/upload?path=&name= → upload into a folder (write shares)
//! POST   /api/share/{id}/op {op,path,to}  → mkdir | rename | delete (write shares)

use std::{
    net::SocketAddr,
    path::{Path as FsPath, PathBuf},
    sync::Arc,
};

use axum::{
    body::Body,
    extract::{ConnectInfo, DefaultBodyLimit, Path, Query, State},
    http::{header, HeaderMap, StatusCode},
    response::{IntoResponse, Response},
    routing::{get, post},
    Json, Router,
};
use futures_util::StreamExt;
use serde::{Deserialize, Serialize};
use serde_json::json;
use tokio::io::{AsyncReadExt, AsyncSeekExt, AsyncWriteExt};

use crate::server::AppState;

pub fn router() -> Router<Arc<AppState>> {
    Router::new()
        .route("/", get(list_shares))
        .route("/add", post(add))
        .route("/remove", post(remove))
        .route("/{id}/list", get(list_dir))
        .route("/{id}/file", get(file))
        .route("/{id}/upload", post(upload).layer(DefaultBodyLimit::disable()))
        .route("/{id}/op", post(op))
}

#[derive(Serialize, Deserialize, Clone)]
struct Share {
    id: String,
    name: String,
    path: String,
    write: bool,
}

fn shares(st: &AppState) -> Vec<Share> {
    st.kv.get("shares").and_then(|s| serde_json::from_str(&s).ok()).unwrap_or_default()
}
fn save(st: &AppState, v: &[Share]) {
    let _ = st.kv.set("shares", &serde_json::to_string(v).unwrap_or_default());
}

/// Resolve `rel` inside the share root; refuses anything that escapes it (.., links, absolute).
pub fn resolve(root: &FsPath, rel: &str) -> Option<PathBuf> {
    let mut p = root.to_path_buf();
    for part in rel.split(['/', '\\']).filter(|s| !s.is_empty() && *s != ".") {
        if part == ".." || part.contains(':') {
            return None;
        }
        p.push(part);
    }
    let root_c = dunce_canon(root)?;
    // the target may not exist yet (upload/mkdir): check its parent instead
    let check = if p.exists() { dunce_canon(&p)? } else { dunce_canon(p.parent()?)?.join(p.file_name()?) };
    check.starts_with(&root_c).then_some(p)
}

fn dunce_canon(p: &FsPath) -> Option<PathBuf> {
    let c = std::fs::canonicalize(p).ok()?;
    // strip Windows' \\?\ prefix so starts_with comparisons line up
    let s = c.to_string_lossy();
    Some(PathBuf::from(s.strip_prefix(r"\\?\").unwrap_or(&s).to_string()))
}

fn find(st: &AppState, id: &str) -> Option<Share> {
    shares(st).into_iter().find(|s| s.id == id)
}

async fn list_shares(State(st): State<Arc<AppState>>, ConnectInfo(peer): ConnectInfo<SocketAddr>) -> Json<serde_json::Value> {
    let local = peer.ip().is_loopback();
    // other devices don't need to see where the folder lives on disk
    Json(json!(shares(&st).into_iter().map(|s| json!({ "id": s.id, "name": s.name, "write": s.write, "path": if local { s.path } else { String::new() } })).collect::<Vec<_>>()))
}

#[derive(Deserialize)]
struct AddReq {
    path: String,
    name: Option<String>,
    write: bool,
}

async fn add(State(st): State<Arc<AppState>>, ConnectInfo(peer): ConnectInfo<SocketAddr>, Json(r): Json<AddReq>) -> Response {
    if !peer.ip().is_loopback() {
        return StatusCode::FORBIDDEN.into_response();
    }
    let p = PathBuf::from(&r.path);
    if !p.is_dir() {
        return (StatusCode::BAD_REQUEST, "not a folder").into_response();
    }
    let mut v = shares(&st);
    let id = format!("s{:x}", std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).map(|d| d.as_millis()).unwrap_or(0));
    let name = r.name.filter(|n| !n.trim().is_empty()).unwrap_or_else(|| p.file_name().map(|n| n.to_string_lossy().into_owned()).unwrap_or_else(|| r.path.clone()));
    v.push(Share { id, name, path: r.path, write: r.write });
    save(&st, &v);
    StatusCode::NO_CONTENT.into_response()
}

#[derive(Deserialize)]
struct IdReq {
    id: String,
    #[serde(default)]
    write: Option<bool>,
}

async fn remove(State(st): State<Arc<AppState>>, ConnectInfo(peer): ConnectInfo<SocketAddr>, Json(r): Json<IdReq>) -> StatusCode {
    if !peer.ip().is_loopback() {
        return StatusCode::FORBIDDEN;
    }
    let mut v = shares(&st);
    if let Some(w) = r.write {
        // same endpoint toggles write access when `write` is given
        for s in v.iter_mut().filter(|s| s.id == r.id) {
            s.write = w;
        }
    } else {
        v.retain(|s| s.id != r.id);
    }
    save(&st, &v);
    StatusCode::NO_CONTENT
}

#[derive(Deserialize)]
struct PathQ {
    #[serde(default)]
    path: String,
    #[serde(default)]
    name: String,
}

async fn list_dir(State(st): State<Arc<AppState>>, Path(id): Path<String>, Query(q): Query<PathQ>) -> Response {
    let Some(s) = find(&st, &id) else { return StatusCode::NOT_FOUND.into_response() };
    let Some(dir) = resolve(FsPath::new(&s.path), &q.path) else { return StatusCode::FORBIDDEN.into_response() };
    let Ok(mut rd) = tokio::fs::read_dir(&dir).await else { return StatusCode::NOT_FOUND.into_response() };
    let mut out = vec![];
    while let Ok(Some(e)) = rd.next_entry().await {
        let Ok(m) = e.metadata().await else { continue };
        let name = e.file_name().to_string_lossy().into_owned();
        if name.starts_with('.') || name.eq_ignore_ascii_case("desktop.ini") || name.eq_ignore_ascii_case("thumbs.db") {
            continue;
        }
        out.push(json!({
            "name": name,
            "dir": m.is_dir(),
            "size": if m.is_dir() { 0 } else { m.len() },
            "modified": m.modified().ok().and_then(|t| t.duration_since(std::time::UNIX_EPOCH).ok()).map(|d| d.as_millis() as u64),
        }));
    }
    out.sort_by(|a, b| b["dir"].as_bool().cmp(&a["dir"].as_bool()).then_with(|| a["name"].as_str().unwrap_or("").to_lowercase().cmp(&b["name"].as_str().unwrap_or("").to_lowercase())));
    Json(json!({ "share": s.name, "write": s.write, "entries": out })).into_response()
}

async fn file(State(st): State<Arc<AppState>>, Path(id): Path<String>, Query(q): Query<PathQ>, headers: HeaderMap) -> Response {
    let Some(s) = find(&st, &id) else { return StatusCode::NOT_FOUND.into_response() };
    let Some(p) = resolve(FsPath::new(&s.path), &q.path).filter(|p| p.is_file()) else { return StatusCode::NOT_FOUND.into_response() };
    let Ok(mut f) = tokio::fs::File::open(&p).await else { return StatusCode::NOT_FOUND.into_response() };
    let len = f.metadata().await.map(|m| m.len()).unwrap_or(0);
    let mime = mime_guess::from_path(&p).first_or_octet_stream().to_string();
    let name = p.file_name().map(|n| n.to_string_lossy().into_owned()).unwrap_or_default();
    let disp = format!("inline; filename*=UTF-8''{}", name.bytes().map(|b| if b.is_ascii_alphanumeric() || b"-._".contains(&b) { (b as char).to_string() } else { format!("%{b:02X}") }).collect::<String>());
    // byte ranges let videos and audio stream and seek
    if let Some((a, b)) = headers.get(header::RANGE).and_then(|v| v.to_str().ok()).and_then(|r| parse_range(r, len)) {
        if f.seek(std::io::SeekFrom::Start(a)).await.is_err() {
            return StatusCode::RANGE_NOT_SATISFIABLE.into_response();
        }
        let body = Body::from_stream(tokio_util::io::ReaderStream::new(f.take(b - a + 1)));
        return Response::builder()
            .status(StatusCode::PARTIAL_CONTENT)
            .header(header::CONTENT_TYPE, mime)
            .header(header::CONTENT_LENGTH, b - a + 1)
            .header(header::CONTENT_RANGE, format!("bytes {a}-{b}/{len}"))
            .header(header::ACCEPT_RANGES, "bytes")
            .header(header::CONTENT_DISPOSITION, disp)
            .body(body)
            .unwrap();
    }
    Response::builder()
        .header(header::CONTENT_TYPE, mime)
        .header(header::CONTENT_LENGTH, len)
        .header(header::ACCEPT_RANGES, "bytes")
        .header(header::CONTENT_DISPOSITION, disp)
        .body(Body::from_stream(tokio_util::io::ReaderStream::new(f)))
        .unwrap()
}

/// "bytes=a-b", "bytes=a-", "bytes=-n" → inclusive range within len.
pub fn parse_range(r: &str, len: u64) -> Option<(u64, u64)> {
    let spec = r.strip_prefix("bytes=")?.split(',').next()?.trim();
    let (a, b) = spec.split_once('-')?;
    if len == 0 {
        return None;
    }
    let (start, end) = if a.is_empty() {
        let n: u64 = b.parse().ok()?;
        (len.saturating_sub(n), len - 1)
    } else {
        let s: u64 = a.parse().ok()?;
        let e: u64 = if b.is_empty() { len - 1 } else { b.parse::<u64>().ok()?.min(len - 1) };
        (s, e)
    };
    (start <= end && start < len).then_some((start, end))
}

async fn upload(State(st): State<Arc<AppState>>, Path(id): Path<String>, Query(q): Query<PathQ>, body: Body) -> Response {
    let Some(s) = find(&st, &id).filter(|s| s.write) else { return StatusCode::FORBIDDEN.into_response() };
    let name = crate::drop::sanitize(&q.name);
    let Some(dir) = resolve(FsPath::new(&s.path), &q.path).filter(|d| d.is_dir()) else { return StatusCode::FORBIDDEN.into_response() };
    let mut target = dir.join(&name);
    let mut n = 1;
    while target.exists() {
        n += 1;
        let (stem, ext) = name.rsplit_once('.').map(|(a, b)| (a.to_string(), format!(".{b}"))).unwrap_or((name.clone(), String::new()));
        target = dir.join(format!("{stem} ({n}){ext}"));
    }
    let part = target.with_extension("toolbox-part");
    let Ok(mut f) = tokio::fs::File::create(&part).await else { return StatusCode::INTERNAL_SERVER_ERROR.into_response() };
    let mut stream = body.into_data_stream();
    while let Some(chunk) = stream.next().await {
        let ok = match chunk {
            Ok(c) => f.write_all(&c).await.is_ok(),
            Err(_) => false,
        };
        if !ok {
            let _ = tokio::fs::remove_file(&part).await;
            return StatusCode::BAD_REQUEST.into_response();
        }
    }
    let _ = f.flush().await;
    drop(f);
    if tokio::fs::rename(&part, &target).await.is_err() {
        return StatusCode::INTERNAL_SERVER_ERROR.into_response();
    }
    Json(json!({ "name": target.file_name().map(|n| n.to_string_lossy().into_owned()) })).into_response()
}

#[derive(Deserialize)]
struct OpReq {
    op: String,
    path: String,
    #[serde(default)]
    to: String,
}

async fn op(State(st): State<Arc<AppState>>, Path(id): Path<String>, Json(r): Json<OpReq>) -> StatusCode {
    let Some(s) = find(&st, &id).filter(|s| s.write) else { return StatusCode::FORBIDDEN };
    let root = FsPath::new(&s.path);
    let Some(p) = resolve(root, &r.path) else { return StatusCode::FORBIDDEN };
    if p == root {
        return StatusCode::FORBIDDEN;
    }
    let res = match r.op.as_str() {
        "mkdir" => tokio::fs::create_dir_all(&p).await,
        "rename" => {
            let to = crate::drop::sanitize(&r.to);
            match p.parent() {
                Some(parent) if !to.is_empty() => tokio::fs::rename(&p, parent.join(to)).await,
                _ => return StatusCode::BAD_REQUEST,
            }
        }
        // to the recycle bin, so a mistake from another device can be undone here
        "delete" => trash::delete(&p).map_err(std::io::Error::other),
        _ => return StatusCode::BAD_REQUEST,
    };
    if res.is_ok() { StatusCode::NO_CONTENT } else { StatusCode::INTERNAL_SERVER_ERROR }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn ranges() {
        assert_eq!(parse_range("bytes=0-9", 100), Some((0, 9)));
        assert_eq!(parse_range("bytes=90-", 100), Some((90, 99)));
        assert_eq!(parse_range("bytes=-10", 100), Some((90, 99)));
        assert_eq!(parse_range("bytes=200-", 100), None);
    }

    #[test]
    fn paths_stay_inside_the_share() {
        let root = std::env::temp_dir().join(format!("toolbox-share-{}", std::process::id()));
        std::fs::create_dir_all(root.join("sub")).unwrap();
        assert!(resolve(&root, "sub").is_some());
        assert!(resolve(&root, "sub/new.txt").is_some());
        assert!(resolve(&root, "../etc").is_none());
        assert!(resolve(&root, "sub/../../x").is_none());
        assert!(resolve(&root, "C:/Windows").is_none());
        let _ = std::fs::remove_dir_all(root);
    }
}
