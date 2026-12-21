//! Document store for the Craft apps (WordCraft, GridCraft, …): one folder per app under
//! <data>/docs/<app>/, each document a content file plus a small meta file for the recents list.
//! Too big for the kv store (photo layers, film projects), so it gets its own endpoints.
//!
//! GET    /api/docs/{app}        → [{id, title, updated, size}] newest first
//! GET    /api/docs/{app}/{id}   → content
//! PUT    /api/docs/{app}/{id}?title=… → save
//! DELETE /api/docs/{app}/{id}

use std::{path::PathBuf, sync::Arc};

use axum::{
    body::Bytes,
    extract::{DefaultBodyLimit, Path, Query, State},
    http::{header, StatusCode},
    response::{IntoResponse, Response},
    routing::get,
    Json, Router,
};
use serde::Deserialize;
use serde_json::{json, Value};

use crate::server::AppState;

pub fn router() -> Router<Arc<AppState>> {
    Router::new()
        .route("/{app}", get(list))
        .route("/{app}/{id}", get(read).put(write).delete(remove).layer(DefaultBodyLimit::max(1 << 30)))
}

fn ok_name(s: &str) -> bool {
    !s.is_empty() && s.len() <= 40 && s.bytes().all(|b| b.is_ascii_lowercase() || b.is_ascii_digit() || b == b'-')
}

fn dir(st: &AppState, app: &str) -> PathBuf {
    st.data_dir.join("docs").join(app)
}

async fn list(State(st): State<Arc<AppState>>, Path(app): Path<String>) -> Response {
    if !ok_name(&app) {
        return StatusCode::BAD_REQUEST.into_response();
    }
    let d = dir(&st, &app);
    let mut out: Vec<Value> = vec![];
    if let Ok(mut rd) = tokio::fs::read_dir(&d).await {
        while let Ok(Some(e)) = rd.next_entry().await {
            let name = e.file_name().to_string_lossy().into_owned();
            let Some(id) = name.strip_suffix(".meta.json") else { continue };
            if let Ok(b) = tokio::fs::read(e.path()).await {
                if let Ok(mut v) = serde_json::from_slice::<Value>(&b) {
                    v["id"] = json!(id);
                    v["size"] = json!(tokio::fs::metadata(d.join(format!("{id}.doc"))).await.map(|m| m.len()).unwrap_or(0));
                    out.push(v);
                }
            }
        }
    }
    out.sort_by_key(|v| std::cmp::Reverse(v["updated"].as_u64().unwrap_or(0)));
    Json(out).into_response()
}

async fn read(State(st): State<Arc<AppState>>, Path((app, id)): Path<(String, String)>) -> Response {
    if !ok_name(&app) || !ok_name(&id) {
        return StatusCode::BAD_REQUEST.into_response();
    }
    match tokio::fs::read(dir(&st, &app).join(format!("{id}.doc"))).await {
        Ok(b) => ([(header::CONTENT_TYPE, "application/octet-stream")], b).into_response(),
        Err(_) => StatusCode::NOT_FOUND.into_response(),
    }
}

#[derive(Deserialize)]
struct SaveQ {
    #[serde(default)]
    title: String,
}

async fn write(State(st): State<Arc<AppState>>, Path((app, id)): Path<(String, String)>, Query(q): Query<SaveQ>, body: Bytes) -> StatusCode {
    if !ok_name(&app) || !ok_name(&id) {
        return StatusCode::BAD_REQUEST;
    }
    let d = dir(&st, &app);
    if tokio::fs::create_dir_all(&d).await.is_err() {
        return StatusCode::INTERNAL_SERVER_ERROR;
    }
    let now = std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).map(|t| t.as_millis() as u64).unwrap_or(0);
    let title: String = q.title.chars().take(200).collect();
    // write to a temp file first so a crash mid-save never leaves a half document
    let tmp = d.join(format!("{id}.doc.part"));
    if tokio::fs::write(&tmp, &body).await.is_err() || tokio::fs::rename(&tmp, d.join(format!("{id}.doc"))).await.is_err() {
        return StatusCode::INTERNAL_SERVER_ERROR;
    }
    let _ = tokio::fs::write(d.join(format!("{id}.meta.json")), json!({ "title": title, "updated": now }).to_string()).await;
    StatusCode::NO_CONTENT
}

async fn remove(State(st): State<Arc<AppState>>, Path((app, id)): Path<(String, String)>) -> StatusCode {
    if !ok_name(&app) || !ok_name(&id) {
        return StatusCode::BAD_REQUEST;
    }
    let d = dir(&st, &app);
    let _ = tokio::fs::remove_file(d.join(format!("{id}.doc"))).await;
    let _ = tokio::fs::remove_file(d.join(format!("{id}.meta.json"))).await;
    StatusCode::NO_CONTENT
}
