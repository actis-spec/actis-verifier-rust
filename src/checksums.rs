//! Parse and verify checksums.sha256: strict format <64 hex><two spaces><path>.
//! checksums.sha256 must not list itself.

use crate::bundle::BundleContents;
use sha2::{Digest, Sha256};
use std::collections::HashMap;

const CHECKSUMS_FILE: &str = "checksums.sha256";

/// Result of checksum verification.
#[derive(Debug, Default)]
pub struct ChecksumsResult {
    pub checksums_ok: bool,
    pub errors: Vec<String>,
}

/// Parse a single line: 64 lowercase hex chars, two spaces, path.
fn parse_line(line: &str) -> Option<(&str, &str)> {
    let line = line.trim_end();
    if line.len() < 66 {
        return None;
    }
    let (hash, path) = line.split_at(64);
    if !path.starts_with("  ") {
        return None;
    }
    if hash.len() == 64 && hash.chars().all(|c| c.is_ascii_hexdigit()) {
        Some((hash, path.trim_start()))
    } else {
        None
    }
}

fn sha256_hex(bytes: &[u8]) -> String {
    let mut hasher = Sha256::new();
    hasher.update(bytes);
    let d = hasher.finalize();
    let mut s = String::with_capacity(64);
    for b in d {
        s.push_str(&format!("{:02x}", b));
    }
    s
}

/// Verify checksums. checksums.sha256 must not list itself. All listed files must match.
pub fn verify_checksums(contents: &BundleContents) -> ChecksumsResult {
    let mut result = ChecksumsResult::default();

    let mut expected: HashMap<String, String> = HashMap::new();
    for line in contents.checksums_txt.lines() {
        let line = line.trim();
        if line.is_empty() {
            continue;
        }
        match parse_line(line) {
            Some((hash, path)) => {
                if path == CHECKSUMS_FILE {
                    result.errors.push("checksums.sha256 must not list itself".to_string());
                    result.checksums_ok = false;
                    return result;
                }
                expected.insert(path.to_string(), hash.to_string());
            }
            None => {
                result.errors.push(format!("Invalid checksum line: {}", line));
                result.checksums_ok = false;
                return result;
            }
        }
    }

    for (path, expected_hash) in &expected {
        let normalized_path = path.replace('\\', "/");
        let file_bytes = contents
            .file_bytes
            .get(&normalized_path)
            .or_else(|| contents.file_bytes.get(path));

        let bytes = match file_bytes {
            Some(b) => b.as_slice(),
            None => {
                if normalized_path == "input/transcript.json" {
                    contents.transcript_json.as_bytes()
                } else if normalized_path == "manifest.json" {
                    contents.manifest_json.as_bytes()
                } else {
                    result.errors.push(format!("File not found in bundle: {}", path));
                    result.checksums_ok = false;
                    continue;
                }
            }
        };

        let computed = sha256_hex(bytes);
        if computed != *expected_hash {
            result.errors.push(format!(
                "Checksum mismatch for {}: expected {}, got {}",
                path, expected_hash, computed
            ));
            result.checksums_ok = false;
        }
    }

    if result.errors.is_empty() {
        result.checksums_ok = true;
    }
    result
}
