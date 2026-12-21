//! Remote control input: the Hub forwards mouse/keyboard events from a member this PC's user has
//! allowed, and the page posts them here (loopback only). Coordinates are 0..1 of the primary
//! screen. Windows only; elsewhere the endpoint answers 501.

use std::{net::SocketAddr, sync::Arc};

use axum::{extract::ConnectInfo, http::StatusCode, routing::post, Json, Router};
use serde::Deserialize;

use crate::server::AppState;

pub fn router() -> Router<Arc<AppState>> {
    Router::new().route("/", post(input))
}

#[derive(Deserialize, Debug)]
#[serde(tag = "kind", rename_all = "lowercase")]
pub enum Ev {
    Move { x: f64, y: f64 },
    Down { x: f64, y: f64, button: u8 },
    Up { x: f64, y: f64, button: u8 },
    Wheel { dy: f64, dx: f64 },
    Key { code: String, down: bool },
    Text { text: String },
}

async fn input(ConnectInfo(peer): ConnectInfo<SocketAddr>, Json(evs): Json<Vec<Ev>>) -> StatusCode {
    if !peer.ip().is_loopback() {
        return StatusCode::FORBIDDEN;
    }
    #[cfg(windows)]
    {
        for e in &evs {
            win::send(e);
        }
        StatusCode::NO_CONTENT
    }
    #[cfg(not(windows))]
    {
        let _ = evs;
        StatusCode::NOT_IMPLEMENTED
    }
}

/// KeyboardEvent.code → Windows virtual-key code.
pub fn vk(code: &str) -> Option<u16> {
    if let Some(c) = code.strip_prefix("Key") {
        return c.bytes().next().filter(|b| b.is_ascii_uppercase()).map(|b| b as u16);
    }
    if let Some(d) = code.strip_prefix("Digit") {
        return d.bytes().next().filter(|b| b.is_ascii_digit()).map(|b| b as u16);
    }
    if let Some(f) = code.strip_prefix('F').and_then(|n| n.parse::<u16>().ok()).filter(|n| (1..=24).contains(n)) {
        return Some(0x6F + f);
    }
    if let Some(n) = code.strip_prefix("Numpad").and_then(|n| n.parse::<u16>().ok()) {
        return Some(0x60 + n);
    }
    Some(match code {
        "Enter" | "NumpadEnter" => 0x0D,
        "Escape" => 0x1B,
        "Backspace" => 0x08,
        "Tab" => 0x09,
        "Space" => 0x20,
        "ShiftLeft" => 0xA0,
        "ShiftRight" => 0xA1,
        "ControlLeft" => 0xA2,
        "ControlRight" => 0xA3,
        "AltLeft" => 0xA4,
        "AltRight" => 0xA5,
        "MetaLeft" => 0x5B,
        "MetaRight" => 0x5C,
        "CapsLock" => 0x14,
        "ArrowLeft" => 0x25,
        "ArrowUp" => 0x26,
        "ArrowRight" => 0x27,
        "ArrowDown" => 0x28,
        "Insert" => 0x2D,
        "Delete" => 0x2E,
        "Home" => 0x24,
        "End" => 0x23,
        "PageUp" => 0x21,
        "PageDown" => 0x22,
        "Minus" => 0xBD,
        "Equal" => 0xBB,
        "BracketLeft" => 0xDB,
        "BracketRight" => 0xDD,
        "Backslash" => 0xDC,
        "Semicolon" => 0xBA,
        "Quote" => 0xDE,
        "Comma" => 0xBC,
        "Period" => 0xBE,
        "Slash" => 0xBF,
        "Backquote" => 0xC0,
        "IntlBackslash" => 0xE2,
        "PrintScreen" => 0x2C,
        "ContextMenu" => 0x5D,
        _ => return None,
    })
}

#[cfg(windows)]
mod win {
    use super::{vk, Ev};
    use windows::Win32::UI::Input::KeyboardAndMouse::*;

    fn mouse(flags: MOUSE_EVENT_FLAGS, x: f64, y: f64, data: i32) -> INPUT {
        INPUT {
            r#type: INPUT_MOUSE,
            Anonymous: INPUT_0 {
                mi: MOUSEINPUT { dx: (x.clamp(0.0, 1.0) * 65535.0) as i32, dy: (y.clamp(0.0, 1.0) * 65535.0) as i32, mouseData: data as u32, dwFlags: flags, time: 0, dwExtraInfo: 0 },
            },
        }
    }
    fn key(vk: u16, scan: u16, flags: KEYBD_EVENT_FLAGS) -> INPUT {
        INPUT { r#type: INPUT_KEYBOARD, Anonymous: INPUT_0 { ki: KEYBDINPUT { wVk: VIRTUAL_KEY(vk), wScan: scan, dwFlags: flags, time: 0, dwExtraInfo: 0 } } }
    }

    pub fn send(e: &Ev) {
        let abs = MOUSEEVENTF_ABSOLUTE | MOUSEEVENTF_MOVE;
        let inputs: Vec<INPUT> = match e {
            Ev::Move { x, y } => vec![mouse(abs, *x, *y, 0)],
            Ev::Down { x, y, button } | Ev::Up { x, y, button } => {
                let down = matches!(e, Ev::Down { .. });
                let f = match (button, down) {
                    (0, true) => MOUSEEVENTF_LEFTDOWN,
                    (0, false) => MOUSEEVENTF_LEFTUP,
                    (1, true) => MOUSEEVENTF_MIDDLEDOWN,
                    (1, false) => MOUSEEVENTF_MIDDLEUP,
                    (_, true) => MOUSEEVENTF_RIGHTDOWN,
                    (_, false) => MOUSEEVENTF_RIGHTUP,
                };
                vec![mouse(abs, *x, *y, 0), mouse(f, 0.0, 0.0, 0)]
            }
            Ev::Wheel { dy, dx } => {
                let mut v = vec![];
                if *dy != 0.0 {
                    v.push(mouse(MOUSEEVENTF_WHEEL, 0.0, 0.0, (-dy * 1.2) as i32));
                }
                if *dx != 0.0 {
                    v.push(mouse(MOUSEEVENTF_HWHEEL, 0.0, 0.0, (dx * 1.2) as i32));
                }
                v
            }
            Ev::Key { code, down } => match vk(code) {
                Some(k) => vec![key(k, 0, if *down { KEYBD_EVENT_FLAGS(0) } else { KEYEVENTF_KEYUP })],
                None => vec![],
            },
            // characters typed with layouts the key map can't express (ğ, ş, emoji…)
            Ev::Text { text } => text.encode_utf16().flat_map(|u| [key(0, u, KEYEVENTF_UNICODE), key(0, u, KEYEVENTF_UNICODE | KEYEVENTF_KEYUP)]).collect(),
        };
        if !inputs.is_empty() {
            unsafe {
                SendInput(&inputs, std::mem::size_of::<INPUT>() as i32);
            }
        }
    }
}

#[cfg(test)]
mod tests {
    use super::vk;
    #[test]
    fn key_codes() {
        assert_eq!(vk("KeyA"), Some(0x41));
        assert_eq!(vk("Digit7"), Some(0x37));
        assert_eq!(vk("F5"), Some(0x74));
        assert_eq!(vk("Enter"), Some(0x0D));
        assert_eq!(vk("Numpad3"), Some(0x63));
        assert_eq!(vk("Nope"), None);
    }
}
