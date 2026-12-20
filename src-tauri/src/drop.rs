//! LAN File Drop: the one native feature reachable from other devices (still behind the session
//! token). Phones upload into Downloads/toolbox-drop; this PC can offer files for download.

use std::{
    net::SocketAddr,
    path::PathBuf,
    sync::{Arc, Mutex},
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

static SHARED: Mutex<Vec<PathBuf>> = Mutex::new(Vec::new());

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

async fn files() -> Json<serde_json::Value> {
    let shared: Vec<_> = SHARED
        .lock()
        .unwrap()
        .iter()
        .enumerate()
        .filter(|(_, p)| p.is_file())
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
    Json(json!({ "shared": shared, "received": received, "inbox": inbox().to_string_lossy() }))
}

#[derive(Deserialize)]
struct UploadQ {
    name: String,
}
async fn upload(Query(q): Query<UploadQ>, body: Body) -> Response {
    let dir = inbox();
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
    Json(json!({ "name": path.file_name().map(|n| n.to_string_lossy().into_owned()), "size": total })).into_response()
}

async fn download(Path(id): Path<usize>) -> Response {
    let Some(p) = SHARED.lock().unwrap().get(id).cloned() else { return StatusCode::NOT_FOUND.into_response() };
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
    s.extend(r.paths.into_iter().map(PathBuf::from).filter(|p| p.is_file()));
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
