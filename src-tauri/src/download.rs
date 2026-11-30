//! The real download: one HTTPS GET into a file, with a size cap and timeouts.
//!
//! The caller checks the file's SHA-256 against the pin afterwards; this module decides nothing about trust. Only
//! HTTPS addresses are fetched, redirects are followed a few times (a release download is redirected to a storage
//! host), and a file larger than the cap is thrown away.

use std::fs;
use std::io::{self, Read};
use std::path::Path;
use std::time::Duration;

use crate::install::{FetchError, Fetcher};

/// The largest file the application downloads: well above the engine wheel and the dependency list.
const MAX_BYTES: u64 = 8 * 1024 * 1024;
const CONNECT_TIMEOUT: Duration = Duration::from_secs(15);
const TOTAL_TIMEOUT: Duration = Duration::from_secs(120);
const MAX_REDIRECTS: u32 = 5;

pub struct HttpFetcher;

impl Fetcher for HttpFetcher {
    fn fetch(&self, url: &str, destination: &Path) -> Result<(), FetchError> {
        if !url.starts_with("https://") {
            return Err(FetchError::Rejected);
        }
        let agent: ureq::Agent = ureq::Agent::config_builder()
            .https_only(true)
            .max_redirects(MAX_REDIRECTS)
            .timeout_connect(Some(CONNECT_TIMEOUT))
            .timeout_global(Some(TOTAL_TIMEOUT))
            .http_status_as_error(false)
            .build()
            .into();
        let response = agent.get(url).call().map_err(|error| {
            eprintln!("download: the request failed: {error}");
            FetchError::Transport
        })?;
        if !response.status().is_success() {
            eprintln!("download: the server answered {}", response.status());
            return Err(FetchError::Rejected);
        }
        let mut body = response.into_body();
        let mut reader = body.as_reader().take(MAX_BYTES + 1);
        let result = write_limited(&mut reader, destination);
        if result.is_err() {
            let _ = fs::remove_file(destination);
        }
        result
    }
}

fn write_limited(reader: &mut impl Read, destination: &Path) -> Result<(), FetchError> {
    let mut file = fs::File::create(destination).map_err(|error| {
        eprintln!("download: the file could not be created: {error}");
        FetchError::Rejected
    })?;
    let copied = io::copy(reader, &mut file).map_err(|error| {
        eprintln!("download: the transfer failed: {error}");
        FetchError::Transport
    })?;
    if copied > MAX_BYTES {
        eprintln!("download: the file is larger than the allowed size");
        return Err(FetchError::Rejected);
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::io::Cursor;

    #[test]
    fn a_plain_address_is_never_fetched() {
        let destination = std::env::temp_dir().join("iad-download-test-plain");

        assert_eq!(
            HttpFetcher.fetch("http://example.test/file", &destination),
            Err(FetchError::Rejected)
        );
        assert!(!destination.exists());
    }

    #[test]
    fn a_file_over_the_cap_is_rejected() {
        let directory = std::env::temp_dir().join("iad-download-test-cap");
        fs::create_dir_all(&directory).unwrap();
        let destination = directory.join("big.bin");
        let mut big = Cursor::new(vec![0u8; (MAX_BYTES + 1) as usize]).take(MAX_BYTES + 1);

        assert_eq!(
            write_limited(&mut big, &destination),
            Err(FetchError::Rejected)
        );
        fs::remove_dir_all(directory).unwrap();
    }

    #[test]
    fn a_file_within_the_cap_is_written() {
        let directory = std::env::temp_dir().join("iad-download-test-ok");
        fs::create_dir_all(&directory).unwrap();
        let destination = directory.join("small.bin");

        assert_eq!(
            write_limited(&mut Cursor::new(b"abc".to_vec()), &destination),
            Ok(())
        );
        assert_eq!(fs::read(&destination).unwrap(), b"abc");
        fs::remove_dir_all(directory).unwrap();
    }

    /// Needs the internet: `cargo test -- --ignored`. Downloads the pinned dependency list and checks it.
    #[test]
    #[ignore = "needs the internet"]
    fn the_pinned_dependency_list_downloads_and_matches_its_checksum() {
        let pin = crate::pin::embedded().unwrap();
        let directory = std::env::temp_dir().join("iad-download-test-real");
        fs::create_dir_all(&directory).unwrap();
        let destination = directory.join(&pin.requirements.file);
        let url = format!("{}{}", pin.base_url, pin.requirements.file);

        assert_eq!(HttpFetcher.fetch(&url, &destination), Ok(()));
        assert!(crate::pin::file_matches(
            &destination,
            &pin.requirements.sha256
        ));
        fs::remove_dir_all(directory).unwrap();
    }
}
