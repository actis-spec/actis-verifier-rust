//! Open and read ACTIS bundle ZIP; ensure required files exist and return contents.

use crate::errors::{VerifierError, VerifierError::MissingFile};
use std::collections::HashMap;
use std::io::Read;
use std::path::Path;

const TRANSCRIPT_PATH: &str = "input/transcript.json";
const MANIFEST_PATH: &str = "manifest.json";
const CHECKSUMS_PATH: &str = "checksums.sha256";

/// Required paths that must exist in the bundle. manifest.json is optional (some test vectors omit it).
#[allow(dead_code)]
pub fn required_files() -> [&'static str; 2] {
    [TRANSCRIPT_PATH, CHECKSUMS_PATH]
}

/// Contents read from the bundle.
#[derive(Debug, Default)]
pub struct BundleContents {
    pub transcript_json: String,
    pub manifest_json: String, // optional; empty if not present
    pub checksums_txt: String,
    /// All other file names -> raw bytes (for checksum verification).
    pub file_bytes: HashMap<String, Vec<u8>>,
}

/// Open zip at `path`, confirm required files exist, read their contents and collect file bytes for checksums.
pub fn read_bundle(zip_path: &Path) -> Result<BundleContents, VerifierError> {
    let file = std::fs::File::open(zip_path).map_err(VerifierError::Io)?;
    let mut archive = zip::ZipArchive::new(file).map_err(VerifierError::Zip)?;

    let mut transcript_json = String::new();
    let mut manifest_json = String::new();
    let mut checksums_txt = String::new();
    let mut file_bytes: HashMap<String, Vec<u8>> = HashMap::new();

    for i in 0..archive.len() {
        let mut entry = archive.by_index(i).map_err(VerifierError::Zip)?;
        let name = entry.name().to_string();
        if name.ends_with('/') {
            continue;
        }
        let mut buf = Vec::new();
        entry.read_to_end(&mut buf).map_err(VerifierError::Io)?;
        let s = String::from_utf8_lossy(&buf).into_owned();
        match name.as_str() {
            TRANSCRIPT_PATH => transcript_json = s,
            MANIFEST_PATH => manifest_json = s,
            CHECKSUMS_PATH => checksums_txt = s,
            _ => {
                file_bytes.insert(name, buf);
            }
        }
    }

    if transcript_json.is_empty() {
        return Err(MissingFile(TRANSCRIPT_PATH.to_string()));
    }
    if checksums_txt.is_empty() {
        return Err(MissingFile(CHECKSUMS_PATH.to_string()));
    }

    Ok(BundleContents {
        transcript_json,
        manifest_json,
        checksums_txt,
        file_bytes,
    })
}
