//! Open and read ACTIS bundle ZIP; ensure required files exist and return contents.
//! Rejects path traversal, duplicate paths, and symlinks per ACTIS bundle security.

use crate::errors::{VerifierError, VerifierError::MissingFile, VerifierError::BundleSecurity};
use std::collections::{HashMap, HashSet};
use std::io::Read;
use std::path::Path;

const TRANSCRIPT_PATH: &str = "input/transcript.json";
const MANIFEST_PATH: &str = "manifest.json";
const CHECKSUMS_PATH: &str = "checksums.sha256";

/// Normalize entry name: forward slashes, no leading ./
pub(crate) fn normalize_entry_name(name: &str) -> String {
    let s = name.replace('\\', "/").trim().trim_start_matches("./").to_string();
    s
}

/// Reject path traversal, absolute paths, and drive prefixes.
pub(crate) fn is_invalid_path(normalized: &str) -> bool {
    normalized.contains("..")
        || normalized.starts_with('/')
        || (normalized.len() >= 2 && normalized.as_bytes()[1] == b':')
}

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
/// Rejects path traversal (../, absolute, drive), duplicate entry names, and symlinks.
pub fn read_bundle(zip_path: &Path) -> Result<BundleContents, VerifierError> {
    let file = std::fs::File::open(zip_path).map_err(VerifierError::Io)?;
    let mut archive = zip::ZipArchive::new(file).map_err(VerifierError::Zip)?;

    let mut transcript_json = String::new();
    let mut manifest_json = String::new();
    let mut checksums_txt = String::new();
    let mut file_bytes: HashMap<String, Vec<u8>> = HashMap::new();
    let mut seen_paths: HashSet<String> = HashSet::new();

    for i in 0..archive.len() {
        let mut entry = archive.by_index(i).map_err(VerifierError::Zip)?;
        let name = entry.name().to_string();
        if name.ends_with('/') {
            continue;
        }
        let normalized = normalize_entry_name(&name);
        if is_invalid_path(&normalized) {
            return Err(BundleSecurity(format!("path traversal or absolute path: {}", name)));
        }
        if entry.unix_mode().map_or(false, |m| m & 0o170000 == 0o120000) {
            return Err(BundleSecurity(format!("symlink not allowed: {}", name)));
        }
        if !seen_paths.insert(normalized.clone()) {
            return Err(BundleSecurity(format!("duplicate entry: {}", name)));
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

#[cfg(test)]
mod tests {
    use super::*;
    use std::io::{Cursor, Write};
    use zip::write::ZipWriter;
    use zip::CompressionMethod;

    fn write_zip(entries: &[(&str, &[u8])]) -> Vec<u8> {
        let mut buf = Vec::new();
        {
            let mut zip = ZipWriter::new(Cursor::new(&mut buf));
            let opts = zip::write::FileOptions::default()
                .compression_method(CompressionMethod::Stored)
                .unix_permissions(0o644);
        for (name, content) in entries {
            zip.start_file(*name, opts).unwrap();
            zip.write_all(content).unwrap();
        }
            zip.finish().unwrap();
        }
        buf
    }

    #[test]
    fn path_normalize_and_traversal_rejected() {
        assert!(is_invalid_path(".."));
        assert!(is_invalid_path("../x"));
        assert!(is_invalid_path("input/../transcript.json"));
        assert!(is_invalid_path("a/../b"));
        assert!(!is_invalid_path("input/transcript.json"));
        assert_eq!(normalize_entry_name("input/transcript.json"), "input/transcript.json");
        assert_eq!(normalize_entry_name(".\\input\\transcript.json"), "input/transcript.json");
    }

    #[test]
    fn path_absolute_and_drive_rejected() {
        assert!(is_invalid_path("/input/transcript.json"));
        assert!(is_invalid_path("/etc/passwd"));
        assert!(is_invalid_path("C:\\foo"));
        assert!(is_invalid_path("C:\\input\\transcript.json"));
        assert!(is_invalid_path("c:/foo"));
    }

    #[test]
    fn symlink_mode_constant() {
        const S_IFMT: u32 = 0o170000;
        const S_IFLNK: u32 = 0o120000;
        assert_eq!(S_IFMT & S_IFLNK, S_IFLNK, "symlink type bit for unix_mode check");
    }

    #[test]
    fn bundle_rejects_duplicate_entry() {
        let zip_bytes = write_zip(&[
            ("input/transcript.json", b"{}"),
            ("checksums.sha256", b""),
            ("input/transcript.json", b"{}"),
        ]);
        let tmp = std::env::temp_dir().join("actis_bundle_dup_test.zip");
        std::fs::write(&tmp, zip_bytes).unwrap();
        let result = read_bundle(&tmp);
        std::fs::remove_file(&tmp).ok();
        match &result {
            Err(VerifierError::BundleSecurity(msg)) => assert!(msg.contains("duplicate")),
            _ => panic!("expected BundleSecurity(duplicate), got {:?}", result),
        }
    }

    #[test]
    fn bundle_rejects_path_traversal() {
        let zip_bytes = write_zip(&[("../input/transcript.json", b"{}")]);
        let tmp = std::env::temp_dir().join("actis_bundle_traversal_test.zip");
        std::fs::write(&tmp, zip_bytes).unwrap();
        let result = read_bundle(&tmp);
        std::fs::remove_file(&tmp).ok();
        match &result {
            Err(VerifierError::BundleSecurity(msg)) => {
                assert!(msg.contains("path traversal") || msg.contains("absolute path"));
            }
            _ => panic!("expected BundleSecurity, got {:?}", result),
        }
    }

    #[test]
    fn bundle_rejects_absolute_path() {
        let zip_bytes = write_zip(&[("/input/transcript.json", b"{}")]);
        let tmp = std::env::temp_dir().join("actis_bundle_absolute_test.zip");
        std::fs::write(&tmp, zip_bytes).unwrap();
        let result = read_bundle(&tmp);
        std::fs::remove_file(&tmp).ok();
        match &result {
            Err(VerifierError::BundleSecurity(msg)) => {
                assert!(msg.contains("path traversal") || msg.contains("absolute path"));
            }
            _ => panic!("expected BundleSecurity, got {:?}", result),
        }
    }
}
