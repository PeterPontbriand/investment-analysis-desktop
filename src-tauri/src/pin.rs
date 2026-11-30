//! The engine pin: which engine the application installs, and the checksums of what it installs it from.
//!
//! `engine-pin.json` is checked in and compiled into the application. It names the engine version, the Python
//! version, the release address the wheel and the hashed dependency list are downloaded from, and the SHA-256 of
//! both files. A file is checked against its checksum before it is used, never after.

use std::collections::HashMap;
use std::fs;
use std::io::{self, Read};
use std::path::Path;

use sha2::{Digest, Sha256};

use crate::engine::{JsonValue, parse_json};

const EMBEDDED_PIN: &str = include_str!("../engine-pin.json");

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct PinFile {
    pub file: String,
    pub sha256: String,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Pin {
    pub engine_version: String,
    pub python: String,
    /// The release folder both files are downloaded from: an `https://` address that ends in `/`.
    pub base_url: String,
    pub wheel: PinFile,
    pub requirements: PinFile,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub enum PinError {
    NotJson,
    /// A field is missing or is not text.
    Missing(&'static str),
    /// A checksum is not 64 lowercase hexadecimal digits.
    BadChecksum(&'static str),
    /// The release address is not an `https://` address ending in `/`, or a file name is not a plain file name.
    BadAddress(&'static str),
}

fn is_checksum(text: &str) -> bool {
    text.len() == 64
        && text
            .bytes()
            .all(|byte| matches!(byte, b'0'..=b'9' | b'a'..=b'f'))
}

fn text<'a>(
    fields: &'a HashMap<String, JsonValue>,
    key: &'static str,
) -> Result<&'a str, PinError> {
    match fields.get(key) {
        Some(JsonValue::String(value)) if !value.is_empty() => Ok(value),
        _ => Err(PinError::Missing(key)),
    }
}

fn pin_file(fields: &HashMap<String, JsonValue>, key: &'static str) -> Result<PinFile, PinError> {
    let Some(JsonValue::Object(inner)) = fields.get(key) else {
        return Err(PinError::Missing(key));
    };
    let file = text(inner, "file").map_err(|_| PinError::Missing(key))?;
    let sha256 = text(inner, "sha256").map_err(|_| PinError::Missing(key))?;
    if !is_checksum(sha256) {
        return Err(PinError::BadChecksum(key));
    }
    Ok(PinFile {
        file: file.to_string(),
        sha256: sha256.to_string(),
    })
}

fn is_plain_file_name(name: &str) -> bool {
    !name.is_empty()
        && name
            .bytes()
            .all(|byte| byte.is_ascii_alphanumeric() || matches!(byte, b'.' | b'_' | b'-' | b'+'))
        && !name.starts_with('.')
}

pub fn parse_pin(document: &str) -> Result<Pin, PinError> {
    let Some(JsonValue::Object(fields)) = parse_json(document) else {
        return Err(PinError::NotJson);
    };
    let engine_version = text(&fields, "engine_version")?;
    let python = text(&fields, "python")?;
    let base_url = text(&fields, "base_url")?;
    if !base_url.starts_with("https://") || !base_url.ends_with('/') || base_url.contains(' ') {
        return Err(PinError::BadAddress("base_url"));
    }
    let wheel = pin_file(&fields, "wheel")?;
    if !is_plain_file_name(&wheel.file) {
        return Err(PinError::BadAddress("wheel"));
    }
    let requirements = pin_file(&fields, "requirements")?;
    if !is_plain_file_name(&requirements.file) {
        return Err(PinError::BadAddress("requirements"));
    }
    Ok(Pin {
        engine_version: engine_version.to_string(),
        python: python.to_string(),
        base_url: base_url.to_string(),
        wheel,
        requirements,
    })
}

/// The pin compiled into this build.
pub fn embedded() -> Result<Pin, PinError> {
    parse_pin(EMBEDDED_PIN)
}

fn hex(bytes: &[u8]) -> String {
    bytes.iter().map(|byte| format!("{byte:02x}")).collect()
}

pub fn sha256_of(reader: &mut impl Read) -> io::Result<String> {
    let mut hasher = Sha256::new();
    let mut buffer = [0u8; 64 * 1024];
    loop {
        let count = reader.read(&mut buffer)?;
        if count == 0 {
            return Ok(hex(&hasher.finalize()));
        }
        hasher.update(&buffer[..count]);
    }
}

/// True when the file exists and its SHA-256 is the expected one.
pub fn file_matches(path: &Path, expected: &str) -> bool {
    fs::File::open(path)
        .and_then(|mut file| sha256_of(&mut file))
        .is_ok_and(|actual| actual == expected)
}

#[cfg(test)]
mod tests {
    use super::*;

    const GOOD: &str = r#"{
        "engine_version": "0.1.0", "python": "3.12", "base_url": "https://example.test/releases/v0.1.0/",
        "wheel": {"file": "e.whl", "sha256": "e979d7a4238c72a9eb9866a6ff9b99342fc883109742381dad3ed45ef9e1f09b"},
        "requirements": {"file": "requirements.txt", "sha256": "4d0e5cfa9d6ce7205f815ca31f5f00f116f364ccb64c42bd835bc6549222c7f0"},
        "note": "ignored"
    }"#;

    #[test]
    fn a_good_pin_is_read() {
        let pin = parse_pin(GOOD).unwrap();

        assert_eq!(pin.engine_version, "0.1.0");
        assert_eq!(pin.python, "3.12");
        assert_eq!(pin.base_url, "https://example.test/releases/v0.1.0/");
        assert_eq!(pin.wheel.file, "e.whl");
        assert_eq!(pin.requirements.file, "requirements.txt");
    }

    #[test]
    fn the_pin_in_this_build_parses() {
        assert!(embedded().is_ok());
    }

    #[test]
    fn a_missing_field_is_named() {
        let without = GOOD.replace(r#""python": "3.12","#, "");

        assert_eq!(parse_pin(&without), Err(PinError::Missing("python")));
        assert_eq!(
            parse_pin(r#"{"engine_version": "1"}"#),
            Err(PinError::Missing("python"))
        );
        assert_eq!(parse_pin("not json"), Err(PinError::NotJson));
    }

    #[test]
    fn a_checksum_that_is_not_64_lowercase_hex_digits_is_refused() {
        let short = GOOD.replace("e979d7a4", "e979");
        let upper = GOOD.replace("e979d7a4", "E979D7A4");

        assert_eq!(parse_pin(&short), Err(PinError::BadChecksum("wheel")));
        assert_eq!(parse_pin(&upper), Err(PinError::BadChecksum("wheel")));
    }

    #[test]
    fn a_release_address_must_be_https_and_end_in_a_slash() {
        let plain = GOOD.replace("https://example.test", "http://example.test");
        let no_slash = GOOD.replace("v0.1.0/\"", "v0.1.0\"");

        assert_eq!(parse_pin(&plain), Err(PinError::BadAddress("base_url")));
        assert_eq!(parse_pin(&no_slash), Err(PinError::BadAddress("base_url")));
    }

    #[test]
    fn a_file_name_cannot_leave_the_release_folder() {
        let up = GOOD.replace("\"e.whl\"", "\"../e.whl\"");
        let query = GOOD.replace("\"requirements.txt\"", "\"requirements.txt?x=1\"");

        assert_eq!(parse_pin(&up), Err(PinError::BadAddress("wheel")));
        assert_eq!(parse_pin(&query), Err(PinError::BadAddress("requirements")));
    }

    #[test]
    fn a_checksum_matches_only_the_same_bytes() {
        let directory = std::env::temp_dir().join("iad-pin-test-checksum");
        fs::create_dir_all(&directory).unwrap();
        let file = directory.join("file.bin");
        fs::write(&file, "abc").unwrap();
        let abc = "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad";

        assert!(file_matches(&file, abc));
        assert!(!file_matches(&file, &abc.replace("ba78", "ba79")));
        assert!(!file_matches(&directory.join("missing"), abc));
        fs::remove_dir_all(directory).unwrap();
    }
}
