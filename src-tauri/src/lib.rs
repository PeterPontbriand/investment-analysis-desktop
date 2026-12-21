mod engine;
mod menu;
mod pin;
mod runner;
mod runtime;
mod service;
mod setup;
mod suite;

use std::thread;
use std::time::Duration;

use tauri::{Manager, RunEvent};

/// The origin of the main webview's URL. The window finishes loading after `setup` returns, and a webview that has
/// not navigated yet reports `about:blank`, so this waits a few seconds for a URL that has an origin.
fn main_window_origin(handle: &tauri::AppHandle) -> Option<String> {
    for _ in 0..100 {
        let origin = handle
            .get_webview_window("main")
            .and_then(|window| window.url().ok())
            .and_then(|url| engine::origin_of(&url));
        if origin.is_some() {
            return origin;
        }
        thread::sleep(Duration::from_millis(100));
    }
    None
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let builder = tauri::Builder::default().plugin(tauri_plugin_opener::init());

    #[cfg(feature = "e2e")]
    let builder = builder.plugin(tauri_plugin_wdio_webdriver::init());

    let application = builder
        .manage(engine::Engine::default())
        .manage(setup::Setup::default())
        .invoke_handler(tauri::generate_handler![
            engine::engine_connection,
            engine::engine_status,
            setup::engine_setup,
            setup::engine_retry,
            setup::engine_open_installer,
            setup::engine_reconnect,
            setup::engine_care,
            setup::engine_set_login_start,
            setup::engine_diagnostics,
            setup::engine_start
        ])
        .setup(|app| {
            menu::install(app);
            let handle = app.handle().clone();
            thread::spawn(move || {
                let origin = main_window_origin(&handle);
                setup::start(handle, origin);
            });
            Ok(())
        })
        .build(tauri::generate_context!())
        .expect("error while building the application");

    application.run(|handle, event| {
        match event {
            // Quit from the Dock (and the system's own quit requests) ask the application to exit without going through
            // the Quit menu item. While the main window is open, hold the exit and close the window instead, which
            // raises the close request the page answers (the "a refresh is running" question). When the last window
            // is gone the exit request carries no code and no window is left, so it goes ahead.
            RunEvent::ExitRequested {
                code: None, api, ..
            } => {
                if menu::ask_main_window_to_close(handle) {
                    api.prevent_exit();
                }
            }
            RunEvent::Exit => handle.state::<engine::Engine>().close_standard_input(),
            _ => {}
        }
    });
}
