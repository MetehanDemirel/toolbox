//! Web permission policy for the app window (WebView2).
//!
//! WebView2 normally remembers a "Block" answer forever, and toolbox has no browser chrome to undo
//! it, so one wrong click soft-locked a feature. Instead the user's choice lives in the `permissions`
//! kv key ({kind: "allow" | "deny" | "ask"}), every request is answered from it, nothing is saved
//! into the WebView2 profile, and any stale saved state is cleared on launch.

use std::sync::Arc;

use crate::server::AppState;

/// The policy for one permission kind; "ask" (or missing) shows WebView2's own prompt.
pub fn policy(st: &AppState, kind: &str) -> String {
    st.kv
        .get("permissions")
        .and_then(|s| serde_json::from_str::<serde_json::Value>(&s).ok())
        .and_then(|v| v[kind].as_str().map(str::to_string))
        .unwrap_or_else(|| "ask".into())
}

#[cfg(windows)]
pub fn install(window: &tauri::WebviewWindow, st: Arc<AppState>) {
    let _ = window.with_webview(move |wv| unsafe {
        use webview2_com::Microsoft::Web::WebView2::Win32::*;
        use webview2_com::{GetNonDefaultPermissionSettingsCompletedHandler, PermissionRequestedEventHandler};
        use windows::core::Interface;

        let Ok(core) = wv.controller().CoreWebView2() else { return };

        let name = |k: COREWEBVIEW2_PERMISSION_KIND| match k {
            COREWEBVIEW2_PERMISSION_KIND_CAMERA => "camera",
            COREWEBVIEW2_PERMISSION_KIND_MICROPHONE => "microphone",
            COREWEBVIEW2_PERMISSION_KIND_CLIPBOARD_READ => "clipboard",
            COREWEBVIEW2_PERMISSION_KIND_NOTIFICATIONS => "notifications",
            COREWEBVIEW2_PERMISSION_KIND_GEOLOCATION => "location",
            COREWEBVIEW2_PERMISSION_KIND_LOCAL_FONTS => "fonts",
            COREWEBVIEW2_PERMISSION_KIND_FILE_READ_WRITE => "files",
            COREWEBVIEW2_PERMISSION_KIND_MULTIPLE_AUTOMATIC_DOWNLOADS => "downloads",
            COREWEBVIEW2_PERMISSION_KIND_WINDOW_MANAGEMENT => "windows",
            _ => "other",
        };

        let handler = PermissionRequestedEventHandler::create(Box::new(move |_, args| {
            let Some(args) = args else { return Ok(()) };
            let mut kind = COREWEBVIEW2_PERMISSION_KIND_UNKNOWN_PERMISSION;
            args.PermissionKind(&mut kind)?;
            let state = match policy(&st, name(kind)).as_str() {
                "allow" => COREWEBVIEW2_PERMISSION_STATE_ALLOW,
                "deny" => COREWEBVIEW2_PERMISSION_STATE_DENY,
                _ => COREWEBVIEW2_PERMISSION_STATE_DEFAULT,
            };
            args.SetState(state)?;
            if let Ok(a3) = args.cast::<ICoreWebView2PermissionRequestedEventArgs3>() {
                let _ = a3.SetSavesInProfile(false);
            }
            Ok(())
        }));
        let mut token = Default::default();
        let _ = core.add_PermissionRequested(&handler, &mut token);

        // Clear anything a previous version let WebView2 persist (e.g. a "Block" click).
        let Ok(profile) = core.cast::<ICoreWebView2_13>().and_then(|c| c.Profile()) else { return };
        let Ok(p4) = profile.cast::<ICoreWebView2Profile4>() else { return };
        let p4b = p4.clone();
        let done = GetNonDefaultPermissionSettingsCompletedHandler::create(Box::new(move |_, view| {
            let Some(view) = view else { return Ok(()) };
            let mut n = 0u32;
            view.Count(&mut n)?;
            for i in 0..n {
                let s = view.GetValueAtIndex(i)?;
                let mut kind = COREWEBVIEW2_PERMISSION_KIND_UNKNOWN_PERMISSION;
                let mut origin = windows::core::PWSTR::null();
                s.PermissionKind(&mut kind)?;
                s.PermissionOrigin(&mut origin)?;
                let _ = p4b.SetPermissionState(kind, windows::core::PCWSTR(origin.0), COREWEBVIEW2_PERMISSION_STATE_DEFAULT, None);
            }
            Ok(())
        }));
        let _ = p4.GetNonDefaultPermissionSettings(&done);
    });
}

#[cfg(not(windows))]
pub fn install(_window: &tauri::WebviewWindow, _st: Arc<AppState>) {}
