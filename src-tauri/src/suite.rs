//! Opening the suite installer, which installs and updates the engine (D551).
//!
//! At each start the suite installer writes `suite-installer.json` in its own folder, `investment-analysis-suite` in
//! the user's local application data. The record holds `format` (1), its `version` and `program`, the path of its own
//! program: the `.exe` on Windows, the `.app` folder on macOS and the AppImage file on Linux. The application starts
//! that program. When the record or the program is missing, the webview opens the suite's download page instead.

use std::fs;
use std::io;
use std::path::{Path, PathBuf};
use std::process::{Command, Stdio};

use crate::engine::{JsonValue, parse_json};

/// The suite installer's own folder in the user's local application data.
pub const SUITE_FOLDER_NAME: &str = "investment-analysis-suite";

/// The record's file name in that folder.
pub const RECORD_FILE_NAME: &str = "suite-installer.json";

/// The record format this application reads.
const RECORD_FORMAT: &str = "1";

/// The program the record names, when the record has the known format and names an absolute path.
pub fn parse_record(document: &str) -> Option<PathBuf> {
    let Some(JsonValue::Object(fields)) = parse_json(document.trim()) else {
        return None;
    };
    if !matches!(fields.get("format"), Some(JsonValue::Number(format)) if format == RECORD_FORMAT) {
        return None;
    }
    match fields.get("program") {
        Some(JsonValue::String(program)) if !program.is_empty() => {
            Some(PathBuf::from(program)).filter(|path| path.is_absolute())
        }
        _ => None,
    }
}

/// The suite installer's program, when its record names one that is still there.
pub fn installer_program(local_data_dir: &Path) -> Option<PathBuf> {
    let record = local_data_dir
        .join(SUITE_FOLDER_NAME)
        .join(RECORD_FILE_NAME);
    parse_record(&fs::read_to_string(record).ok()?).filter(|program| program.exists())
}

/// Starts the program and does not wait for it. On macOS an application folder opens through `open`.
fn launch(program: &Path) -> io::Result<()> {
    let mut command = if cfg!(target_os = "macos") {
        let mut open = Command::new("open");
        open.arg(program);
        open
    } else {
        Command::new(program)
    };
    command
        .stdin(Stdio::null())
        .stdout(Stdio::null())
        .stderr(Stdio::null())
        .spawn()
        .map(|_| ())
}

/// Starts the suite installer. Returns false when it cannot be found or started; the webview then opens the
/// download page.
pub fn open_installer(local_data_dir: &Path) -> bool {
    let Some(program) = installer_program(local_data_dir) else {
        return false;
    };
    match launch(&program) {
        Ok(()) => true,
        Err(error) => {
            eprintln!("suite installer: {program:?} could not be started: {error}");
            false
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn absolute(name: &str) -> PathBuf {
        std::env::temp_dir().join(name)
    }

    #[test]
    fn the_record_names_an_absolute_program() {
        let program = absolute("Investment Analysis Suite Installer.exe");
        let document = format!(
            r#"{{"format": 1, "version": "0.1.1", "program": {}}}"#,
            crate::engine::json_string(&program.to_string_lossy())
        );

        assert_eq!(parse_record(&document), Some(program));
    }

    #[test]
    fn an_unknown_format_or_a_relative_path_is_refused() {
        assert_eq!(
            parse_record(r#"{"format": 2, "version": "0.1.1", "program": "/x"}"#),
            None
        );
        assert_eq!(
            parse_record(r#"{"format": 1, "version": "0.1.1", "program": "relative"}"#),
            None
        );
        assert_eq!(parse_record(r#"{"format": 1, "version": "0.1.1"}"#), None);
        assert_eq!(parse_record("not json"), None);
    }

    #[test]
    fn a_missing_record_or_program_finds_nothing() {
        let local = absolute("iad-suite-record");
        let _ = fs::remove_dir_all(&local);
        let folder = local.join(SUITE_FOLDER_NAME);
        fs::create_dir_all(&folder).unwrap();
        assert_eq!(installer_program(&local), None);
        assert!(!open_installer(&local));

        let program = local.join("installer-program");
        let record = format!(
            r#"{{"format": 1, "version": "0.1.1", "program": {}}}"#,
            crate::engine::json_string(&program.to_string_lossy())
        );
        fs::write(folder.join(RECORD_FILE_NAME), record).unwrap();
        assert_eq!(installer_program(&local), None);

        fs::write(&program, "").unwrap();
        assert_eq!(installer_program(&local), Some(program));
        fs::remove_dir_all(local).unwrap();
    }
}
