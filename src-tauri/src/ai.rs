//! Optional AI provider connector. toolbox ships no LLM; the user can point it at the Claude API,
//! any OpenAI-compatible endpoint, or a local server (Ollama, LM Studio). The key stays in the
//! local kv store and every call goes out from here, so the page never sees it.
//!
//! POST /api/ai/chat  {system?, messages:[{role, content}]} → plain-text stream of the reply
//! POST /api/ai/test  → one short reply, to check the settings
//! GET  /api/ai/models → model ids the endpoint offers (OpenAI-compatible / Ollama)

use std::{net::SocketAddr, sync::Arc, time::Duration};

use axum::{
    body::Body,
    extract::{ConnectInfo, State},
    http::{header, StatusCode},
    response::{IntoResponse, Response},
    routing::{get, post},
    Json, Router,
};
use futures_util::StreamExt;
use serde::Deserialize;
use serde_json::{json, Value};

use crate::server::AppState;

pub fn router() -> Router<Arc<AppState>> {
    Router::new().route("/chat", post(chat)).route("/test", post(test)).route("/models", get(models))
}

#[derive(Deserialize, Clone)]
struct Provider {
    /// "anthropic" | "openai" (also Ollama, LM Studio and other compatible servers)
    kind: String,
    #[serde(default)]
    base_url: String,
    #[serde(default)]
    api_key: String,
    #[serde(default)]
    model: String,
}

fn provider(st: &AppState) -> Option<Provider> {
    st.kv.get("ai-provider").and_then(|s| serde_json::from_str::<Provider>(&s).ok()).filter(|p| !p.kind.is_empty())
}

#[derive(Deserialize)]
struct ChatReq {
    #[serde(default)]
    system: String,
    messages: Vec<Value>,
}

fn client() -> reqwest::Client {
    reqwest::Client::builder().connect_timeout(Duration::from_secs(10)).build().expect("http client")
}

fn trim_base(u: &str, default: &str) -> String {
    let u = if u.trim().is_empty() { default } else { u.trim() };
    u.trim_end_matches('/').to_string()
}

/// Build the upstream request for either API shape.
fn upstream(p: &Provider, system: &str, messages: &[Value], stream: bool, max_tokens: u32) -> reqwest::RequestBuilder {
    let c = client();
    if p.kind == "anthropic" {
        let base = trim_base(&p.base_url, "https://api.anthropic.com");
        let model = if p.model.is_empty() { "claude-opus-5-5" } else { &p.model };
        let mut body = json!({ "model": model, "max_tokens": max_tokens, "messages": messages, "stream": stream });
        if !system.is_empty() {
            body["system"] = json!(system);
        }
        // when a safety classifier declines, let the API route the same request to a suitable model
        body["fallbacks"] = json!("default");
        c.post(format!("{base}/v1/messages"))
            .header("x-api-key", &p.api_key)
            .header("anthropic-version", "2023-06-01")
            .header("anthropic-beta", "server-side-fallback-2026-07-01")
            .json(&body)
    } else {
        let base = trim_base(&p.base_url, "http://127.0.0.1:11434/v1");
        let mut msgs = vec![];
        if !system.is_empty() {
            msgs.push(json!({ "role": "system", "content": system }));
        }
        msgs.extend(messages.iter().cloned());
        let body = json!({ "model": p.model, "messages": msgs, "stream": stream, "max_tokens": max_tokens });
        let mut r = c.post(format!("{base}/chat/completions")).json(&body);
        if !p.api_key.is_empty() {
            r = r.bearer_auth(&p.api_key);
        }
        r
    }
}

/// Text carried by one SSE `data:` payload, for either API shape.
fn delta_text(kind: &str, data: &str) -> Option<String> {
    let v: Value = serde_json::from_str(data).ok()?;
    if kind == "anthropic" {
        (v["type"] == "content_block_delta" && v["delta"]["type"] == "text_delta").then(|| v["delta"]["text"].as_str().unwrap_or_default().to_string())
    } else {
        v["choices"][0]["delta"]["content"].as_str().map(str::to_string)
    }
}

fn upstream_error(status: reqwest::StatusCode, body: &str) -> Response {
    let msg = serde_json::from_str::<Value>(body)
        .ok()
        .and_then(|v| v["error"]["message"].as_str().or(v["error"].as_str()).map(str::to_string))
        .unwrap_or_else(|| body.chars().take(300).collect());
    (StatusCode::BAD_GATEWAY, format!("{status}: {msg}")).into_response()
}

async fn chat(State(st): State<Arc<AppState>>, ConnectInfo(peer): ConnectInfo<SocketAddr>, Json(req): Json<ChatReq>) -> Response {
    if !peer.ip().is_loopback() {
        return StatusCode::FORBIDDEN.into_response();
    }
    let Some(p) = provider(&st) else { return (StatusCode::PRECONDITION_FAILED, "no AI provider configured").into_response() };
    let res = match upstream(&p, &req.system, &req.messages, true, 16000).send().await {
        Ok(r) => r,
        Err(e) => return (StatusCode::BAD_GATEWAY, e.to_string()).into_response(),
    };
    if !res.status().is_success() {
        let s = res.status();
        return upstream_error(s, &res.text().await.unwrap_or_default());
    }
    let kind = p.kind.clone();
    // Re-emit the provider's SSE as plain text chunks; the UI just appends them.
    let mut buf = String::new();
    let out = res.bytes_stream().map(move |chunk| {
        let chunk = chunk.map_err(std::io::Error::other)?;
        buf.push_str(&String::from_utf8_lossy(&chunk));
        let mut text = String::new();
        while let Some(nl) = buf.find('\n') {
            let line = buf[..nl].trim_end_matches('\r').to_string();
            buf.drain(..=nl);
            if let Some(data) = line.strip_prefix("data:").map(str::trim) {
                if data != "[DONE]" {
                    if let Some(t) = delta_text(&kind, data) {
                        text.push_str(&t);
                    }
                }
            }
        }
        Ok::<_, std::io::Error>(bytes::Bytes::from(text))
    });
    ([(header::CONTENT_TYPE, "text/plain; charset=utf-8"), (header::CACHE_CONTROL, "no-cache")], Body::from_stream(out)).into_response()
}

async fn test(State(st): State<Arc<AppState>>, ConnectInfo(peer): ConnectInfo<SocketAddr>) -> Response {
    if !peer.ip().is_loopback() {
        return StatusCode::FORBIDDEN.into_response();
    }
    let Some(p) = provider(&st) else { return (StatusCode::PRECONDITION_FAILED, "no AI provider configured").into_response() };
    let msgs = [json!({ "role": "user", "content": "Reply with the single word: ready" })];
    let res = match upstream(&p, "", &msgs, false, 2000).timeout(Duration::from_secs(90)).send().await {
        Ok(r) => r,
        Err(e) => return (StatusCode::BAD_GATEWAY, e.to_string()).into_response(),
    };
    let s = res.status();
    let body = res.text().await.unwrap_or_default();
    if !s.is_success() {
        return upstream_error(s, &body);
    }
    let v: Value = serde_json::from_str(&body).unwrap_or_default();
    let text = if p.kind == "anthropic" {
        if v["stop_reason"] == "refusal" {
            "(declined)".to_string()
        } else {
            v["content"].as_array().into_iter().flatten().filter(|b| b["type"] == "text").filter_map(|b| b["text"].as_str()).collect::<String>()
        }
    } else {
        v["choices"][0]["message"]["content"].as_str().unwrap_or_default().to_string()
    };
    Json(json!({ "reply": text, "model": v["model"] })).into_response()
}

async fn models(State(st): State<Arc<AppState>>, ConnectInfo(peer): ConnectInfo<SocketAddr>) -> Response {
    if !peer.ip().is_loopback() {
        return StatusCode::FORBIDDEN.into_response();
    }
    let Some(p) = provider(&st) else { return Json(json!({ "models": [] })).into_response() };
    let (url, anthropic) = if p.kind == "anthropic" {
        (format!("{}/v1/models", trim_base(&p.base_url, "https://api.anthropic.com")), true)
    } else {
        (format!("{}/models", trim_base(&p.base_url, "http://127.0.0.1:11434/v1")), false)
    };
    let mut r = client().get(url).timeout(Duration::from_secs(15));
    r = if anthropic { r.header("x-api-key", &p.api_key).header("anthropic-version", "2023-06-01") } else if p.api_key.is_empty() { r } else { r.bearer_auth(&p.api_key) };
    let Ok(res) = r.send().await else { return Json(json!({ "models": [] })).into_response() };
    let v: Value = res.json().await.unwrap_or_default();
    let ids: Vec<&str> = v["data"].as_array().into_iter().flatten().filter_map(|m| m["id"].as_str()).collect();
    Json(json!({ "models": ids })).into_response()
}

#[cfg(test)]
mod tests {
    use super::delta_text;

    #[test]
    fn parses_both_stream_shapes() {
        assert_eq!(delta_text("anthropic", r#"{"type":"content_block_delta","index":0,"delta":{"type":"text_delta","text":"Hi"}}"#).as_deref(), Some("Hi"));
        assert_eq!(delta_text("anthropic", r#"{"type":"message_start","message":{}}"#), None);
        assert_eq!(delta_text("openai", r#"{"choices":[{"delta":{"content":"Yo"}}]}"#).as_deref(), Some("Yo"));
    }
}
