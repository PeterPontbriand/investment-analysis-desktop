//! The state the webview reads while the engine is set up, and the commands that start a launch again.
//!
//! A launch is one pass of "install the engine if it must be installed, then connect to it". While it is running or
//! has failed, the engine's connection stays pending and this state says why: the webview polls it and shows the setup
//! screen. `engine_retry` runs the pass again and `engine_repair` first deletes the installs and the marker.
//!
//! A release build installs the pinned engine into the shared runtime folder and connects to the engine service
//! (D526 to D535). A development build, or one with `IAD_IAN_PATH` set, starts `ian serve` as its own child, unless
//! a development build sets `IAD_ENGINE=service`.

use std::ffi::OsString;
use std::fs;
use std::io;
use std::path::{Path, PathBuf};
use std::sync::Mutex;
use std::sync::atomic::{AtomicBool, Ordering};
use std::thread;
use std::time::Duration;

use tauri::Manager;

use crate::download::HttpFetcher;
use crate::engine::{
    self, Choice, Connection, EXECUTABLE_VARIABLE, Engine, choose_executable, json_string,
};
use crate::install::{self, FailureCase, Install, Step, SystemRunner};
use crate::pin::{self, Pin};
use crate::runtime;
use crate::service::{self, Failure, HttpProber, Service};

/// The environment variable with which a development build uses the engine service: `IAD_ENGINE=service`.
pub const MODE_VARIABLE: &str = "IAD_ENGINE";

/// How often the service's status is read while an update waits for a refresh (D530).
const UPDATE_WAIT_INTERVAL: Duration = Duration::from_secs(5);

/// The name of the file in the application's own data folder that keeps its client registration (D532).
const CLIENT_FILE_NAME: &str = "engine-client.json";

/// The folder of the application's own data where earlier versions installed the engine (D528).
const OLD_ENGINE_FOLDER_NAME: &str = "engine";

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum SetupState {
    Idle,
    Installing(Step),
    /// The running service needs an update, which waits until no refresh runs or waits (D530).
    Waiting,
    Failed {
        case: FailureCase,
        repair: bool,
    },
}

/// Whether Repair applies to a failure: always for a failed check, and for an engine that will not start when
/// something of an earlier install is there. A missing connection is cured by trying again.
pub fn repair_applies(case: FailureCase, install_exists: bool) -> bool {
    match case {
        FailureCase::Offline => false,
        FailureCase::CheckFailed => true,
        FailureCase::WouldNotStart => install_exists,
    }
}

/// True when the application uses the engine service: a release build without `IAD_IAN_PATH`, or a development
/// build with `IAD_ENGINE=service` (D526).
pub fn uses_service(release: bool, configured: bool, mode: Option<&str>) -> bool {
    !configured && (release || mode == Some("service"))
}

/// Where the install happens and which `uv` runs it.
#[derive(Debug, Clone)]
struct Context {
    origin: String,
    /// The shared runtime folder (D527).
    engine_dir: PathBuf,
    /// The application's own local data folder, which holds the old engine folder (D528).
    app_data_dir: PathBuf,
    /// The file that keeps the application's client registration (D532).
    client_file: PathBuf,
    uv: PathBuf,
}

pub struct Setup {
    state: Mutex<SetupState>,
    context: Mutex<Option<Context>>,
    /// True while a launch pass runs, so a second request does nothing.
    busy: AtomicBool,
    /// Set by Update now: the update stops a running refresh instead of waiting for it.
    update_now: AtomicBool,
}

impl Default for Setup {
    fn default() -> Self {
        Self {
            state: Mutex::new(SetupState::Idle),
            context: Mutex::new(None),
            busy: AtomicBool::new(false),
            update_now: AtomicBool::new(false),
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
        *locked(&self.state)
    }

    /// The document `engine_setup` returns to the webview.
    pub fn to_json(&self) -> String {
        let pin_version = pin::embedded()
            .map(|pin| pin.engine_version)
            .unwrap_or_default();
        let tail = format!(r#","pin_version":{}}}"#, json_string(&pin_version));
        match self.state() {
            SetupState::Idle => format!(r#"{{"state":"idle"{tail}"#),
            SetupState::Installing(step) => {
                format!(r#"{{"state":"installing","step":"{}"{tail}"#, step.name())
            }
            SetupState::Waiting => format!(r#"{{"state":"waiting"{tail}"#),
            SetupState::Failed { case, repair } => format!(
                r#"{{"state":"failed","case":"{}","repair":{repair}{tail}"#,
                case.name()
            ),
        }
    }

    fn fail(&self, case: FailureCase, repair: bool) {
        self.set(SetupState::Failed { case, repair });
    }
}

/// One launch pass: installs the managed engine when a release build needs it, then connects to the engine.
fn run_launch(engine: &Engine, setup: &Setup, repair: bool) {
    let Some(context) = locked(&setup.context).clone() else {
        return;
    };
    if setup.busy.swap(true, Ordering::SeqCst) {
        return;
    }
    launch_pass(engine, setup, &context, repair);
    setup.busy.store(false, Ordering::SeqCst);
}

fn launch_pass(engine: &Engine, setup: &Setup, context: &Context, repair: bool) {
    let release = !cfg!(debug_assertions);
    let configured = std::env::var_os(EXECUTABLE_VARIABLE).filter(|value| !value.is_empty());
    let mode = std::env::var(MODE_VARIABLE).ok();
    setup.set(SetupState::Idle);
    setup.update_now.store(false, Ordering::SeqCst);
    engine.kill_if_running();
    engine.set_service_port(None);
    engine.reset();

    let Ok(pin) = pin::embedded() else {
        eprintln!("engine setup: the engine pin built into this application cannot be read");
        setup.fail(FailureCase::WouldNotStart, false);
        return;
    };
    if uses_service(release, configured.is_some(), mode.as_deref()) {
        service_pass(engine, setup, context, &pin, release, repair);
    } else {
        child_pass(engine, &context.origin, configured, release);
    }
}

/// Starts `ian serve` as the application's own child, as development builds and `IAD_IAN_PATH` do (D526).
fn child_pass(engine: &Engine, origin: &str, configured: Option<OsString>, release: bool) {
    match choose_executable(configured, std::env::var_os("PATH"), release, None) {
        Choice::Run(executable) => engine.resolve(engine::attempt(engine, origin, &executable)),
        Choice::InstallFirst => engine.resolve(Connection::LaunchFailed { reason_code: None }),
    }
}

/// True when Repair may reinstall the pinned engine: never over a newer engine that another application installed
/// (D529).
fn repair_allowed(engine_dir: &Path, pin: &Pin) -> bool {
    install::read_marker(engine_dir)
        .is_none_or(|marker| runtime::at_least(&pin.engine_version, &marker.engine_version))
}

/// The `ian` of the shared runtime in a release build, installing the pinned engine first when the runtime holds
/// none at its version or newer; the `ian` on `PATH` in a development build.
fn service_executable(
    setup: &Setup,
    context: &Context,
    pin: &Pin,
    release: bool,
    repair: bool,
) -> Option<PathBuf> {
    if !release {
        return Some(
            std::env::var_os("PATH")
                .as_ref()
                .and_then(engine::find_in_directories)
                .unwrap_or_else(|| PathBuf::from("ian")),
        );
    }
    let engine_dir = &context.engine_dir;
    if repair {
        if !repair_allowed(engine_dir, pin) {
            setup.fail(FailureCase::WouldNotStart, false);
            return None;
        }
        // A running service holds its files open, so it stops before its install is deleted.
        if let Some(ian) = install::managed_executable(engine_dir) {
            let _ = service_of(&ian, context, pin).stop();
        }
        if let Err(error) = install::remove_installs(engine_dir) {
            eprintln!("engine setup: the old installs could not be removed: {error}");
            setup.fail(FailureCase::WouldNotStart, true);
            return None;
        }
    }
    let current = install::read_marker(engine_dir).is_some_and(|marker| marker.at_least(pin))
        && install::managed_executable(engine_dir).is_some();
    if !current {
        if let Err(error) = fs::create_dir_all(engine_dir) {
            eprintln!("engine setup: the runtime folder could not be made: {error}");
            setup.fail(FailureCase::WouldNotStart, false);
            return None;
        }
        let result = install::install(
            &Install {
                uv: &context.uv,
                engine_dir,
                pin,
                fetcher: &HttpFetcher,
                runner: &SystemRunner,
                online: &install::internet_reachable,
            },
            &|step| setup.set(SetupState::Installing(step)),
        );
        if let Err(case) = result {
            setup.fail(case, repair_applies(case, install::has_install(engine_dir)));
            return None;
        }
    }
    setup.set(SetupState::Idle);
    install::managed_executable(engine_dir)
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

/// Connects to the engine service, starting it, updating it or registering with it as needed.
fn service_pass(
    engine: &Engine,
    setup: &Setup,
    context: &Context,
    pin: &Pin,
    release: bool,
    repair: bool,
) {
    let Some(ian) = service_executable(setup, context, pin, release, repair) else {
        if setup.state() == SetupState::Idle {
            setup.fail(FailureCase::WouldNotStart, false);
        }
        return;
    };
    let service = service_of(&ian, context, pin);
    let repair_offer = release && repair_allowed(&context.engine_dir, pin);
    let mut status = match service.ensure_running() {
        Ok(status) => status,
        Err(_) => {
            setup.fail(FailureCase::WouldNotStart, repair_offer);
            return;
        }
    };
    if Service::is_too_old(&status, &pin.engine_version) {
        match update(setup, &service, &status) {
            Some(updated) => status = updated,
            None => {
                setup.fail(FailureCase::WouldNotStart, repair_offer);
                return;
            }
        }
    }
    let Some(port) = status.port else {
        setup.fail(FailureCase::WouldNotStart, repair_offer);
        return;
    };
    match service.connect(port) {
        Ok(connected) => {
            // The start at login is on by default: set it once, when the application first registers (D535). A
            // development build leaves it alone, so a trial with throwaway folders never starts at login.
            if release && connected.first_registration && !status.login_start {
                let _ = service.set_login_start(true);
            }
            if release {
                tidy_up(context);
            }
            setup.set(SetupState::Idle);
            engine.set_service_port(Some(port));
            engine.resolve(Connection::Ready {
                base_url: format!("http://127.0.0.1:{port}"),
                token: connected.token,
                keeps_running: true,
            });
        }
        Err(Failure::TooOld | Failure::WouldNotStart) => {
            setup.fail(FailureCase::WouldNotStart, repair_offer);
        }
    }
}

/// Replaces a running service that is older than the minimum (D530): waits while a refresh runs or waits unless the
/// person chose Update now, stops it, starts the installed engine, and sets the start at login again when it was on.
fn update(
    setup: &Setup,
    service: &Service<'_>,
    status: &service::Status,
) -> Option<service::Status> {
    let mut current = status.clone();
    while current.busy && !setup.update_now.load(Ordering::SeqCst) {
        setup.set(SetupState::Waiting);
        thread::sleep(UPDATE_WAIT_INTERVAL);
        match service.status() {
            Some(next) if next.running => current = next,
            // The service stopped by itself, so nothing waits any longer.
            _ => break,
        }
    }
    setup.set(SetupState::Idle);
    eprintln!(
        "engine setup: replacing engine {:?} with the installed engine",
        current.engine_version
    );
    if current.running && !service.stop() {
        return None;
    }
    let started = service.ensure_running().ok()?;
    if current.login_start {
        let _ = service.set_login_start(true);
    }
    (!Service::is_too_old(&started, service.minimum)).then_some(started)
}

/// Once the service answers: deletes the earlier installs in the runtime folder and the engine folder that earlier
/// versions of the application kept in their own data folder (D528, D530). A deletion that fails is logged only.
fn tidy_up(context: &Context) {
    if let Some(marker) = install::read_marker(&context.engine_dir) {
        install::remove_other_installs(&context.engine_dir, &marker.install);
    }
    let old = context.app_data_dir.join(OLD_ENGINE_FOLDER_NAME);
    match fs::remove_dir_all(&old) {
        Err(error) if error.kind() != io::ErrorKind::NotFound => {
            eprintln!("engine setup: the old engine folder could not be removed: {error}");
        }
        _ => {}
    }
}

/// Where things are: the shared runtime folder in the user's local data, the application's own data folder, and the
/// `uv` beside the application's executable.
fn locate(handle: &tauri::AppHandle, origin: String) -> Option<Context> {
    let paths = handle.path();
    let engine_dir = runtime::runtime_dir(&paths.local_data_dir().ok()?);
    let app_data_dir = paths.app_local_data_dir().ok()?;
    let executable = std::env::current_exe().ok()?;
    let uv = executable
        .parent()?
        .join(if cfg!(windows) { "uv.exe" } else { "uv" });
    Some(Context {
        origin,
        engine_dir,
        client_file: app_data_dir.join(CLIENT_FILE_NAME),
        app_data_dir,
        uv,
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
        run_launch(&engine, &setup, false);
    });
}

fn start_again(handle: tauri::AppHandle, repair: bool) {
    thread::spawn(move || {
        let engine = handle.state::<Engine>();
        let setup = handle.state::<Setup>();
        run_launch(&engine, &setup, repair);
    });
}

/// Returns the setup state as JSON.
#[tauri::command(async)]
pub fn engine_setup(setup: tauri::State<'_, Setup>) -> tauri::ipc::Response {
    tauri::ipc::Response::new(setup.to_json())
}

/// Runs the launch again.
#[tauri::command(async)]
pub fn engine_retry(handle: tauri::AppHandle) {
    start_again(handle, false);
}

/// Deletes the managed engine's installs and its marker, and nothing else, then installs from the pin.
#[tauri::command(async)]
pub fn engine_repair(handle: tauri::AppHandle) {
    start_again(handle, true);
}

/// Update now: the waiting update stops the running refresh instead of waiting for it (D530).
#[tauri::command(async)]
pub fn engine_update_now(setup: tauri::State<'_, Setup>) {
    setup.update_now.store(true, Ordering::SeqCst);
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
        run_launch(&engine, &setup, false);
    }
    tauri::ipc::Response::new(engine.wait_for_connection().to_json())
}

/// The Windows uninstaller's step (D542): stops the engine service and removes its start at login, so no engine runs
/// after the application is gone. It keeps the runtime and every piece of data. Other systems have no uninstaller.
pub fn stop_service_for_uninstall() {
    #[cfg(windows)]
    {
        let Some(local) = std::env::var_os("LOCALAPPDATA") else {
            return;
        };
        let engine_dir = runtime::runtime_dir(Path::new(&local));
        let Some(ian) = install::managed_executable(&engine_dir) else {
            return;
        };
        let runner = SystemRunner;
        for action in ["stop", "disable"] {
            let _ = install::Runner::run(
                &runner,
                &ian,
                &[OsString::from("service"), OsString::from(action)],
                &[],
            );
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn repair_applies_where_the_decision_says() {
        assert!(!repair_applies(FailureCase::Offline, true));
        assert!(!repair_applies(FailureCase::Offline, false));
        assert!(repair_applies(FailureCase::CheckFailed, false));
        assert!(repair_applies(FailureCase::CheckFailed, true));
        assert!(repair_applies(FailureCase::WouldNotStart, true));
        assert!(!repair_applies(FailureCase::WouldNotStart, false));
    }

    #[test]
    fn the_state_document_names_the_step_or_the_failure() {
        let setup = Setup::default();
        let version = pin::embedded().unwrap().engine_version;
        let tail = format!(r#","pin_version":"{version}"}}"#);

        assert_eq!(setup.to_json(), format!(r#"{{"state":"idle"{tail}"#));
        setup.set(SetupState::Installing(Step::Python));
        assert_eq!(
            setup.to_json(),
            format!(r#"{{"state":"installing","step":"python"{tail}"#)
        );
        setup.set(SetupState::Failed {
            case: FailureCase::CheckFailed,
            repair: true,
        });
        assert_eq!(
            setup.to_json(),
            format!(r#"{{"state":"failed","case":"check_failed","repair":true{tail}"#)
        );
    }

    #[test]
    fn a_launch_with_no_recorded_place_does_nothing() {
        let setup = Setup::default();
        let engine = Engine::default();

        run_launch(&engine, &setup, false);

        assert_eq!(setup.state(), SetupState::Idle);
        assert!(!setup.busy.load(Ordering::SeqCst));
    }
}
