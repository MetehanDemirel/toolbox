mod ai;
mod docs;
mod drop;
mod geo;
mod hub;
mod input;
mod models;
mod native;
mod perms;
mod server;
mod share;
mod storage;

use tauri::{
    menu::{Menu, MenuItem},
    tray::TrayIconBuilder,
    Manager, WebviewUrl, WebviewWindowBuilder,
};

fn show_main(app: &tauri::AppHandle) {
    if let Some(w) = app.get_webview_window("main") {
        let _ = w.unminimize();
        let _ = w.show();
        let _ = w.set_focus();
    }
}

/// Tell the UI to do something (it listens for `tb:command` events).
fn ui_command(app: &tauri::AppHandle, cmd: &str) {
    show_main(app);
    if let Some(w) = app.get_webview_window("main") {
        let _ = w.eval(format!("window.dispatchEvent(new CustomEvent('tb:command', {{ detail: {cmd:?} }}))"));
    }
}

fn hotkey_settings(kv: &storage::Kv) -> (String, String, String) {
    let v = kv.get("hotkeys").and_then(|s| serde_json::from_str::<serde_json::Value>(&s).ok()).unwrap_or_default();
    let get = |k: &str, d: &str| v[k].as_str().unwrap_or(d).to_string();
    (get("palette", "Alt+Space"), get("screenshot", "Ctrl+Shift+S"), get("clipboard", "Alt+Shift+V"))
}

pub fn run() {
    let data_dir = storage::data_dir();
    let kv = storage::Kv::open(&data_dir).expect("cannot create data directory");
    let dev = tauri::is_dev();

    let (state, listener) = tauri::async_runtime::block_on(async {
        let listener = server::bind_loopback().await.expect("cannot bind loopback");
        let port = listener.local_addr().unwrap().port();
        // Paired phones keep working across restarts: the session token persists until the user
        // signs all devices out (Settings › Network), which deletes it.
        let token = kv.get("session-token").and_then(|t| serde_json::from_str::<String>(&t).ok()).filter(|t| t.len() == 48).unwrap_or_else(|| {
            let t = server::new_token();
            let _ = kv.set("session-token", &serde_json::to_string(&t).unwrap());
            t
        });
        (server::new_state(token, port, kv, dev, data_dir.clone()), listener)
    });
    server::serve(listener, server::router(state.clone()), None);

    // restore LAN sharing if the user left it on
    let lan_on = state
        .kv
        .get("network")
        .and_then(|s| serde_json::from_str::<serde_json::Value>(&s).ok())
        .is_some_and(|v| v["lan"] == true);
    if lan_on {
        let st = state.clone();
        tauri::async_runtime::spawn(async move {
            if let Err(e) = server::set_lan(&st, true).await {
                eprintln!("LAN restore failed: {e}");
            }
        });
    }

    // `app=1` tells the UI it runs in the borderless app window and should draw its own title bar
    let window_url = if dev { "http://localhost:5173/?app=1".to_string() } else { format!("{}&app=1", state.login_url()) };
    let app_state = state.clone();

    // Clipboard history is opt-in and off by default.
    state.native.clipboard.lock().unwrap().enabled = state.kv.get("clipboard-enabled").is_some_and(|v| v == "true");
    native::spawn_clipboard_watcher(state.clone());
    hub::restore(&state);
    server::spawn_lan_watchdog(state.clone());
    let (hk_palette, hk_shot, hk_clip) = hotkey_settings(&state.kv);
    let shot_state = state.clone();
    let close_state = state.clone();

    tauri::Builder::default()
        .plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| show_main(app)))
        .plugin({
            use tauri_plugin_global_shortcut::{Builder, Shortcut, ShortcutState};
            let parse = |k: &str| k.parse::<Shortcut>().ok();
            let (p, s, c) = (parse(&hk_palette), parse(&hk_shot), parse(&hk_clip));
            let st = shot_state.clone();
            Builder::new()
                .with_handler(move |app, shortcut, event| {
                    if event.state() != ShortcutState::Pressed {
                        return;
                    }
                    let is = |k: &Option<Shortcut>| k.as_ref() == Some(shortcut);
                    if is(&s) {
                        // Capture before our window comes to the front.
                        if let Ok(png) = native::capture_png() {
                            *st.last_shot.lock().unwrap() = Some(png);
                        }
                        ui_command(app, "/t/screenshot?hotkey=1");
                    } else if is(&c) {
                        if st.native.clipboard.lock().unwrap().enabled {
                            ui_command(app, "/t/clipboard-history");
                        }
                    } else if is(&p) {
                        ui_command(app, "palette");
                    }
                })
                .build()
        })
        .setup(move |app| {
            {
                use tauri_plugin_global_shortcut::GlobalShortcutExt;
                for k in [&hk_palette, &hk_shot, &hk_clip] {
                    if let Err(e) = app.global_shortcut().register(k.as_str()) {
                        eprintln!("hotkey {k} unavailable: {e}");
                    }
                }
            }
            let win = WebviewWindowBuilder::new(app, "main", WebviewUrl::External(window_url.parse()?))
                .title("toolbox")
                .inner_size(1280.0, 820.0)
                .min_inner_size(720.0, 480.0)
                .center()
                .decorations(false)
                .build()?;
            let _ = app_state.app.set(app.handle().clone());
            perms::install(&win, state.clone());
            win.on_window_event({
                    let app = app.handle().clone();
                    let st = close_state.clone();
                    move |ev| {
                        if let tauri::WindowEvent::CloseRequested { api, .. } = ev {
                            // Default: closing quits completely (server, LAN sharing and helpers stop).
                            // "Keep running in the tray" is an opt-in setting.
                            if st.kv.get("close-to-tray").is_some_and(|v| v == "true") {
                                api.prevent_close();
                                if let Some(w) = app.get_webview_window("main") {
                                    let _ = w.hide();
                                }
                            } else {
                                app.exit(0);
                            }
                        }
                    }
                });

            let open = MenuItem::with_id(app, "open", "Open toolbox", true, None::<&str>)?;
            let shot = MenuItem::with_id(app, "shot", "Screenshot", true, None::<&str>)?;
            let browser = MenuItem::with_id(app, "browser", "Open in browser", true, None::<&str>)?;
            let quit = MenuItem::with_id(app, "quit", "Quit", true, None::<&str>)?;
            let menu = Menu::with_items(app, &[&open, &shot, &browser, &quit])?;
            let tray_state = state.clone();
            let login = state.login_url();
            let mut tray = TrayIconBuilder::new()
                .tooltip("toolbox")
                .menu(&menu)
                .on_menu_event(move |app, ev| match ev.id().as_ref() {
                    "open" => show_main(app),
                    "shot" => {
                        if let Ok(png) = native::capture_png() {
                            *tray_state.last_shot.lock().unwrap() = Some(png);
                        }
                        ui_command(app, "/t/screenshot?hotkey=1");
                    }
                    "browser" => {
                        let _ = webbrowser::open(&login);
                    }
                    "quit" => app.exit(0),
                    _ => {}
                });
            if let Some(icon) = app.default_window_icon() {
                tray = tray.icon(icon.clone());
            }
            tray = tray.on_tray_icon_event(|t, ev| {
                if let tauri::tray::TrayIconEvent::Click { button: tauri::tray::MouseButton::Left, button_state: tauri::tray::MouseButtonState::Up, .. } = ev {
                    show_main(t.app_handle());
                }
            });
            tray.build(app)?;
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running toolbox");
}
