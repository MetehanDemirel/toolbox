//! Maps: world vector tiles (OpenFreeMap, OpenStreetMap data), routing (OSRM) and search (Photon),
//! proxied through the local server so the page's CSP stays `connect-src 'self'`.
//!
//! Tiles are cached on disk as they are viewed. Whole regions can be downloaded for offline use;
//! a region folder is checked first, so offline maps work with no network at all.
//!
//! GET    /api/geo/style/{name}            → OpenFreeMap style, rewritten to local URLs
//! GET    /api/geo/tiles/{z}/{x}/{y}       → vector tile (region → cache → network)
//! GET    /api/geo/ofm/{*path}             → sprites, glyphs, raster relief (cached)
//! GET    /api/geo/route?profile&coords    → OSRM route (GeoJSON geometry, steps)
//! GET    /api/geo/search?q&lang[&lat&lon] → Photon geocoder
//! GET    /api/geo/reverse?lat&lon&lang    → Photon reverse geocoder
//! GET    /api/geo/regions                 → downloaded / downloading regions
//! POST   /api/geo/regions/{id}            → start a region download (this PC only)
//! DELETE /api/geo/regions/{id}            → cancel or remove a region (this PC only)

use std::{
    collections::HashMap,
    net::SocketAddr,
    path::{Path as FsPath, PathBuf},
    sync::{
        atomic::{AtomicBool, AtomicU64, Ordering},
        Arc, LazyLock, Mutex,
    },
    time::{Duration, SystemTime},
};

use axum::{
    extract::{ConnectInfo, Path, Query, State},
    http::{header, StatusCode},
    response::{IntoResponse, Response},
    routing::get,
    Json, Router,
};
use futures_util::{stream, StreamExt};
use serde::Deserialize;
use serde_json::{json, Value};

use crate::server::AppState;

const OFM: &str = "https://tiles.openfreemap.org";
const STYLES: [&str; 5] = ["liberty", "bright", "positron", "dark", "fiord"];

pub fn router() -> Router<Arc<AppState>> {
    Router::new()
        .route("/style/{name}", get(style))
        .route("/tiles/{z}/{x}/{y}", get(tile))
        .route("/ofm/{*path}", get(ofm_asset))
        .route("/route", get(route))
        .route("/search", get(search))
        .route("/reverse", get(reverse))
        .route("/regions", get(regions))
        .route("/regions/{id}", axum::routing::post(region_start).delete(region_delete))
}

static CLIENT: LazyLock<reqwest::Client> = LazyLock::new(|| {
    reqwest::Client::builder()
        .user_agent(concat!("toolbox/", env!("CARGO_PKG_VERSION"), " (offline desktop toolkit)"))
        .timeout(Duration::from_secs(30))
        .build()
        .expect("http client")
});

fn root(st: &AppState) -> PathBuf {
    st.data_dir.join("maps")
}

fn fresh(p: &FsPath, max_age: Duration) -> bool {
    std::fs::metadata(p).and_then(|m| m.modified()).ok().and_then(|t| SystemTime::now().duration_since(t).ok()).is_some_and(|age| age < max_age)
}

async fn fetch_bytes(url: &str) -> Result<Vec<u8>, String> {
    let r = CLIENT.get(url).send().await.map_err(|e| e.to_string())?;
    if !r.status().is_success() {
        return Err(format!("{} {}", r.status(), url));
    }
    Ok(r.bytes().await.map_err(|e| e.to_string())?.to_vec())
}

async fn write_atomic(p: &FsPath, data: &[u8]) {
    if let Some(dir) = p.parent() {
        let _ = tokio::fs::create_dir_all(dir).await;
    }
    let tmp = p.with_extension("part");
    if tokio::fs::write(&tmp, data).await.is_ok() {
        let _ = tokio::fs::rename(&tmp, p).await;
    }
}

/// Network first (when stale), cache as fallback: keeps working offline with the last copy.
async fn cached(path: PathBuf, url: &str, max_age: Duration) -> Result<Vec<u8>, String> {
    if fresh(&path, max_age) {
        if let Ok(b) = tokio::fs::read(&path).await {
            return Ok(b);
        }
    }
    match fetch_bytes(url).await {
        Ok(b) => {
            write_atomic(&path, &b).await;
            Ok(b)
        }
        Err(e) => tokio::fs::read(&path).await.map_err(|_| e),
    }
}

fn bytes_response(b: Vec<u8>, mime: &str) -> Response {
    ([(header::CONTENT_TYPE, mime.to_string()), (header::CACHE_CONTROL, "max-age=86400".to_string())], b).into_response()
}

/* ── style & assets ───────────────────────────────────────── */

async fn style(State(st): State<Arc<AppState>>, Path(name): Path<String>) -> Response {
    if !STYLES.contains(&name.as_str()) {
        return StatusCode::NOT_FOUND.into_response();
    }
    let p = root(&st).join("styles").join(format!("{name}.json"));
    match cached(p, &format!("{OFM}/styles/{name}"), Duration::from_secs(7 * 86400)).await {
        Ok(b) => {
            let Ok(mut v) = serde_json::from_slice::<Value>(&b) else { return StatusCode::BAD_GATEWAY.into_response() };
            if let Some(src) = v.pointer_mut("/sources/openmaptiles") {
                *src = json!({
                    "type": "vector",
                    "tiles": ["/api/geo/tiles/{z}/{x}/{y}"],
                    "minzoom": 0,
                    "maxzoom": 14,
                    "attribution": "<a href=\"https://openfreemap.org\">OpenFreeMap</a> © <a href=\"https://www.openmaptiles.org/\">OpenMapTiles</a> Data from <a href=\"https://www.openstreetmap.org/copyright\">OpenStreetMap</a>"
                });
            }
            let s = v.to_string().replace(OFM, "/api/geo/ofm");
            bytes_response(s.into_bytes(), "application/json")
        }
        Err(e) => (StatusCode::BAD_GATEWAY, e).into_response(),
    }
}

fn safe_rel(p: &str) -> Option<PathBuf> {
    let pb = PathBuf::from(p);
    pb.components().all(|c| matches!(c, std::path::Component::Normal(_))).then_some(pb)
}

async fn ofm_asset(State(st): State<Arc<AppState>>, Path(path): Path<String>) -> Response {
    let Some(rel) = safe_rel(&path) else { return StatusCode::BAD_REQUEST.into_response() };
    if !(path.starts_with("fonts/") || path.starts_with("sprites/") || path.starts_with("natural_earth/")) {
        return StatusCode::NOT_FOUND.into_response();
    }
    let disk = root(&st).join("assets").join(rel);
    // fonts and sprites are versioned by path, so a cached copy never goes stale
    match cached(disk, &format!("{OFM}/{path}"), Duration::from_secs(365 * 86400)).await {
        Ok(b) => {
            let mime = mime_guess::from_path(&path).first_raw().unwrap_or(if path.ends_with(".pbf") { "application/x-protobuf" } else { "application/octet-stream" });
            bytes_response(b, mime)
        }
        Err(_) => StatusCode::NOT_FOUND.into_response(),
    }
}

/* ── tiles ────────────────────────────────────────────────── */

/// Current tile URL template from the TileJSON (it embeds the planet version).
async fn tile_template(st: &AppState) -> Result<String, String> {
    let b = cached(root(st).join("planet.json"), &format!("{OFM}/planet"), Duration::from_secs(86400)).await?;
    let v: Value = serde_json::from_slice(&b).map_err(|e| e.to_string())?;
    v["tiles"][0].as_str().map(str::to_string).ok_or_else(|| "no tiles in TileJSON".into())
}

fn tile_rel(z: u32, x: u32, y: u32) -> PathBuf {
    PathBuf::from(z.to_string()).join(x.to_string()).join(format!("{y}.pbf"))
}

fn region_dirs(st: &AppState) -> Vec<PathBuf> {
    std::fs::read_dir(root(st).join("regions"))
        .map(|rd| rd.filter_map(|e| e.ok()).map(|e| e.path().join("tiles")).filter(|p| p.is_dir()).collect())
        .unwrap_or_default()
}

async fn get_tile(st: &AppState, z: u32, x: u32, y: u32) -> Option<Vec<u8>> {
    let rel = tile_rel(z, x, y);
    for d in region_dirs(st) {
        if let Ok(b) = tokio::fs::read(d.join(&rel)).await {
            return Some(b);
        }
    }
    let cache = root(st).join("cache").join(&rel);
    if fresh(&cache, Duration::from_secs(30 * 86400)) {
        if let Ok(b) = tokio::fs::read(&cache).await {
            return Some(b);
        }
    }
    let net = async {
        let t = tile_template(st).await?;
        let url = t.replace("{z}", &z.to_string()).replace("{x}", &x.to_string()).replace("{y}", &y.to_string());
        fetch_bytes(&url).await
    };
    match net.await {
        Ok(b) => {
            write_atomic(&cache, &b).await;
            Some(b)
        }
        Err(_) => tokio::fs::read(&cache).await.ok(),
    }
}

async fn tile(State(st): State<Arc<AppState>>, Path((z, x, y)): Path<(u32, u32, String)>) -> Response {
    let Ok(y) = y.trim_end_matches(".pbf").parse::<u32>() else { return StatusCode::BAD_REQUEST.into_response() };
    if z > 14 || x >= 1 << z || y >= 1 << z {
        return StatusCode::NO_CONTENT.into_response();
    }
    match get_tile(&st, z, x, y).await {
        Some(b) => bytes_response(b, "application/x-protobuf"),
        // no network and not downloaded: an empty tile, so the map still renders what it has
        None => StatusCode::NO_CONTENT.into_response(),
    }
}

/* ── routing & search ─────────────────────────────────────── */

#[derive(Deserialize)]
struct RouteQ {
    profile: Option<String>,
    coords: String,
}

async fn route(Query(q): Query<RouteQ>) -> Response {
    if !q.coords.chars().all(|c| c.is_ascii_digit() || ".,;-".contains(c)) {
        return StatusCode::BAD_REQUEST.into_response();
    }
    let profile = match q.profile.as_deref() {
        Some("bike") => "bike",
        Some("foot") => "foot",
        _ => "car",
    };
    let opts = "overview=full&geometries=geojson&steps=true&alternatives=true";
    let mut urls = vec![format!("https://routing.openstreetmap.de/routed-{profile}/route/v1/driving/{}?{opts}", q.coords)];
    if profile == "car" {
        urls.push(format!("https://router.project-osrm.org/route/v1/driving/{}?{opts}", q.coords));
    }
    let mut last = String::new();
    for u in urls {
        match fetch_bytes(&u).await {
            Ok(b) => return bytes_response(b, "application/json"),
            Err(e) => last = e,
        }
    }
    (StatusCode::BAD_GATEWAY, last).into_response()
}

#[derive(Deserialize)]
struct SearchQ {
    q: Option<String>,
    lang: Option<String>,
    lat: Option<f64>,
    lon: Option<f64>,
}

fn photon_lang(l: Option<&str>) -> &'static str {
    match l {
        Some("tr") => "tr",
        Some("de") => "de",
        Some("fr") => "fr",
        _ => "en",
    }
}

async fn search(Query(q): Query<SearchQ>) -> Response {
    let Some(text) = q.q.filter(|s| !s.trim().is_empty()) else { return StatusCode::BAD_REQUEST.into_response() };
    let mut url = reqwest::Url::parse("https://photon.komoot.io/api/").unwrap();
    url.query_pairs_mut().append_pair("q", &text).append_pair("limit", "8").append_pair("lang", photon_lang(q.lang.as_deref()));
    if let (Some(lat), Some(lon)) = (q.lat, q.lon) {
        url.query_pairs_mut().append_pair("lat", &lat.to_string()).append_pair("lon", &lon.to_string());
    }
    match fetch_bytes(url.as_str()).await {
        Ok(b) => bytes_response(b, "application/json"),
        Err(e) => (StatusCode::BAD_GATEWAY, e).into_response(),
    }
}

async fn reverse(Query(q): Query<SearchQ>) -> Response {
    let (Some(lat), Some(lon)) = (q.lat, q.lon) else { return StatusCode::BAD_REQUEST.into_response() };
    let url = format!("https://photon.komoot.io/reverse?lat={lat}&lon={lon}&lang={}", photon_lang(q.lang.as_deref()));
    match fetch_bytes(&url).await {
        Ok(b) => bytes_response(b, "application/json"),
        Err(e) => (StatusCode::BAD_GATEWAY, e).into_response(),
    }
}

/* ── offline regions ──────────────────────────────────────── */

#[derive(Default)]
struct Job {
    total: AtomicU64,
    done: AtomicU64,
    failed: AtomicU64,
    bytes: AtomicU64,
    cancel: AtomicBool,
    finished: AtomicBool,
}

static JOBS: LazyLock<Mutex<HashMap<String, Arc<Job>>>> = LazyLock::new(Default::default);

fn valid_id(id: &str) -> bool {
    !id.is_empty() && id.len() < 40 && id.chars().all(|c| c.is_ascii_alphanumeric() || c == '-')
}

/// Web-mercator tile range covering a lon/lat box at zoom z.
pub fn tile_range(bbox: [f64; 4], z: u32) -> (u32, u32, u32, u32) {
    let n = (1u64 << z) as f64;
    let tx = |lon: f64| (((lon + 180.0) / 360.0 * n).floor().clamp(0.0, n - 1.0)) as u32;
    let ty = |lat: f64| {
        let lat = lat.clamp(-85.0511, 85.0511).to_radians();
        (((1.0 - (lat.tan() + 1.0 / lat.cos()).ln() / std::f64::consts::PI) / 2.0 * n).floor().clamp(0.0, n - 1.0)) as u32
    };
    let [w, s, e, nn] = bbox;
    (tx(w), ty(nn), tx(e), ty(s))
}

pub fn tile_count(bbox: [f64; 4], maxzoom: u32) -> u64 {
    (0..=maxzoom)
        .map(|z| {
            let (x0, y0, x1, y1) = tile_range(bbox, z);
            (x1 - x0 + 1) as u64 * (y1 - y0 + 1) as u64
        })
        .sum()
}

#[derive(Deserialize)]
struct RegionReq {
    name: String,
    bbox: [f64; 4],
    maxzoom: u32,
}

async fn region_start(
    State(st): State<Arc<AppState>>,
    ConnectInfo(peer): ConnectInfo<SocketAddr>,
    Path(id): Path<String>,
    Json(r): Json<RegionReq>,
) -> Response {
    if !peer.ip().is_loopback() {
        return StatusCode::FORBIDDEN.into_response();
    }
    if !valid_id(&id) || r.maxzoom > 14 || r.bbox[0] >= r.bbox[2] || r.bbox[1] >= r.bbox[3] {
        return StatusCode::BAD_REQUEST.into_response();
    }
    if JOBS.lock().unwrap().get(&id).is_some_and(|j| !j.finished.load(Ordering::Relaxed)) {
        return StatusCode::CONFLICT.into_response();
    }
    let total = tile_count(r.bbox, r.maxzoom);
    if total > 3_000_000 {
        return (StatusCode::BAD_REQUEST, "region too large at this detail level").into_response();
    }
    let job = Arc::new(Job::default());
    job.total.store(total, Ordering::Relaxed);
    JOBS.lock().unwrap().insert(id.clone(), job.clone());
    let dir = root(&st).join("regions").join(&id);
    let meta = json!({ "id": id, "name": r.name, "bbox": r.bbox, "maxzoom": r.maxzoom, "tiles": total, "complete": false });
    let _ = std::fs::create_dir_all(&dir);
    let _ = std::fs::write(dir.join("region.json"), meta.to_string());
    let st2 = st.clone();
    tauri::async_runtime::spawn(async move {
        download_region(&st2, &dir, r.bbox, r.maxzoom, &job).await;
        if !job.cancel.load(Ordering::Relaxed) {
            let mut m = meta;
            m["complete"] = json!(job.failed.load(Ordering::Relaxed) == 0);
            m["failed"] = json!(job.failed.load(Ordering::Relaxed));
            let _ = std::fs::write(dir.join("region.json"), m.to_string());
        }
        job.finished.store(true, Ordering::Relaxed);
    });
    StatusCode::ACCEPTED.into_response()
}

async fn download_region(st: &Arc<AppState>, dir: &FsPath, bbox: [f64; 4], maxzoom: u32, job: &Arc<Job>) {
    // style assets first, so labels and icons render offline
    for name in ["liberty", "dark", "positron"] {
        let Ok(b) = cached(root(st).join("styles").join(format!("{name}.json")), &format!("{OFM}/styles/{name}"), Duration::from_secs(86400)).await else { continue };
        let Ok(v) = serde_json::from_slice::<Value>(&b) else { continue };
        if let Some(sprite) = v["sprite"].as_str() {
            let rel = sprite.trim_start_matches(OFM).trim_start_matches('/');
            for suf in [".json", ".png", "@2x.json", "@2x.png"] {
                let p = format!("{rel}{suf}");
                let _ = cached(root(st).join("assets").join(&p), &format!("{OFM}/{p}"), Duration::from_secs(365 * 86400)).await;
            }
        }
        let mut stacks = std::collections::BTreeSet::new();
        for l in v["layers"].as_array().into_iter().flatten() {
            if let Some(f) = l.pointer("/layout/text-font").and_then(|f| f.as_array()) {
                stacks.insert(f.iter().filter_map(|x| x.as_str()).collect::<Vec<_>>().join(","));
            }
        }
        for s in stacks {
            // Latin, Latin Extended (Turkish), Greek, Cyrillic, Arabic
            for start in (0..2048).step_by(256) {
                let p = format!("fonts/{s}/{start}-{}.pbf", start + 255);
                let _ = cached(root(st).join("assets").join(&p), &format!("{OFM}/{}", p.replace(' ', "%20")), Duration::from_secs(365 * 86400)).await;
            }
        }
    }
    let Ok(template) = tile_template(st).await else {
        job.failed.store(job.total.load(Ordering::Relaxed), Ordering::Relaxed);
        return;
    };
    let tiles = (0..=maxzoom).flat_map(move |z| {
        let (x0, y0, x1, y1) = tile_range(bbox, z);
        (x0..=x1).flat_map(move |x| (y0..=y1).map(move |y| (z, x, y)))
    });
    stream::iter(tiles)
        .for_each_concurrent(8, |(z, x, y)| {
            let template = template.clone();
            let job = job.clone();
            async move {
                if job.cancel.load(Ordering::Relaxed) {
                    return;
                }
                let path = dir.join("tiles").join(tile_rel(z, x, y));
                if !path.exists() {
                    let url = template.replace("{z}", &z.to_string()).replace("{x}", &x.to_string()).replace("{y}", &y.to_string());
                    let mut ok = false;
                    for _ in 0..3 {
                        if let Ok(b) = fetch_bytes(&url).await {
                            job.bytes.fetch_add(b.len() as u64, Ordering::Relaxed);
                            write_atomic(&path, &b).await;
                            ok = true;
                            break;
                        }
                        tokio::time::sleep(Duration::from_millis(500)).await;
                    }
                    if !ok {
                        job.failed.fetch_add(1, Ordering::Relaxed);
                    }
                }
                job.done.fetch_add(1, Ordering::Relaxed);
            }
        })
        .await;
}

fn dir_size(p: &FsPath) -> u64 {
    walkdir::WalkDir::new(p).into_iter().filter_map(|e| e.ok()).filter_map(|e| e.metadata().ok()).filter(|m| m.is_file()).map(|m| m.len()).sum()
}

async fn regions(State(st): State<Arc<AppState>>) -> Json<Value> {
    let st2 = st.clone();
    let list = tokio::task::spawn_blocking(move || {
        let mut out = vec![];
        if let Ok(rd) = std::fs::read_dir(root(&st2).join("regions")) {
            for e in rd.filter_map(|e| e.ok()) {
                let Ok(meta) = std::fs::read(e.path().join("region.json")) else { continue };
                let Ok(mut v) = serde_json::from_slice::<Value>(&meta) else { continue };
                let id = v["id"].as_str().unwrap_or_default().to_string();
                if let Some(j) = JOBS.lock().unwrap().get(&id).filter(|j| !j.finished.load(Ordering::Relaxed)) {
                    v["downloading"] = json!(true);
                    v["done"] = json!(j.done.load(Ordering::Relaxed));
                    v["failed"] = json!(j.failed.load(Ordering::Relaxed));
                    v["bytes"] = json!(j.bytes.load(Ordering::Relaxed));
                } else {
                    v["bytes"] = json!(dir_size(&e.path()));
                }
                out.push(v);
            }
        }
        out
    })
    .await
    .unwrap_or_default();
    Json(json!({ "regions": list, "cacheBytes": 0 }))
}

async fn region_delete(State(st): State<Arc<AppState>>, ConnectInfo(peer): ConnectInfo<SocketAddr>, Path(id): Path<String>) -> StatusCode {
    if !peer.ip().is_loopback() || !valid_id(&id) {
        return StatusCode::FORBIDDEN;
    }
    if let Some(j) = JOBS.lock().unwrap().remove(&id) {
        j.cancel.store(true, Ordering::Relaxed);
    }
    let dir = root(&st).join("regions").join(&id);
    // give in-flight writes a moment to stop before removing the folder
    tokio::time::sleep(Duration::from_millis(300)).await;
    match tokio::fs::remove_dir_all(&dir).await {
        Ok(_) => StatusCode::NO_CONTENT,
        Err(e) if e.kind() == std::io::ErrorKind::NotFound => StatusCode::NO_CONTENT,
        Err(_) => StatusCode::INTERNAL_SERVER_ERROR,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn tiles_for_turkey() {
        let tr = [25.6, 35.8, 44.9, 42.2];
        assert_eq!(tile_range(tr, 0), (0, 0, 0, 0));
        let (x0, y0, x1, y1) = tile_range(tr, 6);
        assert!(x0 <= 36 && x1 >= 39 && y0 <= 23 && y1 >= 25);
        assert!(tile_count(tr, 10) < 10_000);
    }
}
