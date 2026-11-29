//! The state the webview reads while the managed engine installs, and the commands that start a launch again.
//!
//! A launch is one pass of "install the engine if it must be installed, then start it". While it is running or has
//! failed, the engine's connection stays pending and this state says why: the webview polls it and shows the setup
//! screen. `engine_retry` runs the pass again and `engine_repair` first deletes the installs and the marker.

use std::path::PathBuf;
use std::sync::Mutex;
use std::sync::atomic::{AtomicBool, Ordering};
use std::thread;

use tauri::Manager;

use crate::engine::{
    self, Choice, Connection, EXECUTABLE_VARIABLE, Engine, ExecutableSource, choose_executable,
    json_string,
};
use crate::install::{self, FailureCase, Install, Step, SystemRunner};
use crate::pin;

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum SetupState {
    Idle,
    Installing(Step),
    Failed { case: FailureCase, repair: bool },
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

/// Where the install happens and which `uv` runs it.
#[derive(Debug, Clone)]
struct Context {
    origin: String,
    engine_dir: PathBuf,
    uv: PathBuf,
}

pub struct Setup {
    state: Mutex<SetupState>,
    context: Mutex<Option<Context>>,
    /// True while the running engine is the managed one.
    managed_running: AtomicBool,
    /// True while a launch pass runs, so a second request does nothing.
    busy: AtomicBool,
}

impl Default for Setup {
    fn default() -> Self {
        Self {
            state: Mutex::new(SetupState::Idle),
            context: Mutex::new(None),
            managed_running: AtomicBool::new(false),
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
        *locked(&self.state)
    }

    /// The document `engine_setup` returns to the webview.
    pub fn to_json(&self) -> String {
        let pin_version = pin::embedded()
            .map(|pin| pin.engine_version)
            .unwrap_or_default();
        let managed = self.managed_running.load(Ordering::SeqCst);
        let tail = format!(
            r#","pin_version":{},"managed":{managed}}}"#,
            json_string(&pin_version)
        );
        match self.state() {
            SetupState::Idle => format!(r#"{{"state":"idle"{tail}"#),
            SetupState::Installing(step) => {
                format!(r#"{{"state":"installing","step":"{}"{tail}"#, step.name())
            }
            SetupState::Failed { case, repair } => format!(
                r#"{{"state":"failed","case":"{}","repair":{repair}{tail}"#,
                case.name()
            ),
        }
    }
}

fn is_database_code(reason_code: &Option<String>) -> bool {
    reason_code
        .as_deref()
        .is_some_and(|code| code.starts_with("database_"))
}

/// One launch pass: installs the managed engine when a release build needs it, then starts the engine.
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
    setup.set(SetupState::Idle);
    setup.managed_running.store(false, Ordering::SeqCst);
    engine.kill_if_running();
    engine.reset();

    let Ok(pin) = pin::embedded() else {
        eprintln!("engine setup: the engine pin built into this application cannot be read");
        setup.set(SetupState::Failed {
            case: FailureCase::WouldNotStart,
            repair: false,
        });
        return;
    };
    if release && configured.is_none() {
        if repair && let Err(error) = install::remove_installs(&context.engine_dir) {
            eprintln!("engine setup: the old installs could not be removed: {error}");
            setup.set(SetupState::Failed {
                case: FailureCase::WouldNotStart,
                repair: true,
            });
            return;
        }
        let current = install::read_marker(&context.engine_dir)
            .is_some_and(|marker| marker.matches(&pin))
            && install::managed_executable(&context.engine_dir).is_some();
        if !current {
            let source = pin::source_folder(&pin);
            let result = install::install(
                &Install {
                    uv: &context.uv,
                    engine_dir: &context.engine_dir,
                    pin: &pin,
                    source_dir: &source,
                    runner: &SystemRunner,
                    online: &install::internet_reachable,
                },
                &|step| setup.set(SetupState::Installing(step)),
            );
            if let Err(case) = result {
                setup.set(SetupState::Failed {
                    case,
                    repair: repair_applies(case, install::has_install(&context.engine_dir)),
                });
                return;
            }
        }
    }
    setup.set(SetupState::Idle);

    let managed = release
        .then(|| install::managed_executable(&context.engine_dir))
        .flatten();
    match choose_executable(configured, std::env::var_os("PATH"), release, managed) {
        Choice::Run(executable) => {
            let is_managed = executable.source == ExecutableSource::Managed;
            match engine::attempt(engine, &context.origin, &executable) {
                connection @ Connection::Ready { .. } => {
                    setup.managed_running.store(is_managed, Ordering::SeqCst);
                    engine.resolve(connection);
                }
                Connection::LaunchFailed { reason_code } if is_database_code(&reason_code) => {
                    engine.resolve(Connection::LaunchFailed { reason_code });
                }
                other if !is_managed => engine.resolve(other),
                _ => setup.set(SetupState::Failed {
                    case: FailureCase::WouldNotStart,
                    repair: true,
                }),
            }
        }
        Choice::InstallFirst => setup.set(SetupState::Failed {
            case: FailureCase::WouldNotStart,
            repair: false,
        }),
    }
}

/// Where the managed engine lives and which `uv` installs it: the application's local data folder and the `uv`
/// beside the application's executable.
fn locate(handle: &tauri::AppHandle, origin: String) -> Option<Context> {
    let engine_dir = handle.path().app_local_data_dir().ok()?.join("engine");
    let executable = std::env::current_exe().ok()?;
    let uv = executable
        .parent()?
        .join(if cfg!(windows) { "uv.exe" } else { "uv" });
    Some(Context {
        origin,
        engine_dir,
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
        let tail = format!(r#","pin_version":"{version}","managed":false}}"#);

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
