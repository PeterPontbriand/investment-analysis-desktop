//! The engine pin: the oldest engine version this application works with.
//!
//! `engine-pin.json` is checked in and compiled into the application. Its `engine_version` is the minimum engine
//! (D529, D552): the application uses the installed engine when it is this version or newer and has the features it
//! needs. The suite installer's catalogue names the same version as the application's `minimum_engine`.

use crate::engine::{JsonValue, parse_json};

const EMBEDDED_PIN: &str = include_str!("../engine-pin.json");

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Pin {
    pub engine_version: String,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub enum PinError {
    NotJson,
    /// `engine_version` is missing, empty or not text.
    Missing,
}

pub fn parse_pin(document: &str) -> Result<Pin, PinError> {
    let Some(JsonValue::Object(fields)) = parse_json(document) else {
        return Err(PinError::NotJson);
    };
    match fields.get("engine_version") {
        Some(JsonValue::String(version)) if !version.is_empty() => Ok(Pin {
            engine_version: version.clone(),
        }),
        _ => Err(PinError::Missing),
    }
}

/// The pin compiled into this build.
pub fn embedded() -> Result<Pin, PinError> {
    parse_pin(EMBEDDED_PIN)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn the_pin_in_this_build_parses() {
        assert!(embedded().is_ok());
    }

    #[test]
    fn the_version_is_read_and_a_missing_one_is_refused() {
        assert_eq!(
            parse_pin(r#"{"engine_version": "0.2.0a14"}"#),
            Ok(Pin {
                engine_version: "0.2.0a14".to_string()
            })
        );
        assert_eq!(
            parse_pin(r#"{"engine_version": ""}"#),
            Err(PinError::Missing)
        );
        assert_eq!(parse_pin("{}"), Err(PinError::Missing));
        assert_eq!(parse_pin("not json"), Err(PinError::NotJson));
    }
}
