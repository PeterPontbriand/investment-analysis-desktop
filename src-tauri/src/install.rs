//! Installing the pinned analysis engine into a folder the application owns.
//!
//! Every install goes into its own new folder, `<engine>/installs/<id>/`, and never moves: a Python environment
//! holds absolute paths and cannot be relocated. The marker file `<engine>/current.json` names the live install and
//! the pin it was made from. It is written last, by writing a temporary file and renaming it over the marker, so an
//! interrupted install leaves the previous engine, or none, and never half of one.
//!
//! The dependencies are installed with their hashes enforced. `uv tool install` has no way to require hashes for
//! dependencies (only for build dependencies), so the install uses a virtual environment and
//! `uv pip install --require-hashes`, then installs the wheel, whose own checksum was verified before.

use std::ffi::OsString;
use std::fs;
use std::io;
use std::net::{TcpStream, ToSocketAddrs};
use std::path::{Path, PathBuf};
use std::process::{Command, Stdio};
use std::time::Duration;

use crate::engine::{JsonValue, json_string, parse_json};
use crate::pin::{Pin, file_matches};

/// The host the install reaches for Python and the dependencies.
const PROBE_HOST: &str = "pypi.org:443";
const PROBE_TIMEOUT: Duration = Duration::from_secs(5);

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Marker {
    /// The name of the folder under `installs/`.
    pub install: String,
    pub engine_version: String,
    pub wheel_sha256: String,
    pub requirements_sha256: String,
}

impl Marker {
    pub fn for_pin(install: &str, pin: &Pin) -> Self {
        Self {
            install: install.to_string(),
            engine_version: pin.engine_version.clone(),
            wheel_sha256: pin.wheel.sha256.clone(),
            requirements_sha256: pin.requirements.sha256.clone(),
        }
    }

    fn to_json(&self) -> String {
        format!(
            "{{\n  \"install\": {},\n  \"engine_version\": {},\n  \"wheel_sha256\": {},\n  \"requirements_sha256\": {}\n}}\n",
            json_string(&self.install),
            json_string(&self.engine_version),
            json_string(&self.wheel_sha256),
            json_string(&self.requirements_sha256),
        )
    }

    fn parse(document: &str) -> Option<Self> {
        let Some(JsonValue::Object(fields)) = parse_json(document) else {
            return None;
        };
        let text = |key: &str| match fields.get(key) {
            Some(JsonValue::String(value)) if !value.is_empty() => Some(value.clone()),
            _ => None,
        };
        let install = text("install")?;
        // The name is joined onto a path, so it must be one plain folder name.
        if install.contains(['/', '\\']) || install == ".." || install == "." {
            return None;
        }
        Some(Self {
            install,
            engine_version: text("engine_version")?,
            wheel_sha256: text("wheel_sha256")?,
            requirements_sha256: text("requirements_sha256")?,
        })
    }

    /// True when the marker's engine is the pinned version or newer, which this application accepts (D529).
    pub fn at_least(&self, pin: &Pin) -> bool {
        crate::runtime::at_least(&self.engine_version, &pin.engine_version)
    }

    /// True when the marker was made from this pin.
    #[cfg(test)]
    pub fn matches(&self, pin: &Pin) -> bool {
        self.engine_version == pin.engine_version
            && self.wheel_sha256 == pin.wheel.sha256
            && self.requirements_sha256 == pin.requirements.sha256
    }
}

pub fn marker_path(engine_dir: &Path) -> PathBuf {
    engine_dir.join("current.json")
}

pub fn installs_dir(engine_dir: &Path) -> PathBuf {
    engine_dir.join("installs")
}

pub fn read_marker(engine_dir: &Path) -> Option<Marker> {
    Marker::parse(&fs::read_to_string(marker_path(engine_dir)).ok()?)
}

/// Writes the marker by writing a temporary file and renaming it over the marker.
pub fn write_marker(engine_dir: &Path, marker: &Marker) -> io::Result<()> {
    let temporary = engine_dir.join("current.json.tmp");
    fs::write(&temporary, marker.to_json())?;
    fs::rename(&temporary, marker_path(engine_dir))
}

/// The `ian` command of an environment.
pub fn venv_ian(venv: &Path) -> PathBuf {
    if cfg!(windows) {
        venv.join("Scripts").join("ian.exe")
    } else {
        venv.join("bin").join("ian")
    }
}

fn venv_of(install_dir: &Path) -> PathBuf {
    install_dir.join("venv")
}

/// The `ian` of the live install, when the marker names one that is there.
pub fn managed_executable(engine_dir: &Path) -> Option<PathBuf> {
    let marker = read_marker(engine_dir)?;
    let path = venv_ian(&venv_of(&installs_dir(engine_dir).join(marker.install)));
    path.is_file().then_some(path)
}

/// True when something of an earlier install is there: a marker or an install folder.
pub fn has_install(engine_dir: &Path) -> bool {
    marker_path(engine_dir).exists() || installs_dir(engine_dir).is_dir()
}

/// Repair's cleanup: the installs and the marker, and nothing else.
pub fn remove_installs(engine_dir: &Path) -> io::Result<()> {
    match fs::remove_dir_all(installs_dir(engine_dir)) {
        Err(error) if error.kind() != io::ErrorKind::NotFound => return Err(error),
        _ => {}
    }
    match fs::remove_file(marker_path(engine_dir)) {
        Err(error) if error.kind() != io::ErrorKind::NotFound => Err(error),
        _ => Ok(()),
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Step {
    Connection,
    Python,
    Engine,
    Verify,
}

impl Step {
    pub fn name(self) -> &'static str {
        match self {
            Self::Connection => "connection",
            Self::Python => "python",
            Self::Engine => "engine",
            Self::Verify => "verify",
        }
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum FailureCase {
    /// The internet could not be reached.
    Offline,
    /// A downloaded or pinned file did not match its checksum or hash.
    CheckFailed,
    /// Anything else, including an engine that did not start or is not the pinned version.
    WouldNotStart,
}

impl FailureCase {
    pub fn name(self) -> &'static str {
        match self {
            Self::Offline => "offline",
            Self::CheckFailed => "check_failed",
            Self::WouldNotStart => "would_not_start",
        }
    }
}

#[derive(Debug, Clone)]
pub struct Outcome {
    pub code: Option<i32>,
    pub stdout: String,
    pub stderr: String,
}

/// Runs a program. The real one starts a process; the tests use a fake, so nothing is downloaded.
pub trait Runner {
    fn run(
        &self,
        program: &Path,
        args: &[OsString],
        environment: &[(&str, OsString)],
    ) -> io::Result<Outcome>;
}

pub struct SystemRunner;

impl Runner for SystemRunner {
    fn run(
        &self,
        program: &Path,
        args: &[OsString],
        environment: &[(&str, OsString)],
    ) -> io::Result<Outcome> {
        let mut command = Command::new(program);
        command
            .args(args)
            .envs(environment.iter().map(|(key, value)| (key, value)))
            .stdin(Stdio::null())
            .stdout(Stdio::piped())
            .stderr(Stdio::piped());
        #[cfg(windows)]
        {
            use std::os::windows::process::CommandExt;
            const CREATE_NO_WINDOW: u32 = 0x0800_0000;
            command.creation_flags(CREATE_NO_WINDOW);
        }
        let output = command.output()?;
        Ok(Outcome {
            code: output.status.code(),
            stdout: String::from_utf8_lossy(&output.stdout).into_owned(),
            stderr: String::from_utf8_lossy(&output.stderr).into_owned(),
        })
    }
}

/// True when a TCP connection to the host the install needs can be made.
pub fn internet_reachable() -> bool {
    PROBE_HOST
        .to_socket_addrs()
        .map(|mut addresses| {
            addresses.any(|address| TcpStream::connect_timeout(&address, PROBE_TIMEOUT).is_ok())
        })
        .unwrap_or(false)
}

/// Why a download did not happen.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum FetchError {
    /// The connection failed or dropped: no answer, or a transfer cut short.
    Transport,
    /// The server answered, but not with the file (an error status, or a file larger than allowed).
    Rejected,
}

/// Downloads one file. The real one is in `download.rs`; the tests use a fake, so nothing goes over the network.
pub trait Fetcher {
    fn fetch(&self, url: &str, destination: &Path) -> Result<(), FetchError>;
}

/// What an install needs.
pub struct Install<'a> {
    pub uv: &'a Path,
    pub engine_dir: &'a Path,
    pub pin: &'a Pin,
    /// Downloads the wheel and the dependency list from the pin's release address.
    pub fetcher: &'a dyn Fetcher,
    pub runner: &'a dyn Runner,
    /// Whether the internet can be reached.
    pub online: &'a dyn Fn() -> bool,
}

/// The folders and variables `uv` keeps everything in: inside the engine folder, whatever the user's own `uv` setup.
fn uv_environment(engine_dir: &Path) -> Vec<(&'static str, OsString)> {
    vec![
        ("UV_TOOL_DIR", engine_dir.join("tools").into_os_string()),
        ("UV_TOOL_BIN_DIR", engine_dir.join("bin").into_os_string()),
        (
            "UV_PYTHON_INSTALL_DIR",
            engine_dir.join("python").into_os_string(),
        ),
        ("UV_CACHE_DIR", engine_dir.join("cache").into_os_string()),
        // Python's own command links go inside the engine folder too, and are not made at all: a virtualised
        // app-data folder (an MSIX package) refused uv's link there, and the engine needs no such link.
        (
            "UV_PYTHON_BIN_DIR",
            engine_dir.join("python-bin").into_os_string(),
        ),
        ("UV_PYTHON_INSTALL_BIN", OsString::from("0")),
        ("UV_PYTHON_PREFERENCE", OsString::from("only-managed")),
    ]
}

fn mentions_hash_mismatch(text: &str) -> bool {
    let lower = text.to_lowercase();
    lower.contains("hash mismatch") || lower.contains("do not match the hashes")
}

fn arguments(parts: &[&str], paths: &[&Path]) -> Vec<OsString> {
    parts
        .iter()
        .map(OsString::from)
        .chain(paths.iter().map(|path| path.as_os_str().to_os_string()))
        .collect()
}

fn next_install_id(engine_dir: &Path, pin: &Pin) -> String {
    let mut counter = 1u32;
    loop {
        let id = format!("{}-{counter}", pin.engine_version);
        if !installs_dir(engine_dir).join(&id).exists() {
            return id;
        }
        counter += 1;
    }
}

/// The version `ian about --json` reports.
fn reported_version(output: &str) -> Option<String> {
    match parse_json(output.trim()) {
        Some(JsonValue::Object(fields)) => match fields.get("engine_version") {
            Some(JsonValue::String(version)) => Some(version.clone()),
            _ => None,
        },
        _ => None,
    }
}

/// Installs the pinned engine into a new folder and returns its marker once it is live.
pub fn install(request: &Install<'_>, progress: &dyn Fn(Step)) -> Result<Marker, FailureCase> {
    let Install {
        engine_dir,
        pin,
        online,
        ..
    } = request;

    progress(Step::Connection);
    if !online() {
        eprintln!("engine install: the internet cannot be reached");
        return Err(FailureCase::Offline);
    }

    let id = next_install_id(engine_dir, pin);
    let install_dir = installs_dir(engine_dir).join(&id);
    let result = download(request, &install_dir).and_then(|(wheel, requirements)| {
        build(request, &install_dir, &wheel, &requirements, progress)
    });
    match result {
        Ok(()) => {
            let marker = Marker::for_pin(&id, pin);
            if let Err(error) = write_marker(engine_dir, &marker) {
                eprintln!("engine install: the marker could not be written: {error}");
                let _ = fs::remove_dir_all(&install_dir);
                return Err(FailureCase::WouldNotStart);
            }
            Ok(marker)
        }
        Err(case) => {
            let _ = fs::remove_dir_all(&install_dir);
            Err(case)
        }
    }
}

/// Downloads the pinned wheel and dependency list into the install's own folder and checks both against the pin's
/// checksums. Nothing is handed to `uv` before both checks pass, and a mismatch is never retried or relaxed.
fn download(request: &Install<'_>, install_dir: &Path) -> Result<(PathBuf, PathBuf), FailureCase> {
    let pin = request.pin;
    let folder = install_dir.join("download");
    fs::create_dir_all(&folder).map_err(|error| {
        eprintln!("engine install: the download folder could not be made: {error}");
        FailureCase::WouldNotStart
    })?;
    let mut paths = Vec::new();
    for file in [&pin.wheel, &pin.requirements] {
        let url = format!("{}{}", pin.base_url, file.file);
        let path = folder.join(&file.file);
        request.fetcher.fetch(&url, &path).map_err(|error| {
            eprintln!(
                "engine install: {} could not be downloaded: {error:?}",
                file.file
            );
            match error {
                FetchError::Transport => FailureCase::Offline,
                FetchError::Rejected => FailureCase::WouldNotStart,
            }
        })?;
        if !file_matches(&path, &file.sha256) {
            eprintln!("engine install: {} does not match its checksum", file.file);
            return Err(FailureCase::CheckFailed);
        }
        paths.push(path);
    }
    let requirements = paths.pop().unwrap_or_default();
    let wheel = paths.pop().unwrap_or_default();
    Ok((wheel, requirements))
}

/// Runs `uv` and reads its result. A failure is classified here and never shown as `uv`'s own text.
fn run_uv(request: &Install<'_>, args: &[OsString]) -> Result<(), FailureCase> {
    let outcome = request
        .runner
        .run(request.uv, args, &uv_environment(request.engine_dir));
    match outcome {
        Ok(outcome) if outcome.code == Some(0) => Ok(()),
        Ok(outcome) => {
            eprintln!(
                "engine install: uv {:?} failed with {:?}: {}",
                args.first().unwrap_or(&OsString::new()),
                outcome.code,
                outcome.stderr.trim()
            );
            if mentions_hash_mismatch(&outcome.stderr) || mentions_hash_mismatch(&outcome.stdout) {
                Err(FailureCase::CheckFailed)
            } else if !(request.online)() {
                Err(FailureCase::Offline)
            } else {
                Err(FailureCase::WouldNotStart)
            }
        }
        Err(error) => {
            eprintln!("engine install: uv could not be started: {error}");
            Err(FailureCase::WouldNotStart)
        }
    }
}

fn build(
    request: &Install<'_>,
    install_dir: &Path,
    wheel: &Path,
    requirements: &Path,
    progress: &dyn Fn(Step),
) -> Result<(), FailureCase> {
    let venv = venv_of(install_dir);
    fs::create_dir_all(install_dir).map_err(|error| {
        eprintln!("engine install: the install folder could not be made: {error}");
        FailureCase::WouldNotStart
    })?;

    progress(Step::Python);
    run_uv(
        request,
        &arguments(&["venv", "--python", &request.pin.python], &[&venv]),
    )?;

    progress(Step::Engine);
    // The dependencies first, with every hash required; then the wheel alone, whose checksum was checked above.
    let pip = |flags: &[&str], file: &Path| {
        let mut args = arguments(&["pip", "install", "--python"], &[&venv]);
        args.extend(flags.iter().map(OsString::from));
        args.push(file.as_os_str().to_os_string());
        run_uv(request, &args)
    };
    pip(&["--require-hashes", "-r"], requirements)?;
    pip(&["--no-deps"], wheel)?;

    progress(Step::Verify);
    let about = request
        .runner
        .run(&venv_ian(&venv), &arguments(&["about", "--json"], &[]), &[]);
    match about {
        Ok(outcome)
            if outcome.code == Some(0)
                && reported_version(&outcome.stdout).as_deref()
                    == Some(request.pin.engine_version.as_str()) =>
        {
            Ok(())
        }
        other => {
            eprintln!(
                "engine install: the new engine did not report the pinned version: {other:?}"
            );
            Err(FailureCase::WouldNotStart)
        }
    }
}

/// Deletes the folders of earlier installs, and anything an interrupted install left. The caller runs it once the new
/// install's service answers, because the running service may still use the old one until it is stopped (D530).
pub fn remove_other_installs(engine_dir: &Path, keep: &str) {
    let Ok(entries) = fs::read_dir(installs_dir(engine_dir)) else {
        return;
    };
    for entry in entries.flatten() {
        if entry.file_name() != keep {
            let _ = fs::remove_dir_all(entry.path());
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::pin::{PinFile, sha256_of};
    use std::cell::{Cell, RefCell};

    /// A `uv` and an `ian` that do their work on the file system only: nothing is downloaded or started.
    struct Fake {
        calls: RefCell<Vec<String>>,
        environments: RefCell<Vec<Vec<(String, OsString)>>>,
        /// A `uv` call whose arguments contain the text fails with this standard error.
        fail_uv: Option<(&'static str, &'static str)>,
        reported_version: &'static str,
        marker_seen_by_about: RefCell<Option<bool>>,
        engine_dir: PathBuf,
    }

    impl Fake {
        fn new(engine_dir: &Path) -> Self {
            Self {
                calls: RefCell::new(Vec::new()),
                environments: RefCell::new(Vec::new()),
                fail_uv: None,
                reported_version: "1.2.3",
                marker_seen_by_about: RefCell::new(None),
                engine_dir: engine_dir.to_path_buf(),
            }
        }

        fn calls(&self) -> Vec<String> {
            self.calls.borrow().clone()
        }
    }

    impl Runner for Fake {
        fn run(
            &self,
            program: &Path,
            args: &[OsString],
            environment: &[(&str, OsString)],
        ) -> io::Result<Outcome> {
            let words: Vec<String> = args
                .iter()
                .map(|arg| arg.to_string_lossy().into_owned())
                .collect();
            let ok = |stdout: &str| {
                Ok(Outcome {
                    code: Some(0),
                    stdout: stdout.to_string(),
                    stderr: String::new(),
                })
            };
            if program.file_name().is_some_and(|name| name == "uv-fake") {
                self.calls.borrow_mut().push(format!("uv {}", words[0]));
                self.environments.borrow_mut().push(
                    environment
                        .iter()
                        .map(|(key, value)| (key.to_string(), value.clone()))
                        .collect(),
                );
                if let Some((needle, stderr)) = self.fail_uv
                    && words.join(" ").contains(needle)
                {
                    return Ok(Outcome {
                        code: Some(2),
                        stdout: String::new(),
                        stderr: stderr.to_string(),
                    });
                }
                if words[0] == "venv" {
                    let venv = PathBuf::from(words.last().unwrap());
                    let ian = venv_ian(&venv);
                    fs::create_dir_all(ian.parent().unwrap()).unwrap();
                    fs::write(ian, "").unwrap();
                }
                return ok("");
            }
            self.calls.borrow_mut().push("ian about".to_string());
            *self.marker_seen_by_about.borrow_mut() = Some(marker_path(&self.engine_dir).exists());
            ok(&format!(
                "{{\"schema_version\":1,\"engine_version\":\"{}\"}}",
                self.reported_version
            ))
        }
    }

    /// Serves the files of a folder as if they were downloaded from the pin's address.
    struct FolderFetcher {
        server: PathBuf,
        fail: Cell<Option<FetchError>>,
        urls: RefCell<Vec<String>>,
    }

    impl Fetcher for FolderFetcher {
        fn fetch(&self, url: &str, destination: &Path) -> Result<(), FetchError> {
            self.urls.borrow_mut().push(url.to_string());
            if let Some(error) = self.fail.get() {
                return Err(error);
            }
            let name = url.rsplit('/').next().unwrap();
            fs::copy(self.server.join(name), destination).unwrap();
            Ok(())
        }
    }

    struct Scene {
        root: PathBuf,
        engine_dir: PathBuf,
        fetcher: FolderFetcher,
        pin: Pin,
        uv: PathBuf,
    }

    fn scene(name: &str) -> Scene {
        let root = std::env::temp_dir().join(format!("iad-install-test-{name}"));
        let _ = fs::remove_dir_all(&root);
        let engine_dir = root.join("engine");
        let source_dir = root.join("source");
        fs::create_dir_all(&engine_dir).unwrap();
        fs::create_dir_all(&source_dir).unwrap();
        fs::write(source_dir.join("e.whl"), "wheel bytes").unwrap();
        fs::write(
            source_dir.join("requirements.txt"),
            "pkg==1 --hash=sha256:ab",
        )
        .unwrap();
        let sum =
            |file: &str| sha256_of(&mut fs::File::open(source_dir.join(file)).unwrap()).unwrap();
        let pin = Pin {
            engine_version: "1.2.3".into(),
            python: "3.12".into(),
            base_url: "https://example.test/releases/v1.2.3/".into(),
            wheel: PinFile {
                file: "e.whl".into(),
                sha256: sum("e.whl"),
            },
            requirements: PinFile {
                file: "requirements.txt".into(),
                sha256: sum("requirements.txt"),
            },
        };
        Scene {
            uv: root.join("uv-fake"),
            root,
            engine_dir,
            fetcher: FolderFetcher {
                server: source_dir,
                fail: Cell::new(None),
                urls: RefCell::new(Vec::new()),
            },
            pin,
        }
    }

    fn run_install(scene: &Scene, fake: &Fake, online: bool) -> Result<Marker, FailureCase> {
        let steps = RefCell::new(Vec::new());
        let result = install(
            &Install {
                uv: &scene.uv,
                engine_dir: &scene.engine_dir,
                pin: &scene.pin,
                fetcher: &scene.fetcher,
                runner: fake,
                online: &|| online,
            },
            &|step| steps.borrow_mut().push(step),
        );
        if result.is_ok() {
            assert_eq!(
                *steps.borrow(),
                vec![Step::Connection, Step::Python, Step::Engine, Step::Verify]
            );
        }
        result
    }

    fn old_install(scene: &Scene) -> Marker {
        let marker = Marker {
            install: "0.9.0-1".into(),
            engine_version: "0.9.0".into(),
            wheel_sha256: "w".into(),
            requirements_sha256: "r".into(),
        };
        let ian = venv_ian(&venv_of(&installs_dir(&scene.engine_dir).join("0.9.0-1")));
        fs::create_dir_all(ian.parent().unwrap()).unwrap();
        fs::write(ian, "").unwrap();
        write_marker(&scene.engine_dir, &marker).unwrap();
        marker
    }

    #[test]
    fn the_marker_is_written_last_by_renaming_a_temporary_file() {
        let scene = scene("marker-last");
        let fake = Fake::new(&scene.engine_dir);

        let marker = run_install(&scene, &fake, true).unwrap();

        assert_eq!(*fake.marker_seen_by_about.borrow(), Some(false));
        assert_eq!(read_marker(&scene.engine_dir), Some(marker.clone()));
        assert_eq!(marker.install, "1.2.3-1");
        assert!(!scene.engine_dir.join("current.json.tmp").exists());
        assert!(marker.matches(&scene.pin));
        assert!(managed_executable(&scene.engine_dir).is_some());
        assert_eq!(fake.calls(), ["uv venv", "uv pip", "uv pip", "ian about"]);
        fs::remove_dir_all(&scene.root).unwrap();
    }

    #[test]
    fn uv_keeps_everything_inside_the_engine_folder_and_the_engine_gets_no_data_variables() {
        let scene = scene("environment");
        let fake = Fake::new(&scene.engine_dir);

        run_install(&scene, &fake, true).unwrap();

        let environment = fake.environments.borrow()[0].clone();
        let value = |key: &str| {
            environment
                .iter()
                .find(|(name, _)| name == key)
                .map(|(_, value)| PathBuf::from(value))
        };
        for key in [
            "UV_TOOL_DIR",
            "UV_TOOL_BIN_DIR",
            "UV_PYTHON_INSTALL_DIR",
            "UV_CACHE_DIR",
            "UV_PYTHON_BIN_DIR",
        ] {
            assert!(value(key).unwrap().starts_with(&scene.engine_dir), "{key}");
        }
        assert_eq!(
            value("UV_PYTHON_PREFERENCE"),
            Some(PathBuf::from("only-managed"))
        );
        assert!(
            environment
                .iter()
                .all(|(name, _)| !name.starts_with("IAN_"))
        );
        fs::remove_dir_all(&scene.root).unwrap();
    }

    #[test]
    fn an_install_keeps_earlier_installs_until_the_caller_removes_them() {
        let scene = scene("cleanup");
        old_install(&scene);
        fs::create_dir_all(installs_dir(&scene.engine_dir).join("leftover")).unwrap();
        let fake = Fake::new(&scene.engine_dir);

        let marker = run_install(&scene, &fake, true).unwrap();
        assert!(installs_dir(&scene.engine_dir).join("0.9.0-1").exists());
        remove_other_installs(&scene.engine_dir, &marker.install);

        let names: Vec<_> = fs::read_dir(installs_dir(&scene.engine_dir))
            .unwrap()
            .map(|entry| entry.unwrap().file_name())
            .collect();
        assert_eq!(names, [OsString::from("1.2.3-1")]);
        fs::remove_dir_all(&scene.root).unwrap();
    }

    #[test]
    fn an_interrupted_install_leaves_the_old_marker_and_removes_its_own_folder() {
        for needle in ["venv", "--require-hashes", "--no-deps"] {
            let scene = scene(&format!("interrupted-{}", needle.trim_start_matches('-')));
            let before = old_install(&scene);
            let mut fake = Fake::new(&scene.engine_dir);
            fake.fail_uv = Some((needle, "something broke"));

            assert_eq!(
                run_install(&scene, &fake, true),
                Err(FailureCase::WouldNotStart)
            );

            assert_eq!(read_marker(&scene.engine_dir), Some(before));
            assert!(managed_executable(&scene.engine_dir).is_some());
            assert!(!installs_dir(&scene.engine_dir).join("1.2.3-1").exists());
            assert!(installs_dir(&scene.engine_dir).join("0.9.0-1").exists());
            fs::remove_dir_all(&scene.root).unwrap();
        }
    }

    #[test]
    fn an_engine_that_reports_another_version_is_not_made_live() {
        let scene = scene("wrong-version");
        let mut fake = Fake::new(&scene.engine_dir);
        fake.reported_version = "9.9.9";

        assert_eq!(
            run_install(&scene, &fake, true),
            Err(FailureCase::WouldNotStart)
        );

        assert_eq!(read_marker(&scene.engine_dir), None);
        assert!(!installs_dir(&scene.engine_dir).join("1.2.3-1").exists());
        fs::remove_dir_all(&scene.root).unwrap();
    }

    #[test]
    fn no_connection_is_found_before_anything_runs() {
        let scene = scene("offline-first");
        let fake = Fake::new(&scene.engine_dir);

        assert_eq!(run_install(&scene, &fake, false), Err(FailureCase::Offline));

        assert!(fake.calls().is_empty());
        fs::remove_dir_all(&scene.root).unwrap();
    }

    #[test]
    fn a_uv_failure_is_offline_when_the_connection_is_gone_afterwards() {
        let scene = scene("offline-after");
        let mut fake = Fake::new(&scene.engine_dir);
        fake.fail_uv = Some(("pip", "error sending request"));
        let calls = RefCell::new(0);

        let result = install(
            &Install {
                uv: &scene.uv,
                engine_dir: &scene.engine_dir,
                pin: &scene.pin,
                fetcher: &scene.fetcher,
                runner: &fake,
                // Reachable for the first probe, gone for the second.
                online: &|| {
                    *calls.borrow_mut() += 1;
                    *calls.borrow() == 1
                },
            },
            &|_| {},
        );

        assert_eq!(result, Err(FailureCase::Offline));
        fs::remove_dir_all(&scene.root).unwrap();
    }

    #[test]
    fn a_hash_mismatch_is_a_check_failure() {
        let scene = scene("hash-mismatch");
        let mut fake = Fake::new(&scene.engine_dir);
        fake.fail_uv = Some(("--require-hashes", "Hash mismatch for `pkg==1`"));

        assert_eq!(
            run_install(&scene, &fake, true),
            Err(FailureCase::CheckFailed)
        );
        fs::remove_dir_all(&scene.root).unwrap();
    }

    #[test]
    fn a_pinned_file_that_does_not_match_its_checksum_is_a_check_failure() {
        let scene = scene("bad-checksum");
        fs::write(scene.fetcher.server.join("e.whl"), "tampered").unwrap();
        let fake = Fake::new(&scene.engine_dir);

        assert_eq!(
            run_install(&scene, &fake, true),
            Err(FailureCase::CheckFailed)
        );

        assert!(fake.calls().is_empty());
        assert_eq!(read_marker(&scene.engine_dir), None);
        fs::remove_dir_all(&scene.root).unwrap();
    }

    #[test]
    fn both_files_are_downloaded_from_the_pinned_address_before_uv_runs() {
        let scene = scene("download-urls");
        let fake = Fake::new(&scene.engine_dir);

        assert!(run_install(&scene, &fake, true).is_ok());

        assert_eq!(
            *scene.fetcher.urls.borrow(),
            vec![
                "https://example.test/releases/v1.2.3/e.whl".to_string(),
                "https://example.test/releases/v1.2.3/requirements.txt".to_string()
            ]
        );
        fs::remove_dir_all(&scene.root).unwrap();
    }

    #[test]
    fn a_download_that_cannot_connect_is_offline_and_a_refused_one_is_not() {
        let scene = scene("download-failures");
        let fake = Fake::new(&scene.engine_dir);

        scene.fetcher.fail.set(Some(FetchError::Transport));
        assert_eq!(run_install(&scene, &fake, true), Err(FailureCase::Offline));
        scene.fetcher.fail.set(Some(FetchError::Rejected));
        assert_eq!(
            run_install(&scene, &fake, true),
            Err(FailureCase::WouldNotStart)
        );

        assert!(fake.calls().is_empty());
        assert_eq!(read_marker(&scene.engine_dir), None);
        assert!(!installs_dir(&scene.engine_dir).join("1.2.3-1").exists());
        fs::remove_dir_all(&scene.root).unwrap();
    }

    #[test]
    fn a_marker_is_read_back_and_compared_with_the_pin() {
        let scene = scene("marker-roundtrip");
        let marker = Marker::for_pin("1.2.3-4", &scene.pin);

        write_marker(&scene.engine_dir, &marker).unwrap();

        assert_eq!(read_marker(&scene.engine_dir), Some(marker.clone()));
        assert!(marker.matches(&scene.pin));
        let mut other = scene.pin.clone();
        other.wheel.sha256 = "0".repeat(64);
        assert!(!marker.matches(&other));
        other = scene.pin.clone();
        other.engine_version = "2.0.0".into();
        assert!(!marker.matches(&other));
        fs::remove_dir_all(&scene.root).unwrap();
    }

    #[test]
    fn a_marker_that_names_a_path_is_not_read() {
        let scene = scene("marker-path");
        fs::write(
            marker_path(&scene.engine_dir),
            r#"{"install":"..\\..","engine_version":"1","wheel_sha256":"a","requirements_sha256":"b"}"#,
        )
        .unwrap();

        assert_eq!(read_marker(&scene.engine_dir), None);
        fs::remove_dir_all(&scene.root).unwrap();
    }

    #[test]
    fn repair_removes_the_installs_and_the_marker_and_nothing_else() {
        let scene = scene("repair-cleanup");
        old_install(&scene);
        for kept in ["python", "cache", "bin", "tools"] {
            fs::create_dir_all(scene.engine_dir.join(kept)).unwrap();
        }
        let data = scene.root.join("data");
        fs::create_dir_all(&data).unwrap();

        remove_installs(&scene.engine_dir).unwrap();

        assert!(!has_install(&scene.engine_dir));
        for kept in ["python", "cache", "bin", "tools"] {
            assert!(scene.engine_dir.join(kept).is_dir(), "{kept}");
        }
        assert!(data.is_dir());
        // Removing what is not there is not an error.
        remove_installs(&scene.engine_dir).unwrap();
        fs::remove_dir_all(&scene.root).unwrap();
    }
}
