//! Connecting to the engine service: the one long-lived engine of the computer user, which every application shares.
//!
//! The application asks the engine's own command line for the service's state, starts it when it does not run,
//! registers itself once as a client, and keeps its client token in a file of its own that only the user can read.
//! Every step goes through `ian` commands, so the application never reads the engine's credential or its store. The
//! one HTTP request it makes itself is `GET /v1/info`, which confirms that the service answers with the token and
//! has the version and features this application needs.

use std::ffi::OsString;
use std::fs;
use std::io;
use std::path::Path;
use std::time::Duration;

use crate::engine::{JsonValue, json_string, parse_json};
use crate::runner::{Outcome, Runner};
use crate::runtime::at_least;

/// The name this application registers under. The engine records it as the origin of the refreshes it starts.
pub const CLIENT_NAME: &str = "Desktop";

/// Every scope: the desktop is the engine administrator's own application (SS9).
pub const SCOPES: [&str; 5] = ["read", "analyze", "edit", "admin", "engine_admin"];

/// The features of `GET /v1/info` this application uses. An engine that lacks one is treated as too old.
pub const REQUIRED_FEATURES: [&str; 8] = [
    "client_tokens",
    "diagnostics",
    "idle_stop",
    "license_classes",
    "schedules",
    "service",
    "users",
    "workspaces",
];

/// The time `GET /v1/info` may take.
const PROBE_TIMEOUT: Duration = Duration::from_secs(10);

/// What `ian service status --json` and `ian service start --json` say.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Status {
    pub running: bool,
    pub port: Option<u16>,
    pub engine_version: Option<String>,
}

fn field<'a>(
    fields: &'a std::collections::HashMap<String, JsonValue>,
    key: &str,
) -> Option<&'a JsonValue> {
    fields.get(key)
}

fn object(value: Option<&JsonValue>) -> Option<&std::collections::HashMap<String, JsonValue>> {
    match value {
        Some(JsonValue::Object(fields)) => Some(fields),
        _ => None,
    }
}

fn text(value: Option<&JsonValue>) -> Option<String> {
    match value {
        Some(JsonValue::String(text)) if !text.is_empty() => Some(text.clone()),
        _ => None,
    }
}

/// Reads the service status document.
pub fn parse_status(document: &str) -> Option<Status> {
    let JsonValue::Object(fields) = parse_json(document.trim())? else {
        return None;
    };
    let running = matches!(field(&fields, "running"), Some(JsonValue::Bool(true)));
    let service = object(field(&fields, "service"));
    let port = service
        .and_then(|service| match field(service, "port") {
            Some(JsonValue::Number(port)) => port.parse::<u16>().ok(),
            _ => None,
        })
        .filter(|port| *port != 0);
    let engine_version = service.and_then(|service| text(field(service, "engine_version")));
    Some(Status {
        running,
        port,
        engine_version,
    })
}

/// Reads whether the engine starts at login from the service status document; `None` when the document is not
/// one.
pub fn parse_login_start(document: &str) -> Option<bool> {
    let JsonValue::Object(fields) = parse_json(document.trim())? else {
        return None;
    };
    match field(&fields, "login_start") {
        Some(JsonValue::Bool(enabled)) => Some(*enabled),
        _ => None,
    }
}

/// The path of the diagnostic report, read from what `ian service diagnostics` prints: "The diagnostic report is in
/// <path>. Nothing was sent. ...". `None` when the text has another shape.
pub fn parse_report_path(text: &str) -> Option<String> {
    const BEFORE: &str = "The diagnostic report is in ";
    const AFTER: &str = ". Nothing was sent.";
    let rest = &text[text.find(BEFORE)? + BEFORE.len()..];
    let path = &rest[..rest.find(AFTER)?];
    (!path.is_empty()).then(|| path.to_string())
}

/// What the Engine panel reads through the shell: whether the engine starts at login, and the ID that this
/// application registered under, so the panel can mark its own row.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Care {
    pub login_start: bool,
    pub client_id: Option<String>,
}

impl Care {
    pub fn to_json(&self) -> String {
        let client_id = self
            .client_id
            .as_deref()
            .map_or_else(|| "null".to_string(), json_string);
        format!(
            r#"{{"login_start":{},"client_id":{client_id}}}"#,
            self.login_start
        )
    }
}

/// The application's own registration: its client ID and its token.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct ClientRecord {
    pub client_id: String,
    pub token: String,
}

impl ClientRecord {
    fn to_json(&self) -> String {
        format!(
            "{{\"client_id\":{},\"token\":{}}}\n",
            json_string(&self.client_id),
            json_string(&self.token)
        )
    }

    fn parse(document: &str) -> Option<Self> {
        let JsonValue::Object(fields) = parse_json(document.trim())? else {
            return None;
        };
        Some(Self {
            client_id: text(field(&fields, "client_id"))?,
            token: text(field(&fields, "token"))?,
        })
    }

    /// Reads the registration that `ian client add --json` prints.
    fn from_registration(document: &str) -> Option<Self> {
        let JsonValue::Object(fields) = parse_json(document.trim())? else {
            return None;
        };
        Some(Self {
            client_id: text(
                object(field(&fields, "client")).and_then(|client| field(client, "client_id")),
            )?,
            token: text(field(&fields, "token"))?,
        })
    }
}

pub fn read_client(path: &Path) -> Option<ClientRecord> {
    ClientRecord::parse(&fs::read_to_string(path).ok()?)
}

/// Writes the registration through a temporary file, readable only by the user, renamed over the old one.
pub fn write_client(path: &Path, record: &ClientRecord) -> io::Result<()> {
    if let Some(folder) = path.parent() {
        fs::create_dir_all(folder)?;
    }
    let temporary = path.with_extension("json.tmp");
    let _ = fs::remove_file(&temporary);
    let mut options = fs::OpenOptions::new();
    options.write(true).create_new(true);
    #[cfg(unix)]
    {
        use std::os::unix::fs::OpenOptionsExt;
        options.mode(0o600);
    }
    {
        use std::io::Write;
        let mut file = options.open(&temporary)?;
        file.write_all(record.to_json().as_bytes())?;
        file.sync_all()?;
    }
    fs::rename(&temporary, path)
}

/// What the engine said about itself through `GET /v1/info`.
#[derive(Debug, Clone, PartialEq, Eq)]
pub enum Probe {
    Info {
        engine_version: String,
        features: Vec<String>,
    },
    /// The engine answered 401: the token is not one it knows.
    Refused,
    /// Nothing answered, or the answer could not be read.
    Unreachable,
}

pub fn parse_info(document: &str) -> Option<Probe> {
    let JsonValue::Object(fields) = parse_json(document.trim())? else {
        return None;
    };
    let features = match field(&fields, "features") {
        Some(JsonValue::Array(items)) => items.iter().filter_map(|item| text(Some(item))).collect(),
        _ => Vec::new(),
    };
    Some(Probe::Info {
        engine_version: text(field(&fields, "engine_version"))?,
        features,
    })
}

/// Asks a service for `GET /v1/info`. The real one makes an HTTP request; the tests use a fake.
pub trait Prober {
    fn info(&self, port: u16, token: &str) -> Probe;
}

pub struct HttpProber;

impl Prober for HttpProber {
    fn info(&self, port: u16, token: &str) -> Probe {
        // A proxy set for the user's internet traffic must never see a request to the engine on this computer.
        let agent: ureq::Agent = ureq::Agent::config_builder()
            .proxy(None)
            .max_redirects(0)
            .timeout_global(Some(PROBE_TIMEOUT))
            .http_status_as_error(false)
            .build()
            .into();
        let response = agent
            .get(format!("http://127.0.0.1:{port}/v1/info"))
            .header("Authorization", format!("Bearer {token}"))
            .call();
        let Ok(response) = response else {
            return Probe::Unreachable;
        };
        if response.status().as_u16() == 401 {
            return Probe::Refused;
        }
        if !response.status().is_success() {
            return Probe::Unreachable;
        }
        let mut body = response.into_body();
        match body.read_to_string() {
            Ok(document) => parse_info(&document).unwrap_or(Probe::Unreachable),
            Err(_) => Probe::Unreachable,
        }
    }
}

/// Why the service cannot be used.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Failure {
    /// The service did not start, did not answer, or refused this application.
    WouldNotStart,
    /// The running service is older than this application's minimum, or lacks a feature it needs.
    TooOld,
}

/// A service connection that works: its port and this application's token.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Connected {
    pub port: u16,
    pub token: String,
}

/// The service as seen through one `ian` and this application's registration file.
pub struct Service<'a> {
    pub ian: &'a Path,
    pub runner: &'a dyn Runner,
    pub prober: &'a dyn Prober,
    pub client_file: &'a Path,
    /// The webview's origin, registered with the client so that its pages may call the service.
    pub origin: &'a str,
    /// The oldest engine version this application works with: the pinned one.
    pub minimum: &'a str,
}

fn arguments(parts: &[&str]) -> Vec<OsString> {
    parts.iter().map(OsString::from).collect()
}

impl Service<'_> {
    fn run(&self, parts: &[&str]) -> Option<Outcome> {
        match self.runner.run(self.ian, &arguments(parts), &[]) {
            Ok(outcome) => Some(outcome),
            Err(error) => {
                eprintln!(
                    "engine service: {:?} could not be started: {error}",
                    self.ian
                );
                None
            }
        }
    }

    fn succeeded(&self, parts: &[&str]) -> Option<String> {
        let outcome = self.run(parts)?;
        if outcome.code == Some(0) {
            return Some(outcome.stdout);
        }
        eprintln!(
            "engine service: `ian {}` failed with {:?}: {}",
            parts.join(" "),
            outcome.code,
            outcome.stderr.trim()
        );
        None
    }

    /// The service's state, or `None` when `ian` cannot say.
    pub fn status(&self) -> Option<Status> {
        parse_status(&self.succeeded(&["service", "status", "--json"])?)
    }

    /// Starts the service when it does not run, and waits until it answers.
    pub fn start(&self) -> Option<Status> {
        parse_status(&self.succeeded(&["service", "start", "--json"])?)
            .filter(|status| status.running)
    }

    /// Stops the service and waits until its process has ended. Only the real-engine test stops it: the application
    /// leaves the service alone (D546).
    #[cfg(test)]
    pub fn stop(&self) -> bool {
        self.succeeded(&["service", "stop", "--json"]).is_some()
    }

    /// What the Engine panel shows beside the service's own status document.
    pub fn care(&self) -> Option<Care> {
        let login_start = parse_login_start(&self.succeeded(&["service", "status", "--json"])?)?;
        Some(Care {
            login_start,
            client_id: read_client(self.client_file).map(|record| record.client_id),
        })
    }

    /// Turns the start at login on or off, and answers the state afterwards. A service that runs keeps running.
    pub fn set_login_start(&self, enabled: bool) -> Option<Care> {
        let command = if enabled { "enable" } else { "disable" };
        let login_start = parse_login_start(&self.succeeded(&["service", command, "--json"])?)?;
        Some(Care {
            login_start,
            client_id: read_client(self.client_file).map(|record| record.client_id),
        })
    }

    /// Makes the diagnostic report and answers the path of the file. The engine sends it nowhere.
    pub fn diagnostics(&self) -> Option<String> {
        parse_report_path(&self.succeeded(&["service", "diagnostics"])?)
    }

    /// Waits until no service answers, so a start that follows a stop does not meet the service that is ending.
    /// `true` when it stopped within the attempts.
    pub fn wait_until_stopped(&self, attempts: u32, pause: Duration) -> bool {
        for attempt in 0..attempts {
            match self.status() {
                Some(status) if status.running => {
                    if attempt + 1 < attempts {
                        std::thread::sleep(pause);
                    }
                }
                _ => return true,
            }
        }
        false
    }

    fn register(&self) -> Option<ClientRecord> {
        let mut parts = vec!["client", "add", CLIENT_NAME];
        for scope in SCOPES {
            parts.extend(["--scope", scope]);
        }
        parts.extend(["--origin", self.origin, "--json"]);
        ClientRecord::from_registration(&self.succeeded(&parts)?)
    }

    fn remove_client(&self, client_id: &str) {
        let _ = self.succeeded(&["client", "remove", client_id, "--json"]);
    }

    /// The running service's status, starting it first when it does not run.
    pub fn ensure_running(&self) -> Result<Status, Failure> {
        if let Some(status) = self
            .status()
            .filter(|status| status.running && status.port.is_some())
        {
            return Ok(status);
        }
        self.start()
            .filter(|status| status.port.is_some())
            .ok_or(Failure::WouldNotStart)
    }

    /// True when the running service is older than the minimum, judged by the version it reports.
    pub fn is_too_old(status: &Status, minimum: &str) -> bool {
        !status
            .engine_version
            .as_deref()
            .is_some_and(|version| at_least(version, minimum))
    }

    fn check(&self, probe: &Probe) -> Result<(), Failure> {
        match probe {
            Probe::Info {
                engine_version,
                features,
            } => {
                let complete = REQUIRED_FEATURES
                    .iter()
                    .all(|needed| features.iter().any(|feature| feature == needed));
                if at_least(engine_version, self.minimum) && complete {
                    Ok(())
                } else {
                    eprintln!(
                        "engine service: version {engine_version} with features {features:?} is older than this application needs ({})",
                        self.minimum
                    );
                    Err(Failure::TooOld)
                }
            }
            _ => Err(Failure::WouldNotStart),
        }
    }

    /// Connects to a running service on `port`: uses the stored token, or registers when there is none or the
    /// service refuses it, and confirms the version and the features.
    pub fn connect(&self, port: u16) -> Result<Connected, Failure> {
        let stored = read_client(self.client_file);
        if let Some(record) = &stored {
            let probe = self.prober.info(port, &record.token);
            if probe != Probe::Refused {
                self.check(&probe)?;
                return Ok(Connected {
                    port,
                    token: record.token.clone(),
                });
            }
            eprintln!("engine service: the stored client token was refused; registering again");
        }
        let record = self.register().ok_or(Failure::WouldNotStart)?;
        if let Err(error) = write_client(self.client_file, &record) {
            eprintln!("engine service: the client token could not be stored: {error}");
            self.remove_client(&record.client_id);
            return Err(Failure::WouldNotStart);
        }
        if let Some(old) = stored {
            self.remove_client(&old.client_id);
        }
        self.check(&self.prober.info(port, &record.token))?;
        Ok(Connected {
            port,
            token: record.token,
        })
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::cell::RefCell;
    use std::path::PathBuf;

    const RUNNING: &str = r#"{"schema_version": 2, "running": true, "service": {"schema_version": 1, "port": 37749, "pid": 6946, "engine_version": "0.2.0a13", "api_versions": ["v1"], "started_at": "2026-12-12T18:42:27+00:00"}, "login_start": false, "engine": {"schema_version": 1, "engine_version": "0.2.0a13", "started_at": "2026-12-12T18:42:27+00:00", "running_refresh_id": null, "queued_refresh_ids": [], "next_scheduled_run": null, "latest_error": null}}"#;
    const STOPPED: &str = r#"{"schema_version": 2, "running": false, "service": null, "login_start": true, "engine": null}"#;
    const REGISTERED: &str = r#"{"schema_version": 1, "client": {"schema_version": 1, "client_id": "id-new", "name": "Desktop", "scopes": ["read"], "origin": "tauri://localhost", "user_id": "u", "created_at": "2026-12-12T18:42:47+00:00"}, "token": "ian_new"}"#;

    #[test]
    fn the_status_document_is_read() {
        assert_eq!(
            parse_status(RUNNING),
            Some(Status {
                running: true,
                port: Some(37749),
                engine_version: Some("0.2.0a13".to_string()),
            })
        );
        assert_eq!(
            parse_status(STOPPED),
            Some(Status {
                running: false,
                port: None,
                engine_version: None,
            })
        );
        assert_eq!(parse_status("not json"), None);
    }

    #[test]
    fn the_login_start_and_the_report_path_are_read() {
        assert_eq!(parse_login_start(RUNNING), Some(false));
        assert_eq!(parse_login_start(STOPPED), Some(true));
        assert_eq!(parse_login_start("{}"), None);
        assert_eq!(
            parse_report_path(
                "The diagnostic report is in C:\\logs\\diagnostics-1.json. Nothing was sent. Attach the file to your problem report.\n"
            ),
            Some("C:\\logs\\diagnostics-1.json".to_string())
        );
        assert_eq!(parse_report_path("Something else"), None);
        assert_eq!(
            Care {
                login_start: true,
                client_id: Some("id-1".to_string())
            }
            .to_json(),
            r#"{"login_start":true,"client_id":"id-1"}"#
        );
        assert_eq!(
            Care {
                login_start: false,
                client_id: None
            }
            .to_json(),
            r#"{"login_start":false,"client_id":null}"#
        );
    }

    #[test]
    fn the_care_commands_run_the_engines_own_commands() {
        let probe = prober("0.2.0a15");
        let fake = ian(vec![RUNNING], RUNNING);
        let file = folder("care").join("engine-client.json");
        write_client(
            &file,
            &ClientRecord {
                client_id: "id-old".to_string(),
                token: "ian_old".to_string(),
            },
        )
        .unwrap();
        let service = Service {
            ian: Path::new("ian"),
            runner: &fake,
            prober: &probe,
            client_file: &file,
            origin: "tauri://localhost",
            minimum: "0.2.0a15",
        };

        assert_eq!(
            service.care(),
            Some(Care {
                login_start: false,
                client_id: Some("id-old".to_string())
            })
        );
        service.set_login_start(true);
        service.set_login_start(false);
        assert_eq!(
            fake.calls.borrow().as_slice(),
            [
                "service status --json",
                "service enable --json",
                "service disable --json"
            ]
        );
    }

    #[test]
    fn waiting_for_a_stop_ends_when_no_service_runs() {
        let probe = prober("0.2.0a15");
        let fake = ian(vec![RUNNING, RUNNING, STOPPED], RUNNING);
        let file = folder("wait").join("engine-client.json");
        let service = Service {
            ian: Path::new("ian"),
            runner: &fake,
            prober: &probe,
            client_file: &file,
            origin: "tauri://localhost",
            minimum: "0.2.0a15",
        };

        assert!(service.wait_until_stopped(5, Duration::from_millis(1)));
        assert_eq!(fake.calls.borrow().len(), 3);

        let running = ian(vec![RUNNING], RUNNING);
        let service = Service {
            runner: &running,
            ..service
        };
        assert!(!service.wait_until_stopped(2, Duration::from_millis(1)));
    }

    #[test]
    fn the_info_document_is_read() {
        assert_eq!(
            parse_info(
                r#"{"schema_version":8,"engine_version":"0.2.0a13","features":["service","users"]}"#
            ),
            Some(Probe::Info {
                engine_version: "0.2.0a13".to_string(),
                features: vec!["service".to_string(), "users".to_string()],
            })
        );
    }

    /// An `ian` that answers from a script and records each call.
    struct FakeIan {
        calls: RefCell<Vec<String>>,
        status: RefCell<Vec<&'static str>>,
        start: &'static str,
    }

    impl Runner for FakeIan {
        fn run(
            &self,
            _program: &Path,
            args: &[OsString],
            _environment: &[(&str, OsString)],
        ) -> io::Result<Outcome> {
            let line = args
                .iter()
                .map(|arg| arg.to_string_lossy().into_owned())
                .collect::<Vec<_>>()
                .join(" ");
            self.calls.borrow_mut().push(line.clone());
            let stdout = if line.starts_with("service status") {
                let mut statuses = self.status.borrow_mut();
                if statuses.len() > 1 {
                    statuses.remove(0)
                } else {
                    statuses[0]
                }
            } else if line.starts_with("service start") {
                self.start
            } else if line.starts_with("client add") {
                REGISTERED
            } else {
                "{}"
            };
            Ok(Outcome {
                code: Some(0),
                stdout: stdout.to_string(),
                stderr: String::new(),
            })
        }
    }

    struct FakeProber {
        refused: Vec<&'static str>,
        version: &'static str,
        features: Vec<&'static str>,
    }

    impl Prober for FakeProber {
        fn info(&self, _port: u16, token: &str) -> Probe {
            if self.refused.contains(&token) {
                return Probe::Refused;
            }
            Probe::Info {
                engine_version: self.version.to_string(),
                features: self
                    .features
                    .iter()
                    .map(|feature| feature.to_string())
                    .collect(),
            }
        }
    }

    fn prober(version: &'static str) -> FakeProber {
        FakeProber {
            refused: vec![],
            version,
            features: REQUIRED_FEATURES.to_vec(),
        }
    }

    fn folder(name: &str) -> PathBuf {
        let path =
            std::env::temp_dir().join(format!("iad-service-test-{name}-{}", std::process::id()));
        let _ = fs::remove_dir_all(&path);
        fs::create_dir_all(&path).unwrap();
        path
    }

    fn ian(status: Vec<&'static str>, start: &'static str) -> FakeIan {
        FakeIan {
            calls: RefCell::new(Vec::new()),
            status: RefCell::new(status),
            start,
        }
    }

    #[test]
    fn a_running_service_is_used_and_a_stopped_one_is_started() {
        let probe = prober("0.2.0a13");
        let running = ian(vec![RUNNING], RUNNING);
        let file = folder("running").join("engine-client.json");
        let service = Service {
            ian: Path::new("ian"),
            runner: &running,
            prober: &probe,
            client_file: &file,
            origin: "tauri://localhost",
            minimum: "0.2.0a13",
        };
        assert_eq!(service.ensure_running().unwrap().port, Some(37749));
        assert!(
            !running
                .calls
                .borrow()
                .iter()
                .any(|call| call.starts_with("service start"))
        );

        let stopped = ian(vec![STOPPED], RUNNING);
        let service = Service {
            runner: &stopped,
            ..service
        };
        assert_eq!(service.ensure_running().unwrap().port, Some(37749));
        assert!(
            stopped
                .calls
                .borrow()
                .iter()
                .any(|call| call == "service start --json")
        );

        let never = ian(vec![STOPPED], STOPPED);
        let service = Service {
            runner: &never,
            ..service
        };
        assert_eq!(service.ensure_running(), Err(Failure::WouldNotStart));
    }

    #[test]
    fn the_first_connection_registers_with_every_scope_and_the_origin() {
        let probe = prober("0.2.0a13");
        let fake = ian(vec![RUNNING], RUNNING);
        let file = folder("first").join("engine-client.json");
        let service = Service {
            ian: Path::new("ian"),
            runner: &fake,
            prober: &probe,
            client_file: &file,
            origin: "tauri://localhost",
            minimum: "0.2.0a13",
        };

        let connected = service.connect(37749).unwrap();

        assert_eq!(connected.token, "ian_new");
        assert_eq!(
            fake.calls.borrow().as_slice(),
            [
                "client add Desktop --scope read --scope analyze --scope edit --scope admin --scope engine_admin --origin tauri://localhost --json"
            ]
        );
        assert_eq!(
            read_client(&file),
            Some(ClientRecord {
                client_id: "id-new".to_string(),
                token: "ian_new".to_string()
            })
        );
        #[cfg(unix)]
        {
            use std::os::unix::fs::PermissionsExt;
            assert_eq!(
                fs::metadata(&file).unwrap().permissions().mode() & 0o777,
                0o600
            );
        }
    }

    #[test]
    fn a_stored_token_is_used_and_a_refused_one_is_replaced() {
        let file = folder("stored").join("engine-client.json");
        write_client(
            &file,
            &ClientRecord {
                client_id: "id-old".to_string(),
                token: "ian_old".to_string(),
            },
        )
        .unwrap();
        let fake = ian(vec![RUNNING], RUNNING);
        let probe = prober("0.2.0a13");
        let service = Service {
            ian: Path::new("ian"),
            runner: &fake,
            prober: &probe,
            client_file: &file,
            origin: "tauri://localhost",
            minimum: "0.2.0a13",
        };
        let connected = service.connect(37749).unwrap();
        assert_eq!(connected.token, "ian_old");
        assert!(fake.calls.borrow().is_empty());

        let refusing = FakeProber {
            refused: vec!["ian_old"],
            ..prober("0.2.0a13")
        };
        let service = Service {
            prober: &refusing,
            ..service
        };
        let connected = service.connect(37749).unwrap();
        assert_eq!(connected.token, "ian_new");
        assert_eq!(
            fake.calls.borrow().last().unwrap(),
            "client remove id-old --json"
        );
        assert_eq!(read_client(&file).unwrap().token, "ian_new");
    }

    #[test]
    fn an_older_engine_or_one_without_a_feature_is_too_old() {
        let file = folder("old").join("engine-client.json");
        let fake = ian(vec![RUNNING], RUNNING);
        let old = prober("0.2.0a12");
        let service = Service {
            ian: Path::new("ian"),
            runner: &fake,
            prober: &old,
            client_file: &file,
            origin: "tauri://localhost",
            minimum: "0.2.0a13",
        };
        assert_eq!(service.connect(37749), Err(Failure::TooOld));

        let missing = FakeProber {
            features: vec!["service"],
            ..prober("0.2.0a14")
        };
        let service = Service {
            prober: &missing,
            ..service
        };
        assert_eq!(service.connect(37749), Err(Failure::TooOld));

        let status = parse_status(RUNNING).unwrap();
        assert!(!Service::is_too_old(&status, "0.2.0a13"));
        assert!(Service::is_too_old(&status, "0.2.0a14"));
    }

    /// Runs against a real engine: `IAD_TEST_IAN` names its `ian`, and `IAN_CONFIG_DIR`, `IAN_DATA_DIR` and
    /// `IAN_LOG_DIR` must name throwaway folders, so the computer's real service is never touched. Run with
    /// `cargo test -- --ignored a_real_service`.
    #[test]
    #[ignore = "needs an installed engine and throwaway IAN_* folders"]
    fn a_real_service_starts_registers_and_replaces_a_refused_token() {
        let ian =
            PathBuf::from(std::env::var_os("IAD_TEST_IAN").expect("IAD_TEST_IAN names the engine"));
        for name in ["IAN_CONFIG_DIR", "IAN_DATA_DIR", "IAN_LOG_DIR"] {
            assert!(
                std::env::var_os(name).is_some(),
                "{name} must name a throwaway folder"
            );
        }
        let client_file = std::env::temp_dir().join("iad-real-service-client.json");
        let _ = std::fs::remove_file(&client_file);
        let runner = crate::runner::SystemRunner;
        let service = Service {
            ian: &ian,
            runner: &runner,
            prober: &HttpProber,
            client_file: &client_file,
            origin: "tauri://localhost",
            minimum: "0.2.0a13",
        };

        let status = service.ensure_running().expect("the service starts");
        let port = status.port.expect("a running service has a port");
        let first = service
            .connect(port)
            .expect("the first connection registers");
        let again = service.connect(port).expect("the stored token is used");
        assert_eq!(again.token, first.token);

        let stored = read_client(&client_file).expect("the registration is kept");
        write_client(
            &client_file,
            &ClientRecord {
                client_id: stored.client_id.clone(),
                token: "ian_refused".to_owned(),
            },
        )
        .unwrap();
        let renewed = service.connect(port).expect("a refused token is replaced");
        assert_ne!(renewed.token, first.token);
        assert_ne!(
            read_client(&client_file).unwrap().client_id,
            stored.client_id
        );
        let clients = service
            .succeeded(&["client", "list", "--json"])
            .expect("the clients are listed");
        assert!(
            !clients.contains(&stored.client_id),
            "the old client is removed"
        );

        assert!(service.stop());
        let _ = std::fs::remove_file(&client_file);
    }
}
