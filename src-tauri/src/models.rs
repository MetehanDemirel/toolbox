//! On-demand model cache. AI models and their runtimes are not bundled: the first time a tool needs
//! one, the user confirms a download; files are fetched once from Hugging Face / jsDelivr into
//! <data>/models and served locally from then on (works offline afterwards).
//!
//! GET  /api/models/hf/{*path}   → huggingface.co/{path}
//! GET  /api/models/cdn/{*path}  → cdn.jsdelivr.net/npm/{path}
//! GET  /api/models/pm/{*path}   → protomaps.github.io/basemaps-assets/{path} (map fonts)
//! Only this PC may trigger downloads; LAN devices can use files that are already cached.

use std::{net::SocketAddr, path::PathBuf, sync::Arc};

use axum::{
    body::Body,
    extract::{ConnectInfo, Path, State},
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

pub fn router() -> Router<Arc<AppState>> {
    Router::new()
        .route("/hf/{*path}", get(hf))
        .route("/cdn/{*path}", get(cdn))
        .route("/pm/{*path}", get(pm))
        .route("/list", get(list))
        .route("/delete", post(delete))
}

fn root(st: &AppState) -> PathBuf {
    st.data_dir.join("models")
}

/// Reject anything that could climb out of the cache folder.
fn safe_rel(p: &str) -> Option<PathBuf> {
    let p = p.split(['?', '#']).next()?;
    if p.is_empty() || p.contains("..") || p.contains('\\') || p.contains(':') || p.starts_with('/') {
        return None;
    }
    Some(p.split('/').filter(|s| !s.is_empty()).collect())
}

async fn hf(State(st): State<Arc<AppState>>, ConnectInfo(peer): ConnectInfo<SocketAddr>, Path(path): Path<String>) -> Response {
    fetch_cached(&st, peer, "hf", &path, &format!("https://huggingface.co/{path}")).await
}

async fn cdn(State(st): State<Arc<AppState>>, ConnectInfo(peer): ConnectInfo<SocketAddr>, Path(path): Path<String>) -> Response {
    fetch_cached(&st, peer, "cdn", &path, &format!("https://cdn.jsdelivr.net/npm/{path}")).await
}

/// Map label fonts and sprites for the offline map viewer.
async fn pm(State(st): State<Arc<AppState>>, ConnectInfo(peer): ConnectInfo<SocketAddr>, Path(path): Path<String>) -> Response {
    let url = format!("https://protomaps.github.io/basemaps-assets/{}", path.replace(' ', "%20"));
    fetch_cached(&st, peer, "pm", &path, &url).await
}

async fn fetch_cached(st: &AppState, peer: SocketAddr, kind: &str, path: &str, url: &str) -> Response {
    let Some(rel) = safe_rel(path) else { return StatusCode::BAD_REQUEST.into_response() };
    let file = root(st).join(kind).join(&rel);
    if !file.is_file() {
        if !peer.ip().is_loopback() {
            return (StatusCode::NOT_FOUND, "model not downloaded on the host PC").into_response();
        }
        if let Err((code, msg)) = download(url, &file).await {
            return (code, msg).into_response();
        }
    }
    let Ok(f) = tokio::fs::File::open(&file).await else { return StatusCode::NOT_FOUND.into_response() };
    let len = f.metadata().await.map(|m| m.len()).unwrap_or(0);
    let mime = if path.ends_with(".wasm") { "application/wasm".to_string() } else { mime_guess::from_path(&file).first_or_octet_stream().to_string() };
    (
        [
            (header::CONTENT_TYPE, mime),
            (header::CONTENT_LENGTH, len.to_string()),
            (header::CACHE_CONTROL, "no-cache".to_string()),
            (header::HeaderName::from_static("cross-origin-resource-policy"), "same-origin".to_string()),
        ],
        Body::from_stream(tokio_util::io::ReaderStream::new(f)),
    )
        .into_response()
}

async fn download(url: &str, dest: &PathBuf) -> Result<(), (StatusCode, String)> {
    let bad = |e: String| (StatusCode::BAD_GATEWAY, e);
    let client = reqwest::Client::builder().user_agent(concat!("toolbox/", env!("CARGO_PKG_VERSION"))).build().map_err(|e| bad(e.to_string()))?;
    let res = client.get(url).send().await.map_err(|e| bad(e.to_string()))?;
    if res.status() == reqwest::StatusCode::NOT_FOUND {
        return Err((StatusCode::NOT_FOUND, "not found upstream".into()));
    }
    let res = res.error_for_status().map_err(|e| bad(e.to_string()))?;
    if let Some(dir) = dest.parent() {
        tokio::fs::create_dir_all(dir).await.map_err(|e| bad(e.to_string()))?;
    }
    // Write to .part and rename, so an interrupted download is never served as complete.
    let part = dest.with_extension(format!("{}.part", dest.extension().and_then(|e| e.to_str()).unwrap_or("")));
    let mut f = tokio::fs::File::create(&part).await.map_err(|e| bad(e.to_string()))?;
    let mut stream = res.bytes_stream();
    while let Some(chunk) = stream.next().await {
        let chunk = chunk.map_err(|e| bad(e.to_string()))?;
        f.write_all(&chunk).await.map_err(|e| bad(e.to_string()))?;
    }
    f.flush().await.map_err(|e| bad(e.to_string()))?;
    drop(f);
    tokio::fs::rename(&part, dest).await.map_err(|e| bad(e.to_string()))
}

fn dir_size(p: &std::path::Path) -> u64 {
    walkdir::WalkDir::new(p).into_iter().filter_map(Result::ok).filter(|e| e.file_type().is_file()).map(|e| e.metadata().map(|m| m.len()).unwrap_or(0)).sum()
}

/// Cached model repos (hf/<org>/<name>) and runtimes (cdn/<package>) with their sizes.
async fn list(State(st): State<Arc<AppState>>) -> Json<serde_json::Value> {
    let r = root(&st);
    let mut out = Vec::new();
    if let Ok(orgs) = std::fs::read_dir(r.join("hf")) {
        for org in orgs.flatten() {
            if let Ok(names) = std::fs::read_dir(org.path()) {
                for n in names.flatten() {
                    out.push(json!({ "id": format!("{}/{}", org.file_name().to_string_lossy(), n.file_name().to_string_lossy()), "kind": "hf", "size": dir_size(&n.path()) }));
                }
            }
        }
    }
    if let Ok(pkgs) = std::fs::read_dir(r.join("cdn")) {
        for p in pkgs.flatten() {
            out.push(json!({ "id": p.file_name().to_string_lossy(), "kind": "cdn", "size": dir_size(&p.path()) }));
        }
    }
    Json(json!({ "root": r.to_string_lossy(), "items": out }))
}

#[derive(Deserialize)]
struct DeleteReq {
    kind: String,
    id: String,
}
async fn delete(State(st): State<Arc<AppState>>, ConnectInfo(peer): ConnectInfo<SocketAddr>, Json(r): Json<DeleteReq>) -> StatusCode {
    if !peer.ip().is_loopback() || !matches!(r.kind.as_str(), "hf" | "cdn" | "pm") {
        return StatusCode::FORBIDDEN;
    }
    let Some(rel) = safe_rel(&r.id) else { return StatusCode::BAD_REQUEST };
    match std::fs::remove_dir_all(root(&st).join(&r.kind).join(rel)) {
        Ok(_) => StatusCode::NO_CONTENT,
        Err(_) => StatusCode::NOT_FOUND,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn paths_stay_inside_the_cache() {
        assert!(safe_rel("Xenova/whisper-base/resolve/main/config.json").is_some());
        assert!(safe_rel("../secrets").is_none());
        assert!(safe_rel("a/../../b").is_none());
        assert!(safe_rel("C:/Windows").is_none());
        assert!(safe_rel("/etc/passwd").is_none());
        assert!(safe_rel("a\\b").is_none());
    }
}
