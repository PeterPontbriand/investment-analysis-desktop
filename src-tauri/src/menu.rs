//! The macOS application menu, with a Quit item that asks the question the close button asks.
//!
//! Tauri's default Quit item ends the application without raising the window's close request, so Cmd+Q, Quit in the
//! menu and Quit from the Dock would skip the "a refresh is running" question the window's close button raises. This
//! menu replaces the default one on macOS only: every item is Tauri's own predefined item (so the system words them),
//! except Quit, which closes the main window. Closing the window raises the same close request, which the page
//! answers; with no window left, the application exits.
//!
//! The module is built on every platform so that every CI runner checks it compiles; only macOS installs it.

use tauri::menu::{Menu, MenuEvent, MenuItem, PredefinedMenuItem, Submenu};
use tauri::{AppHandle, Manager, Wry};

/// The id of the custom Quit item.
pub const QUIT_ID: &str = "quit-through-the-window";

/// Builds the menu: the application, Edit and Window menus.
pub fn build(handle: &AppHandle<Wry>, product_name: &str) -> tauri::Result<Menu<Wry>> {
    let quit = MenuItem::with_id(
        handle,
        QUIT_ID,
        format!("Quit {product_name}"),
        true,
        Some("CmdOrCtrl+Q"),
    )?;
    let separator = PredefinedMenuItem::separator(handle)?;
    let application = Submenu::with_items(
        handle,
        product_name,
        true,
        &[
            &PredefinedMenuItem::about(handle, None, None)?,
            &separator,
            &PredefinedMenuItem::services(handle, None)?,
            &separator,
            &PredefinedMenuItem::hide(handle, None)?,
            &PredefinedMenuItem::hide_others(handle, None)?,
            &PredefinedMenuItem::show_all(handle, None)?,
            &separator,
            &quit,
        ],
    )?;
    let edit = Submenu::with_items(
        handle,
        "Edit",
        true,
        &[
            &PredefinedMenuItem::undo(handle, None)?,
            &PredefinedMenuItem::redo(handle, None)?,
            &separator,
            &PredefinedMenuItem::cut(handle, None)?,
            &PredefinedMenuItem::copy(handle, None)?,
            &PredefinedMenuItem::paste(handle, None)?,
            &PredefinedMenuItem::select_all(handle, None)?,
        ],
    )?;
    let window = Submenu::with_items(
        handle,
        "Window",
        true,
        &[
            &PredefinedMenuItem::minimize(handle, None)?,
            &PredefinedMenuItem::maximize(handle, None)?,
            &separator,
            &PredefinedMenuItem::close_window(handle, None)?,
        ],
    )?;
    Menu::with_items(handle, &[&application, &edit, &window])
}

/// Asks the main window to close, which raises the close request the page answers. Returns false when there is no
/// main window, or when it could not be asked, so the caller lets the application exit.
pub fn ask_main_window_to_close(handle: &AppHandle<Wry>) -> bool {
    let Some(window) = handle.get_webview_window("main") else {
        return false;
    };
    match window.close() {
        Ok(()) => true,
        Err(error) => {
            eprintln!("quit: the main window could not be asked to close: {error}");
            false
        }
    }
}

/// Quit asks the main window to close; without a main window the application exits at once.
pub fn handle_event(handle: &AppHandle<Wry>, event: MenuEvent) {
    if event.id().as_ref() != QUIT_ID {
        return;
    }
    if !ask_main_window_to_close(handle) {
        handle.exit(0);
    }
}

/// Installs the menu on macOS. Windows and Linux have no application menu.
pub fn install(app: &mut tauri::App<Wry>) {
    if !cfg!(target_os = "macos") {
        return;
    }
    let handle = app.handle().clone();
    let name = app
        .config()
        .product_name
        .clone()
        .unwrap_or_else(|| "Investment Analysis Desktop".to_string());
    match build(&handle, &name) {
        Ok(menu) => {
            if let Err(error) = app.set_menu(menu) {
                eprintln!("menu: the application menu could not be set: {error}");
                return;
            }
            app.on_menu_event(handle_event);
        }
        Err(error) => eprintln!("menu: the application menu could not be built: {error}"),
    }
}
