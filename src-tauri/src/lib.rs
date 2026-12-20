mod server;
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

pub fn run() {
    let data_dir = storage::data_dir();
    let kv = storage::Kv::open(&data_dir).expect("cannot create data directory");
    let dev = tauri::is_dev();

    let (state, listener) = tauri::async_runtime::block_on(async {
        let listener = server::bind_loopback().await.expect("cannot bind loopback");
        let port = listener.local_addr().unwrap().port();
        (server::new_state(server::new_token(), port, kv, dev), listener)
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

    let window_url = if dev { "http://localhost:5173/".to_string() } else { state.login_url() };

    tauri::Builder::default()
        .plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| show_main(app)))
        .setup(move |app| {
            WebviewWindowBuilder::new(app, "main", WebviewUrl::External(window_url.parse()?))
                .title("toolbox")
                .inner_size(1280.0, 820.0)
                .min_inner_size(720.0, 480.0)
                .center()
                .build()?;

            let open = MenuItem::with_id(app, "open", "Open toolbox", true, None::<&str>)?;
            let browser = MenuItem::with_id(app, "browser", "Open in browser", true, None::<&str>)?;
            let quit = MenuItem::with_id(app, "quit", "Quit", true, None::<&str>)?;
            let menu = Menu::with_items(app, &[&open, &browser, &quit])?;
            let login = state.login_url();
            let mut tray = TrayIconBuilder::new()
                .tooltip("toolbox")
                .menu(&menu)
                .on_menu_event(move |app, ev| match ev.id().as_ref() {
                    "open" => show_main(app),
                    "browser" => {
                        let _ = webbrowser::open(&login);
                    }
                    "quit" => app.exit(0),
                    _ => {}
                });
            if let Some(icon) = app.default_window_icon() {
                tray = tray.icon(icon.clone());
            }
            tray.build(app)?;
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running toolbox");
}
