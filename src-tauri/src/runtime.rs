//! Where the installed engine is, and how engine versions compare.
//!
//! The runtime folder holds the engine that the suite installer installs (EI11, D549). It is a folder of its own in
//! the user's local application data, so that every application on the computer uses the same engine. The engine's
//! installation guide documents its layout: `installs/<version>-<n>/` holds one install with its Python environment
//! in `venv`, and the marker `current.json` names the live install. The application only reads it: it never
//! downloads, installs or updates the engine.

use std::cmp::Ordering;
use std::ffi::OsString;
use std::fs;
use std::path::{Path, PathBuf};

use crate::engine::{JsonValue, parse_json};

/// The name of the runtime folder in the user's local application data.
pub const RUNTIME_FOLDER_NAME: &str = "investment-analysis-engine-runtime";

/// The engine setting that moves the runtime folder, for tests and sandboxes. It counts only as an absolute path, as
/// the engine requires.
pub const RUNTIME_VARIABLE: &str = "IAN_RUNTIME_DIR";

/// The runtime folder: `IAN_RUNTIME_DIR` when it holds an absolute path, otherwise the folder under the local
/// application data folder.
pub fn runtime_dir(local_data_dir: &Path, variable: Option<OsString>) -> PathBuf {
    variable
        .map(PathBuf::from)
        .filter(|path| path.is_absolute())
        .unwrap_or_else(|| local_data_dir.join(RUNTIME_FOLDER_NAME))
}

/// What `current.json` says about the live install. The engine writes more fields; only these are read.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Marker {
    /// The name of the folder under `installs/`.
    pub install: String,
    pub engine_version: String,
}

/// True when the name is one plain folder name, which is safe to join onto a path.
fn is_install_name(name: &str) -> bool {
    !name.is_empty() && !name.contains(['/', '\\']) && name != "." && name != ".."
}

fn parse_marker(document: &str) -> Option<Marker> {
    let Some(JsonValue::Object(fields)) = parse_json(document.trim()) else {
        return None;
    };
    let text = |key: &str| match fields.get(key) {
        Some(JsonValue::String(value)) if !value.is_empty() => Some(value.clone()),
        _ => None,
    };
    let install = text("install").filter(|name| is_install_name(name))?;
    Some(Marker {
        install,
        engine_version: text("engine_version")?,
    })
}

/// The marker of the runtime folder, when it is there and readable.
pub fn read_marker(runtime: &Path) -> Option<Marker> {
    parse_marker(&fs::read_to_string(runtime.join("current.json")).ok()?)
}

/// The `ian` command of one install: `venv/Scripts/ian.exe` on Windows, `venv/bin/ian` elsewhere. The application
/// runs it directly, not the `bin` shim, which on Windows is a command script.
pub fn install_ian(runtime: &Path, install: &str) -> PathBuf {
    let venv = runtime.join("installs").join(install).join("venv");
    if cfg!(windows) {
        venv.join("Scripts").join("ian.exe")
    } else {
        venv.join("bin").join("ian")
    }
}

/// The engine the runtime folder holds.
#[derive(Debug, Clone, PartialEq, Eq)]
pub enum Installed {
    /// No readable marker, or the install it names has no `ian`.
    Missing,
    /// The live install's version and its `ian`.
    Found {
        engine_version: String,
        ian: PathBuf,
    },
}

/// Reads the runtime folder.
pub fn installed(runtime: &Path) -> Installed {
    let Some(marker) = read_marker(runtime) else {
        return Installed::Missing;
    };
    let ian = install_ian(runtime, &marker.install);
    if ian.is_file() {
        Installed::Found {
            engine_version: marker.engine_version,
            ian,
        }
    } else {
        Installed::Missing
    }
}

/// The parts of an engine version that order it: the release numbers, then the pre-release stage and number. A
/// release has no stage and comes after every pre-release of the same numbers.
#[derive(Debug, Clone, PartialEq, Eq)]
struct Version {
    release: Vec<u64>,
    /// `0` alpha, `1` beta, `2` release candidate, `3` final release.
    stage: u8,
    stage_number: u64,
}

fn parse(text: &str) -> Option<Version> {
    let text = text.trim();
    let split = text
        .find(|character: char| character.is_ascii_alphabetic())
        .unwrap_or(text.len());
    let (numbers, suffix) = text.split_at(split);
    let release = numbers
        .split('.')
        .map(|part| part.parse::<u64>().ok())
        .collect::<Option<Vec<u64>>>()?;
    if release.is_empty() {
        return None;
    }
    let (stage, rest) = if suffix.is_empty() {
        (3, "0")
    } else if let Some(rest) = suffix.strip_prefix("rc") {
        (2, rest)
    } else if let Some(rest) = suffix.strip_prefix('b') {
        (1, rest)
    } else {
        (0, suffix.strip_prefix('a')?)
    };
    Some(Version {
        release,
        stage,
        stage_number: rest.parse().ok()?,
    })
}

fn compare_release(left: &[u64], right: &[u64]) -> Ordering {
    let length = left.len().max(right.len());
    (0..length)
        .map(|index| {
            let a = left.get(index).copied().unwrap_or(0);
            let b = right.get(index).copied().unwrap_or(0);
            a.cmp(&b)
        })
        .find(|ordering| *ordering != Ordering::Equal)
        .unwrap_or(Ordering::Equal)
}

/// Compares two engine versions such as `0.2.0a13`, `1.0.0rc1` and `1.0.0`, or `None` when either cannot be read.
pub fn compare_versions(left: &str, right: &str) -> Option<Ordering> {
    let (left, right) = (parse(left)?, parse(right)?);
    Some(
        compare_release(&left.release, &right.release)
            .then(left.stage.cmp(&right.stage))
            .then(left.stage_number.cmp(&right.stage_number)),
    )
}

/// True when `version` is `minimum` or newer. A version that cannot be read is never enough.
pub fn at_least(version: &str, minimum: &str) -> bool {
    matches!(
        compare_versions(version, minimum),
        Some(Ordering::Greater | Ordering::Equal)
    )
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn pre_releases_order_by_stage_then_number() {
        assert_eq!(
            compare_versions("0.2.0a13", "0.2.0a9"),
            Some(Ordering::Greater)
        );
        assert_eq!(
            compare_versions("0.2.0a13", "0.2.0a13"),
            Some(Ordering::Equal)
        );
        assert_eq!(
            compare_versions("1.0.0rc1", "1.0.0b2"),
            Some(Ordering::Greater)
        );
        assert_eq!(compare_versions("1.0.0rc2", "1.0.0"), Some(Ordering::Less));
        assert_eq!(
            compare_versions("1.0.0rc1", "0.2.0a13"),
            Some(Ordering::Greater)
        );
        assert_eq!(compare_versions("1.0", "1.0.0"), Some(Ordering::Equal));
        assert_eq!(compare_versions("1.10.0", "1.9.0"), Some(Ordering::Greater));
    }

    #[test]
    fn a_version_that_cannot_be_read_is_never_enough() {
        assert_eq!(compare_versions("0.2.0.dev1", "0.2.0"), None);
        assert_eq!(compare_versions("", "0.2.0"), None);
        assert!(!at_least("unknown", "0.2.0a13"));
        assert!(at_least("0.2.0a14", "0.2.0a13"));
        assert!(!at_least("0.2.0a12", "0.2.0a13"));
    }

    #[test]
    fn the_runtime_folder_is_beside_other_applications_data() {
        assert_eq!(
            runtime_dir(Path::new("local"), None),
            Path::new("local").join("investment-analysis-engine-runtime")
        );
    }

    #[test]
    fn an_absolute_runtime_variable_moves_the_folder_and_a_relative_one_does_not() {
        let absolute = std::env::temp_dir().join("iad-runtime-moved");
        assert_eq!(
            runtime_dir(Path::new("local"), Some(absolute.clone().into_os_string())),
            absolute
        );
        assert_eq!(
            runtime_dir(Path::new("local"), Some(OsString::from("relative"))),
            Path::new("local").join(RUNTIME_FOLDER_NAME)
        );
    }

    fn runtime(name: &str) -> PathBuf {
        let folder = std::env::temp_dir().join(name);
        let _ = fs::remove_dir_all(&folder);
        fs::create_dir_all(&folder).unwrap();
        folder
    }

    #[test]
    fn the_marker_names_the_live_install_and_its_ian() {
        let folder = runtime("iad-runtime-found");
        fs::write(
            folder.join("current.json"),
            r#"{"install": "0.2.0a14-1", "engine_version": "0.2.0a14", "wheel_sha256": "x", "requirements_sha256": "y"}"#,
        )
        .unwrap();
        assert_eq!(installed(&folder), Installed::Missing);

        let ian = install_ian(&folder, "0.2.0a14-1");
        fs::create_dir_all(ian.parent().unwrap()).unwrap();
        fs::write(&ian, "").unwrap();
        assert_eq!(
            installed(&folder),
            Installed::Found {
                engine_version: "0.2.0a14".to_string(),
                ian,
            }
        );
        fs::remove_dir_all(folder).unwrap();
    }

    #[test]
    fn a_missing_or_unsafe_marker_finds_no_engine() {
        let folder = runtime("iad-runtime-missing");
        assert_eq!(installed(&folder), Installed::Missing);

        for document in [
            "not json",
            r#"{"engine_version": "0.2.0a14"}"#,
            r#"{"install": "0.2.0a14-1"}"#,
            r#"{"install": "../elsewhere", "engine_version": "0.2.0a14"}"#,
            r#"{"install": "..", "engine_version": "0.2.0a14"}"#,
        ] {
            fs::write(folder.join("current.json"), document).unwrap();
            assert_eq!(read_marker(&folder), None, "{document}");
        }
        fs::remove_dir_all(folder).unwrap();
    }
}
