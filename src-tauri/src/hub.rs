//! Hub: a small private messenger for the local network (text channels, files, presence, voice and
//! screen-share signalling, remote-control requests). The PC that turns it on hosts it; everyone
//! else connects over WebSocket. Other toolbox PCs connect through their own local server
//! (`/api/hub/remote/*`), so their UI stays on 127.0.0.1 and keeps mic/screen access.
//!
//! WS   /api/hub/ws                    → the hub protocol (JSON frames, see `In`/`Out`)
//! POST /api/hub/upload?name=          → store an attachment, returns {id, name, size, mime}
//! GET  /api/hub/file/{id}             → fetch an attachment
//! GET  /api/hub/info                  → whether this PC hosts, members online
//! POST /api/hub/host {on}             → start/stop hosting (this PC only)
//! WS   /api/hub/remote/ws?host=&token= → relay to another PC's hub (this PC only)
//! GET  /api/hub/remote/file/{id}?host=&token= → relay an attachment download

use std::{
    collections::HashMap,
    net::SocketAddr,
    path::PathBuf,
    sync::{
        atomic::{AtomicBool, AtomicU64, Ordering},
        Arc, LazyLock, Mutex,
    },
};

use axum::{
    body::{Body, Bytes},
    extract::{
        ws::{Message, WebSocket, WebSocketUpgrade},
        ConnectInfo, DefaultBodyLimit, Path, Query, State,
    },
    http::{header, StatusCode},
    response::{IntoResponse, Response},
    routing::{get, post},
    Json, Router,
};
use futures_util::{SinkExt, StreamExt};
use serde::Deserialize;
use serde_json::{json, Value};
use tokio::sync::mpsc;

use crate::server::AppState;

pub fn router() -> Router<Arc<AppState>> {
    Router::new()
        .route("/ws", get(ws))
        .route("/upload", post(upload).layer(DefaultBodyLimit::max(2 << 30)))
        .route("/file/{id}", get(file))
        .route("/info", get(info))
        .route("/host", post(host))
        .route("/remote/ws", get(remote_ws))
        .route("/remote/http/{*path}", axum::routing::any(remote_http).layer(DefaultBodyLimit::max(2 << 30)))
}

/* ── state ─────────────────────────────────────────────────── */

struct Member {
    name: String,
    color: String,
    device: String,
    tx: mpsc::UnboundedSender<String>,
    voice: Option<String>,
    sharing: bool,
}

#[derive(Default)]
struct Hub {
    members: HashMap<String, Member>,
}

static HUB: LazyLock<Mutex<Hub>> = LazyLock::new(Default::default);
static HOSTING: AtomicBool = AtomicBool::new(false);
static SEQ: AtomicU64 = AtomicU64::new(0);

fn dir(st: &AppState) -> PathBuf {
    st.data_dir.join("hub")
}
fn now_ms() -> u64 {
    std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).map(|d| d.as_millis() as u64).unwrap_or(0)
}
fn new_id(prefix: &str) -> String {
    format!("{prefix}{:x}{:x}", now_ms(), SEQ.fetch_add(1, Ordering::Relaxed))
}
fn valid(s: &str) -> bool {
    !s.is_empty() && s.len() <= 64 && s.bytes().all(|b| b.is_ascii_alphanumeric() || b == b'-' || b == b'_')
}

/// Channels live in `<data>/hub/channels.json`; created with two defaults.
fn channels(st: &AppState) -> Vec<Value> {
    let p = dir(st).join("channels.json");
    if let Some(v) = std::fs::read(&p).ok().and_then(|b| serde_json::from_slice::<Vec<Value>>(&b).ok()) {
        return v;
    }
    let v = vec![
        json!({ "id": "general", "name": "genel", "kind": "text" }),
        json!({ "id": "files", "name": "dosyalar", "kind": "text" }),
        json!({ "id": "voice", "name": "Sesli sohbet", "kind": "voice" }),
    ];
    let _ = std::fs::create_dir_all(dir(st));
    let _ = std::fs::write(&p, serde_json::to_vec(&v).unwrap_or_default());
    v
}

fn append(st: &AppState, channel: &str, msg: &Value) {
    use std::io::Write;
    let _ = std::fs::create_dir_all(dir(st).join("msgs"));
    if let Ok(mut f) = std::fs::OpenOptions::new().create(true).append(true).open(dir(st).join("msgs").join(format!("{channel}.jsonl"))) {
        let _ = writeln!(f, "{msg}");
    }
}

/// Last `limit` messages of a channel before `before` (ms), oldest first.
fn history(st: &AppState, channel: &str, before: Option<u64>, limit: usize) -> Vec<Value> {
    let Ok(text) = std::fs::read_to_string(dir(st).join("msgs").join(format!("{channel}.jsonl"))) else { return vec![] };
    let mut all: Vec<Value> = text.lines().filter_map(|l| serde_json::from_str(l).ok()).collect();
    // edits and deletions are stored as later records that point at the original id
    let mut patched: Vec<Value> = vec![];
    let mut index: HashMap<String, usize> = HashMap::new();
    for m in all.drain(..) {
        match m["type"].as_str() {
            Some("edit") => {
                if let Some(&i) = m["id"].as_str().and_then(|id| index.get(id)) {
                    patched[i]["text"] = m["text"].clone();
                    patched[i]["edited"] = json!(true);
                }
            }
            Some("delete") => {
                if let Some(&i) = m["id"].as_str().and_then(|id| index.get(id)) {
                    patched[i]["deleted"] = json!(true);
                    patched[i]["text"] = json!("");
                    patched[i]["files"] = json!([]);
                }
            }
            Some("react") => {
                if let Some(&i) = m["id"].as_str().and_then(|id| index.get(id)) {
                    let emoji = m["emoji"].as_str().unwrap_or("").to_string();
                    let who = m["by"].as_str().unwrap_or("").to_string();
                    let list = patched[i]["reactions"][&emoji].as_array().cloned().unwrap_or_default();
                    let mut names: Vec<String> = list.iter().filter_map(|x| x.as_str().map(str::to_string)).collect();
                    if let Some(p) = names.iter().position(|n| *n == who) {
                        names.remove(p);
                    } else {
                        names.push(who);
                    }
                    patched[i]["reactions"][&emoji] = json!(names);
                }
            }
            _ => {
                if let Some(id) = m["id"].as_str() {
                    index.insert(id.to_string(), patched.len());
                }
                patched.push(m);
            }
        }
    }
    let filtered: Vec<Value> = patched.into_iter().filter(|m| before.is_none_or(|b| m["at"].as_u64().unwrap_or(0) < b)).collect();
    let start = filtered.len().saturating_sub(limit);
    filtered[start..].to_vec()
}

fn roster(h: &Hub) -> Value {
    json!(h
        .members
        .iter()
        .map(|(id, m)| json!({ "id": id, "name": m.name, "color": m.color, "device": m.device, "voice": m.voice, "sharing": m.sharing }))
        .collect::<Vec<_>>())
}

fn broadcast(h: &Hub, msg: &Value, except: Option<&str>) {
    let s = msg.to_string();
    for (id, m) in &h.members {
        if Some(id.as_str()) != except {
            let _ = m.tx.send(s.clone());
        }
    }
}

/* ── websocket ─────────────────────────────────────────────── */

async fn ws(State(st): State<Arc<AppState>>, ConnectInfo(peer): ConnectInfo<SocketAddr>, up: WebSocketUpgrade) -> Response {
    if !HOSTING.load(Ordering::Relaxed) {
        return (StatusCode::SERVICE_UNAVAILABLE, "hub is off on this PC").into_response();
    }
    up.max_message_size(8 << 20).on_upgrade(move |sock| session(st, sock, peer))
}

async fn session(st: Arc<AppState>, sock: WebSocket, peer: SocketAddr) {
    let (mut sink, mut stream) = sock.split();
    let (tx, mut rx) = mpsc::unbounded_channel::<String>();
    let writer = tokio::spawn(async move {
        while let Some(s) = rx.recv().await {
            if sink.send(Message::Text(s.into())).await.is_err() {
                break;
            }
        }
    });
    let id = new_id("u");
    let mut joined = false;
    while let Some(Ok(frame)) = stream.next().await {
        let Message::Text(text) = frame else { continue };
        let Ok(m) = serde_json::from_str::<Value>(&text) else { continue };
        let t = m["t"].as_str().unwrap_or("");
        if t == "hello" {
            let name: String = m["name"].as_str().unwrap_or("Misafir").chars().take(40).collect();
            let color = m["color"].as_str().filter(|c| c.len() <= 9 && c.starts_with('#')).unwrap_or("#a3e635").to_string();
            let device = m["device"].as_str().unwrap_or(if peer.ip().is_loopback() { "pc" } else { "device" }).chars().take(40).collect();
            {
                let mut h = HUB.lock().unwrap();
                h.members.insert(id.clone(), Member { name: name.clone(), color, device, tx: tx.clone(), voice: None, sharing: false });
                let r = roster(&h);
                let _ = tx.send(json!({ "t": "welcome", "you": id, "members": r, "channels": channels(&st), "host": peer.ip().is_loopback() }).to_string());
                broadcast(&h, &json!({ "t": "members", "members": r }), Some(&id));
            }
            joined = true;
            continue;
        }
        if !joined {
            continue;
        }
        handle(&st, &id, &m, &tx);
    }
    {
        let mut h = HUB.lock().unwrap();
        h.members.remove(&id);
        let r = roster(&h);
        broadcast(&h, &json!({ "t": "members", "members": r }), None);
    }
    writer.abort();
}

fn handle(st: &AppState, id: &str, m: &Value, tx: &mpsc::UnboundedSender<String>) {
    let t = m["t"].as_str().unwrap_or("");
    let mut h = HUB.lock().unwrap();
    let me = h.members.get(id).map(|x| (x.name.clone(), x.color.clone()));
    let Some((name, color)) = me else { return };
    match t {
        "history" => {
            let ch = m["channel"].as_str().unwrap_or("general");
            if valid(ch) {
                let _ = tx.send(json!({ "t": "history", "channel": ch, "messages": history(st, ch, m["before"].as_u64(), 80) }).to_string());
            }
        }
        "send" => {
            let ch = m["channel"].as_str().unwrap_or("general");
            if !valid(ch) {
                return;
            }
            let text: String = m["text"].as_str().unwrap_or("").chars().take(8000).collect();
            let files = m["files"].as_array().cloned().unwrap_or_default();
            if text.trim().is_empty() && files.is_empty() {
                return;
            }
            let msg = json!({ "id": new_id("m"), "channel": ch, "from": id, "name": name, "color": color, "text": text, "files": files, "reply": m["reply"], "at": now_ms() });
            append(st, ch, &msg);
            broadcast(&h, &json!({ "t": "message", "message": msg }), None);
        }
        "edit" | "delete" | "react" => {
            let ch = m["channel"].as_str().unwrap_or("");
            let mid = m["id"].as_str().unwrap_or("");
            if !valid(ch) || mid.is_empty() {
                return;
            }
            let rec = json!({ "type": t, "id": mid, "text": m["text"], "emoji": m["emoji"], "by": name, "at": now_ms() });
            append(st, ch, &rec);
            broadcast(&h, &json!({ "t": t, "channel": ch, "id": mid, "text": m["text"], "emoji": m["emoji"], "by": name }), None);
        }
        "typing" => broadcast(&h, &json!({ "t": "typing", "channel": m["channel"], "name": name }), Some(id)),
        "channel" => {
            let label: String = m["name"].as_str().unwrap_or("").chars().take(40).collect();
            if label.trim().is_empty() {
                return;
            }
            let kind = if m["kind"] == "voice" { "voice" } else { "text" };
            let mut list = channels(st);
            list.push(json!({ "id": new_id("c"), "name": label, "kind": kind }));
            let _ = std::fs::write(dir(st).join("channels.json"), serde_json::to_vec(&list).unwrap_or_default());
            broadcast(&h, &json!({ "t": "channels", "channels": list }), None);
        }
        "voice" => {
            // join/leave a voice channel; peers then exchange WebRTC offers via "signal"
            let ch = m["channel"].as_str().filter(|c| valid(c)).map(str::to_string);
            if let Some(me) = h.members.get_mut(id) {
                me.voice = ch;
            }
            let r = roster(&h);
            broadcast(&h, &json!({ "t": "members", "members": r }), None);
        }
        "sharing" => {
            if let Some(me) = h.members.get_mut(id) {
                me.sharing = m["on"] == true;
            }
            let r = roster(&h);
            broadcast(&h, &json!({ "t": "members", "members": r }), None);
        }
        "signal" => {
            // WebRTC offer/answer/ICE and control requests, relayed to one member
            if let Some(to) = m["to"].as_str().and_then(|to| h.members.get(to)) {
                let _ = to.tx.send(json!({ "t": "signal", "from": id, "name": name, "data": m["data"] }).to_string());
            }
        }
        "ping" => {
            let _ = tx.send(json!({ "t": "pong" }).to_string());
        }
        _ => {}
    }
}

/* ── files ─────────────────────────────────────────────────── */

#[derive(Deserialize)]
struct UploadQ {
    name: String,
}

async fn upload(State(st): State<Arc<AppState>>, Query(q): Query<UploadQ>, body: Bytes) -> Response {
    if !HOSTING.load(Ordering::Relaxed) {
        return StatusCode::SERVICE_UNAVAILABLE.into_response();
    }
    let id = new_id("f");
    let d = dir(&st).join("files");
    let _ = tokio::fs::create_dir_all(&d).await;
    let name = crate::drop::sanitize(&q.name);
    if tokio::fs::write(d.join(&id), &body).await.is_err() {
        return StatusCode::INTERNAL_SERVER_ERROR.into_response();
    }
    let mime = mime_guess::from_path(&name).first_or_octet_stream().to_string();
    let _ = tokio::fs::write(d.join(format!("{id}.json")), json!({ "name": name, "mime": mime }).to_string()).await;
    Json(json!({ "id": id, "name": name, "size": body.len(), "mime": mime })).into_response()
}

async fn file(State(st): State<Arc<AppState>>, Path(id): Path<String>) -> Response {
    if !valid(&id) {
        return StatusCode::BAD_REQUEST.into_response();
    }
    let d = dir(&st).join("files");
    let meta: Value = tokio::fs::read(d.join(format!("{id}.json"))).await.ok().and_then(|b| serde_json::from_slice(&b).ok()).unwrap_or_default();
    let Ok(f) = tokio::fs::File::open(d.join(&id)).await else { return StatusCode::NOT_FOUND.into_response() };
    let len = f.metadata().await.map(|m| m.len()).unwrap_or(0);
    let name = meta["name"].as_str().unwrap_or("file");
    (
        [
            (header::CONTENT_TYPE, meta["mime"].as_str().unwrap_or("application/octet-stream").to_string()),
            (header::CONTENT_LENGTH, len.to_string()),
            (header::CONTENT_DISPOSITION, format!("inline; filename*=UTF-8''{}", name.bytes().map(|b| if b.is_ascii_alphanumeric() || b"-._".contains(&b) { (b as char).to_string() } else { format!("%{b:02X}") }).collect::<String>())),
            (header::CACHE_CONTROL, "max-age=31536000, immutable".to_string()),
        ],
        Body::from_stream(tokio_util::io::ReaderStream::new(f)),
    )
        .into_response()
}

async fn info() -> Json<Value> {
    let h = HUB.lock().unwrap();
    Json(json!({ "hosting": HOSTING.load(Ordering::Relaxed), "members": roster(&h) }))
}

#[derive(Deserialize)]
struct HostReq {
    on: bool,
}

async fn host(State(st): State<Arc<AppState>>, ConnectInfo(peer): ConnectInfo<SocketAddr>, Json(r): Json<HostReq>) -> StatusCode {
    if !peer.ip().is_loopback() {
        return StatusCode::FORBIDDEN;
    }
    HOSTING.store(r.on, Ordering::Relaxed);
    let _ = st.kv.set("hub-host", if r.on { "true" } else { "false" });
    if !r.on {
        // tell everyone and drop them
        let mut h = HUB.lock().unwrap();
        broadcast(&h, &json!({ "t": "closed" }), None);
        h.members.clear();
    }
    StatusCode::NO_CONTENT
}

/// Restore hosting on launch if it was on.
pub fn restore(st: &AppState) {
    if st.kv.get("hub-host").is_some_and(|v| v == "true") {
        HOSTING.store(true, Ordering::Relaxed);
    }
}

/* ── relay to another PC's hub ─────────────────────────────── */

#[derive(Deserialize)]
struct RemoteQ {
    host: String,
    token: String,
}

fn remote_ok(q: &RemoteQ) -> bool {
    // "192.168.1.5:47800" style only, and a hex session key
    q.host.len() < 64 && q.host.chars().all(|c| c.is_ascii_alphanumeric() || ".:-[]".contains(c)) && q.token.len() <= 96 && q.token.chars().all(|c| c.is_ascii_hexdigit())
}

async fn remote_ws(ConnectInfo(peer): ConnectInfo<SocketAddr>, Query(q): Query<RemoteQ>, up: WebSocketUpgrade) -> Response {
    if !peer.ip().is_loopback() || !remote_ok(&q) {
        return StatusCode::FORBIDDEN.into_response();
    }
    up.max_message_size(8 << 20).on_upgrade(move |local| async move {
        use tokio_tungstenite::tungstenite::{client::IntoClientRequest, Message as TM};
        let Ok(mut req) = format!("ws://{}/api/hub/ws", q.host).into_client_request() else { return };
        req.headers_mut().insert(header::COOKIE, format!("tb_token={}", q.token).parse().unwrap());
        let Ok((remote, _)) = tokio_tungstenite::connect_async(req).await else {
            let mut local = local;
            let _ = local.send(Message::Text(json!({ "t": "error", "error": "unreachable" }).to_string().into())).await;
            return;
        };
        let (mut rs, mut rr) = remote.split();
        let (mut ls, mut lr) = local.split();
        let up = async {
            while let Some(Ok(m)) = lr.next().await {
                if let Message::Text(t) = m {
                    if rs.send(TM::Text(t.as_str().into())).await.is_err() {
                        break;
                    }
                }
            }
        };
        let down = async {
            while let Some(Ok(m)) = rr.next().await {
                if let TM::Text(t) = m {
                    if ls.send(Message::Text(t.as_str().into())).await.is_err() {
                        break;
                    }
                }
            }
        };
        tokio::select! { _ = up => {}, _ = down => {} }
    })
}

/// Forward a hub or shared-folder request to another PC (this PC only; limited to those APIs).
async fn remote_http(
    ConnectInfo(peer): ConnectInfo<SocketAddr>,
    Path(path): Path<String>,
    Query(q): Query<RemoteQ>,
    method: axum::http::Method,
    req_headers: axum::http::HeaderMap,
    raw_query: axum::extract::RawQuery,
    body: Bytes,
) -> Response {
    if !peer.ip().is_loopback() || !remote_ok(&q) || !(path.starts_with("hub/") || path.starts_with("share/")) || path.contains("..") || path.starts_with("hub/remote") {
        return StatusCode::FORBIDDEN.into_response();
    }
    // pass the caller's own query on, minus our host/token
    let rest: String = raw_query
        .0
        .unwrap_or_default()
        .split('&')
        .filter(|p| !p.starts_with("host=") && !p.starts_with("token="))
        .collect::<Vec<_>>()
        .join("&");
    let url = format!("http://{}/api/{path}{}{}", q.host, if rest.is_empty() { "" } else { "?" }, rest);
    let c = reqwest::Client::new();
    let mut r = c.request(method, url).header(header::COOKIE, format!("tb_token={}", q.token));
    if let Some(ct) = req_headers.get(header::CONTENT_TYPE) {
        r = r.header(header::CONTENT_TYPE, ct);
    }
    if let Some(range) = req_headers.get(header::RANGE) {
        r = r.header(header::RANGE, range);
    }
    match r.body(body).send().await {
        Ok(res) => {
            let mut out = Response::builder().status(res.status().as_u16());
            for h in [header::CONTENT_TYPE, header::CONTENT_LENGTH, header::CONTENT_DISPOSITION, header::CONTENT_RANGE, header::ACCEPT_RANGES] {
                if let Some(v) = res.headers().get(&h) {
                    out = out.header(h, v.as_bytes());
                }
            }
            out.body(Body::from_stream(res.bytes_stream())).unwrap_or_else(|_| StatusCode::BAD_GATEWAY.into_response())
        }
        Err(_) => StatusCode::BAD_GATEWAY.into_response(),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn history_applies_edits_deletes_and_reactions() {
        let dir = std::env::temp_dir().join(format!("toolbox-hub-{}", std::process::id()));
        let st = crate::server::new_state("abc".into(), 1, crate::storage::Kv::open(&dir).unwrap(), false, dir.clone());
        append(&st, "t1", &json!({ "id": "m1", "text": "hi", "at": 1 }));
        append(&st, "t1", &json!({ "id": "m2", "text": "yo", "at": 2 }));
        append(&st, "t1", &json!({ "type": "edit", "id": "m1", "text": "hello" }));
        append(&st, "t1", &json!({ "type": "react", "id": "m1", "emoji": "👍", "by": "Ali" }));
        append(&st, "t1", &json!({ "type": "delete", "id": "m2" }));
        let h = history(&st, "t1", None, 10);
        assert_eq!(h.len(), 2);
        assert_eq!(h[0]["text"], "hello");
        assert_eq!(h[0]["reactions"]["👍"], json!(["Ali"]));
        assert_eq!(h[1]["deleted"], true);
        assert_eq!(history(&st, "t1", Some(2), 10).len(), 1);
        let _ = std::fs::remove_dir_all(dir);
    }
}
