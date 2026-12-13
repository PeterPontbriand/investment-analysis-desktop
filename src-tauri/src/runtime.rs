//! Where the engine runtime lives, and how engine versions compare.
//!
//! The runtime is the engine's own Python environment. It lives in a folder of its own in the user's local application
//! data, not in the application's folder, so that every application on the computer uses the same engine and
//! uninstalling one of them leaves it in place. The layout inside it is the one `install` writes: `installs/<id>/` and
//! the marker `current.json`.

use std::cmp::Ordering;
use std::path::{Path, PathBuf};

/// The name of the runtime folder in the user's local application data.
pub const RUNTIME_FOLDER_NAME: &str = "investment-analysis-engine-runtime";

/// The runtime folder under a local application data folder.
pub fn runtime_dir(local_data_dir: &Path) -> PathBuf {
    local_data_dir.join(RUNTIME_FOLDER_NAME)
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
            runtime_dir(Path::new("local")),
            Path::new("local").join("investment-analysis-engine-runtime")
        );
    }
}
