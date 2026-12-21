//! The state the webview reads while the engine is found and connected, and the commands that start a launch again.
//!
//! A launch is one pass of "find the engine, then connect to it". While it is running or has failed, the engine's
//! connection stays pending and this state says why: the webview polls it and shows the setup screen.
//! `engine_retry` runs the pass again, and the webview runs it every few seconds while the screen shows (D550).
//!
//! A release build uses the engine that the suite installer installed in the runtime folder and connects to the
//! engine service (D549). It never downloads, installs or updates the engine. A development build, or one with
//! `IAD_IAN_PATH` set, starts `ian serve` as its own child, unless a development build sets `IAD_ENGINE=service`.

use std::ffi::OsString;
use std::path::{Path, PathBuf};
use std::sync::Mutex;
use std::sync::atomic::{AtomicBool, Ordering};
use std::thread;

use tauri::Manager;

use crate::engine::{
    self, Connection, EXECUTABLE_VARIABLE, Engine, choose_executable, json_string,
};
use crate::pin::{self, Pin};
use crate::runner::SystemRunner;
use crate::runtime::{self, Installed};
use crate::service::{Failure, HttpProber, Service};
use crate::suite;

/// The environment variable with which a development build uses the engine service: `IAD_ENGINE=service`.
pub const MODE_VARIABLE: &str = "IAD_ENGINE";

/// The name of the file in the application's own data folder that keeps its client registration (D532).
const CLIENT_FILE_NAME: &str = "engine-client.json";

/// Why the engine cannot be used (D550).
#[derive(Debug, Clone, PartialEq, Eq)]
pub enum FailureCase {
    /// The runtime folder holds no engine.
    NotInstalled,
    /// The installed engine, or the running service, is older than the minimum or lacks a feature. The version is
    /// the one found, when it is known.
    TooOld(Option<String>),
    /// The engine is installed and new enough, but did not start or did not answer.
    WouldNotStart,
}

impl FailureCase {
    pub fn name(&self) -> &'static str {
        match self {
            Self::NotInstalled => "not_installed",
            Self::TooOld(_) => "too_old",
            Self::WouldNotStart => "would_not_start",
        }
    }
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub enum SetupState {
    Idle,
    Failed(FailureCase),
}

/// True when the application uses the engine service: a release build without `IAD_IAN_PATH`, or a development
/// build with `IAD_ENGINE=service` (D526).
pub fn uses_service(release: bool, configured: bool, mode: Option<&str>) -> bool {
    !configured && (release || mode == Some("service"))
}

/// Where things are.
#[derive(Debug, Clone)]
struct Context {
    origin: String,
    /// The user's local application data, which holds the runtime folder and the suite installer's folder.
    local_data_dir: PathBuf,
    /// The runtime folder (D549).
    runtime_dir: PathBuf,
    /// The file that keeps the application's client registration (D532).
    client_file: PathBuf,
}

pub struct Setup {
    state: Mutex<SetupState>,
    context: Mutex<Option<Context>>,
    /// True while a launch pass runs, so a second request does nothing.
    busy: AtomicBool,
}

impl Default for Setup {
    fn default() -> Self {
        Self {
            state: Mutex::new(SetupState::Idle),
            context: Mutex::new(None),
            busy: AtomicBool::new(false),
        }
    }
}

fn locked<T>(mutex: &Mutex<T>) -> std::sync::MutexGuard<'_, T> {
    mutex
        .lock()
        .unwrap_or_else(|poisoned| poisoned.into_inner())
}

impl Setup {
    fn set(&self, state: SetupState) {
        *locked(&self.state) = state;
    }

    pub fn state(&self) -> SetupState {
        locked(&self.state).clone()
    }

    /// The document `engine_setup` returns to the webview.
    pub fn to_json(&self) -> String {
        let pin_version = pin::embedded()
            .map(|pin| pin.engine_version)
            .unwrap_or_default();
        let tail = format!(r#","pin_version":{}}}"#, json_string(&pin_version));
        match self.state() {
            SetupState::Idle => format!(r#"{{"state":"idle"{tail}"#),
            SetupState::Failed(case) => {
                let installed = match &case {
                    FailureCase::TooOld(Some(version)) => json_string(version),
                    _ => "null".to_string(),
                };
                format!(
                    r#"{{"state":"failed","case":"{}","installed_version":{installed}{tail}"#,
                    case.name()
                )
            }
        }
    }

    fn fail(&self, case: FailureCase) {
        self.set(SetupState::Failed(case));
    }
}

/// One launch pass: finds the engine and connects to it.
fn run_launch(engine: &Engine, setup: &Setup) {
    let Some(context) = locked(&setup.context).clone() else {
        return;
    };
    if setup.busy.swap(true, Ordering::SeqCst) {
        return;
    }
    launch_pass(engine, setup, &context);
    setup.busy.store(false, Ordering::SeqCst);
}

fn launch_pass(engine: &Engine, setup: &Setup, context: &Context) {
    let release = !cfg!(debug_assertions);
    let configured = std::env::var_os(EXECUTABLE_VARIABLE).filter(|value| !value.is_empty());
    let mode = std::env::var(MODE_VARIABLE).ok();
    // A failed state stays while the pass runs, so the setup screen does not flicker during a check (D550).
    engine.kill_if_running();
    engine.set_service_port(None);
    engine.reset();

    let Ok(pin) = pin::embedded() else {
        eprintln!("engine setup: the engine pin built into this application cannot be read");
        setup.fail(FailureCase::WouldNotStart);
        return;
    };
    if uses_service(release, configured.is_some(), mode.as_deref()) {
        service_pass(engine, setup, context, &pin);
    } else {
        setup.set(SetupState::Idle);
        child_pass(engine, &context.origin, configured);
    }
}

/// Starts `ian serve` as the application's own child, as development builds and `IAD_IAN_PATH` do (D526).
fn child_pass(engine: &Engine, origin: &str, configured: Option<OsString>) {
    let executable = choose_executable(configured, std::env::var_os("PATH"));
    engine.resolve(engine::attempt(engine, origin, &executable));
}

fn service_of<'a>(ian: &'a Path, context: &'a Context, pin: &'a Pin) -> Service<'a> {
    Service {
        ian,
        runner: &SystemRunner,
        prober: &HttpProber,
        client_file: &context.client_file,
        origin: &context.origin,
        minimum: &pin.engine_version,
    }
}

/// Finds the installed engine and connects to the engine service, starting it or registering with it as needed.
fn service_pass(engine: &Engine, setup: &Setup, context: &Context, pin: &Pin) {
    let (installed_version, ian) = match runtime::installed(&context.runtime_dir) {
        Installed::Missing => {
            setup.fail(FailureCase::NotInstalled);
            return;
        }
        Installed::Found {
            engine_version,
            ian,
        } => (engine_version, ian),
    };
    if !runtime::at_least(&installed_version, &pin.engine_version) {
        setup.fail(FailureCase::TooOld(Some(installed_version)));
        return;
    }
    let service = service_of(&ian, context, pin);
    let Ok(status) = service.ensure_running() else {
        setup.fail(FailureCase::WouldNotStart);
        return;
    };
    if Service::is_too_old(&status, &pin.engine_version) {
        setup.fail(FailureCase::TooOld(status.engine_version));
        return;
    }
    let Some(port) = status.port else {
        setup.fail(FailureCase::WouldNotStart);
        return;
    };
    match service.connect(port) {
        Ok(connected) => {
            setup.set(SetupState::Idle);
            engine.set_service_port(Some(port));
            engine.resolve(Connection::Ready {
                base_url: format!("http://127.0.0.1:{port}"),
                token: connected.token,
                keeps_running: true,
            });
        }
        Err(Failure::TooOld) => setup.fail(FailureCase::TooOld(status.engine_version)),
        Err(Failure::WouldNotStart) => setup.fail(FailureCase::WouldNotStart),
    }
}

/// Where things are: the runtime folder and the suite installer's folder in the user's local data, and the
/// application's own data folder.
fn locate(handle: &tauri::AppHandle, origin: String) -> Option<Context> {
    let paths = handle.path();
    let local_data_dir = paths.local_data_dir().ok()?;
    let app_data_dir = paths.app_local_data_dir().ok()?;
    Some(Context {
        origin,
        runtime_dir: runtime::runtime_dir(
            &local_data_dir,
            std::env::var_os(runtime::RUNTIME_VARIABLE),
        ),
        local_data_dir,
        client_file: app_data_dir.join(CLIENT_FILE_NAME),
    })
}

/// The first launch, on its own thread: records where things are, then runs one pass.
pub fn start(handle: tauri::AppHandle, origin: Option<String>) {
    thread::spawn(move || {
        let engine = handle.state::<Engine>();
        let setup = handle.state::<Setup>();
        let Some(origin) = origin else {
            engine::fail_without_origin(&engine);
            return;
        };
        let Some(context) = locate(&handle, origin) else {
            eprintln!("engine setup: the application's data folder cannot be found");
            engine.resolve(Connection::LaunchFailed { reason_code: None });
            return;
        };
        *locked(&setup.context) = Some(context);
        run_launch(&engine, &setup);
    });
}

/// Returns the setup state as JSON.
#[tauri::command(async)]
pub fn engine_setup(setup: tauri::State<'_, Setup>) -> tauri::ipc::Response {
    tauri::ipc::Response::new(setup.to_json())
}

/// Runs the launch again: Check again, and the webview's own check every few seconds (D550).
#[tauri::command(async)]
pub fn engine_retry(handle: tauri::AppHandle) {
    thread::spawn(move || {
        let engine = handle.state::<Engine>();
        let setup = handle.state::<Setup>();
        run_launch(&engine, &setup);
    });
}

/// Starts the suite installer. Returns false when it cannot be found or started, and the webview then opens the
/// download page (D551).
#[tauri::command(async)]
pub fn engine_open_installer(setup: tauri::State<'_, Setup>) -> bool {
    let local_data_dir = locked(&setup.context)
        .as_ref()
        .map(|context| context.local_data_dir.clone());
    local_data_dir.is_some_and(|folder| suite::open_installer(&folder))
}

/// Connects again to the engine service after a request could not reach it, for example because the service
/// restarted on another port (D531). It returns the new outcome; a child engine's outcome is returned as it is.
#[tauri::command(async)]
pub fn engine_reconnect(handle: tauri::AppHandle) -> tauri::ipc::Response {
    let engine = handle.state::<Engine>();
    let setup = handle.state::<Setup>();
    let current = engine.connection();
    let uses_service = matches!(
        current,
        Connection::Ready {
            keeps_running: true,
            ..
        }
    );
    if uses_service {
        run_launch(&engine, &setup);
    }
    tauri::ipc::Response::new(engine.wait_for_connection().to_json())
}

/// Runs `action` with the installed engine's service commands; `None` when no engine is installed yet or the
/// launch has not recorded where things are.
fn with_service<T>(handle: &tauri::AppHandle, action: impl FnOnce(&Service) -> T) -> Option<T> {
    let setup = handle.state::<Setup>();
    let context = locked(&setup.context).clone()?;
    let pin = pin::embedded().ok()?;
    let Installed::Found { ian, .. } = runtime::installed(&context.runtime_dir) else {
        return None;
    };
    Some(action(&service_of(&ian, &context, &pin)))
}

/// How the Engine panel reads the start at login and this application's client ID: `{"login_start":…,
/// "client_id":…}`.
#[tauri::command(async)]
pub fn engine_care(handle: tauri::AppHandle) -> Result<tauri::ipc::Response, String> {
    with_service(&handle, |service| service.care())
        .flatten()
        .map(|care| tauri::ipc::Response::new(care.to_json()))
        .ok_or_else(|| "The engine did not say whether it starts at login.".to_string())
}

/// Turns the start at login on or off, and answers the same document as `engine_care`.
#[tauri::command(async)]
pub fn engine_set_login_start(
    handle: tauri::AppHandle,
    enabled: bool,
) -> Result<tauri::ipc::Response, String> {
    with_service(&handle, |service| service.set_login_start(enabled))
        .flatten()
        .map(|care| tauri::ipc::Response::new(care.to_json()))
        .ok_or_else(|| "The start at login was not changed.".to_string())
}

/// Makes the diagnostic report, and answers the path of the file.
#[tauri::command(async)]
pub fn engine_diagnostics(handle: tauri::AppHandle) -> Result<String, String> {
    with_service(&handle, |service| service.diagnostics())
        .flatten()
        .ok_or_else(|| "The diagnostic report was not made.".to_string())
}

/// How many times a start waits for a service that is ending, and the pause between the checks.
const STOP_WAIT_ATTEMPTS: u32 = 40;
const STOP_WAIT_PAUSE: std::time::Duration = std::time::Duration::from_millis(250);

/// Starts the engine service again after the person stopped it, and answers the new connection. It first waits for a
/// service that is still ending, so the start does not meet it.
#[tauri::command(async)]
pub fn engine_start(handle: tauri::AppHandle) -> tauri::ipc::Response {
    let engine = handle.state::<Engine>();
    let setup = handle.state::<Setup>();
    let _ = with_service(&handle, |service| {
        service.wait_until_stopped(STOP_WAIT_ATTEMPTS, STOP_WAIT_PAUSE)
    });
    run_launch(&engine, &setup);
    tauri::ipc::Response::new(engine.wait_for_connection().to_json())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn the_state_document_names_the_failure_and_the_version_found() {
        let setup = Setup::default();
        let version = pin::embedded().unwrap().engine_version;
        let tail = format!(r#","pin_version":"{version}"}}"#);

        assert_eq!(setup.to_json(), format!(r#"{{"state":"idle"{tail}"#));
        setup.fail(FailureCase::NotInstalled);
        assert_eq!(
            setup.to_json(),
            format!(r#"{{"state":"failed","case":"not_installed","installed_version":null{tail}"#)
        );
        setup.fail(FailureCase::TooOld(Some("0.2.0a13".to_string())));
        assert_eq!(
            setup.to_json(),
            format!(r#"{{"state":"failed","case":"too_old","installed_version":"0.2.0a13"{tail}"#)
        );
        setup.fail(FailureCase::WouldNotStart);
        assert_eq!(
            setup.to_json(),
            format!(
                r#"{{"state":"failed","case":"would_not_start","installed_version":null{tail}"#
            )
        );
    }

    #[test]
    fn only_release_builds_and_the_service_mode_use_the_service() {
        assert!(uses_service(true, false, None));
        assert!(!uses_service(true, true, None));
        assert!(!uses_service(false, false, None));
        assert!(uses_service(false, false, Some("service")));
        assert!(!uses_service(false, true, Some("service")));
    }

    fn context(name: &str) -> Context {
        let local_data_dir = std::env::temp_dir().join(name);
        let _ = std::fs::remove_dir_all(&local_data_dir);
        std::fs::create_dir_all(&local_data_dir).unwrap();
        Context {
            origin: "tauri://localhost".to_string(),
            runtime_dir: runtime::runtime_dir(&local_data_dir, None),
            client_file: local_data_dir.join(CLIENT_FILE_NAME),
            local_data_dir,
        }
    }

    #[test]
    fn an_empty_runtime_folder_is_not_installed() {
        let context = context("iad-setup-not-installed");
        let setup = Setup::default();
        let pin = Pin {
            engine_version: "0.2.0a14".to_string(),
        };

        service_pass(&Engine::default(), &setup, &context, &pin);

        assert_eq!(setup.state(), SetupState::Failed(FailureCase::NotInstalled));
        std::fs::remove_dir_all(&context.local_data_dir).unwrap();
    }

    #[test]
    fn an_installed_engine_older_than_the_minimum_is_too_old() {
        let context = context("iad-setup-too-old");
        std::fs::create_dir_all(&context.runtime_dir).unwrap();
        std::fs::write(
            context.runtime_dir.join("current.json"),
            r#"{"install": "0.2.0a13-1", "engine_version": "0.2.0a13"}"#,
        )
        .unwrap();
        let ian = runtime::install_ian(&context.runtime_dir, "0.2.0a13-1");
        std::fs::create_dir_all(ian.parent().unwrap()).unwrap();
        std::fs::write(&ian, "").unwrap();
        let setup = Setup::default();
        let pin = Pin {
            engine_version: "0.2.0a14".to_string(),
        };

        service_pass(&Engine::default(), &setup, &context, &pin);

        assert_eq!(
            setup.state(),
            SetupState::Failed(FailureCase::TooOld(Some("0.2.0a13".to_string())))
        );
        std::fs::remove_dir_all(&context.local_data_dir).unwrap();
    }

    #[test]
    fn a_launch_with_no_recorded_place_does_nothing() {
        let setup = Setup::default();
        let engine = Engine::default();

        run_launch(&engine, &setup);

        assert_eq!(setup.state(), SetupState::Idle);
        assert!(!setup.busy.load(Ordering::SeqCst));
    }
}
