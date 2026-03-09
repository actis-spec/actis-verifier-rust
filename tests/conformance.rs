//! Conformance tests: run actis-verify on each ACTIS test vector and assert expected actis_status.
//! Expects vector corpus at ../actis/test-vectors/generated/ (relative to workspace) or ACTIS_VECTORS env.

use std::process::Command;
use std::path::PathBuf;

const EXPECTED: &[( &str, &str, bool, bool, bool, bool, bool)] = &[
    ("tv-001-compatible-minimal", "ACTIS_COMPATIBLE", true, true, true, true, true),
    ("tv-002-partial-invalid-signature", "ACTIS_NONCOMPLIANT", true, false, false, false, true),
    ("tv-003-noncompliant-schema-fail", "ACTIS_NONCOMPLIANT", false, false, true, false, true),
    ("tv-004-noncompliant-hash-chain-break", "ACTIS_NONCOMPLIANT", true, false, true, false, true),
    ("tv-005-noncompliant-checksum-tamper", "ACTIS_NONCOMPLIANT", true, true, true, true, false),
    ("tv-006-noncompliant-missing-manifest", "ACTIS_NONCOMPLIANT", true, true, true, true, false),
    ("tv-007-compatible-with-failure-event", "ACTIS_COMPATIBLE", true, true, true, true, true),
    ("tv-008-partial-zero-signatures", "ACTIS_NONCOMPLIANT", true, false, false, false, true),
];

fn vectors_dir() -> Option<PathBuf> {
    if let Ok(d) = std::env::var("ACTIS_VECTORS") {
        let p = PathBuf::from(d);
        if p.is_dir() {
            return Some(p);
        }
    }
    let manifest_dir = std::env::var("CARGO_MANIFEST_DIR").ok()?;
    let root = PathBuf::from(manifest_dir);
    let candidates = [
        root.join("../actis/test-vectors/generated"),
        root.join("../../actis/test-vectors/generated"),
    ];
    for p in &candidates {
        if p.is_dir() {
            return Some(p.canonicalize().ok()?);
        }
    }
    None
}

#[test]
fn conformance_runner() {
    let dir = match vectors_dir() {
        Some(d) => d,
        None => {
            eprintln!("ACTIS vector corpus not found. Set ACTIS_VECTORS or run from pact repo with actis/test-vectors.");
            return;
        }
    };

    let bin = std::env::var("CARGO_BIN_EXE_actis-verify").unwrap_or_else(|_| "target/debug/actis-verify".to_string());

    for (zip_stem, exp_status, exp_schema_ok, exp_hash_chain_ok, exp_signatures_ok, exp_replay_ok, exp_checksums_ok) in EXPECTED {
        let zip_path = dir.join(format!("{}.zip", zip_stem));
        if !zip_path.exists() {
            eprintln!("Skip {} (file not found)", zip_stem);
            continue;
        }

        let out = Command::new(&bin)
            .arg("--zip")
            .arg(&zip_path)
            .output()
            .expect("run actis-verify");

        let stdout = String::from_utf8_lossy(&out.stdout);
        let report: serde_json::Value = serde_json::from_str(stdout.trim()).unwrap_or_else(|e| {
            panic!("{}: invalid JSON: {} stderr: {}", zip_stem, e, String::from_utf8_lossy(&out.stderr));
        });

        assert_eq!(report["actis_status"].as_str().unwrap(), *exp_status, "{} actis_status", zip_stem);
        assert_eq!(report["schema_ok"].as_bool().unwrap(), *exp_schema_ok, "{} schema_ok", zip_stem);
        assert_eq!(report["hash_chain_ok"].as_bool().unwrap(), *exp_hash_chain_ok, "{} hash_chain_ok", zip_stem);
        assert_eq!(report["signatures_ok"].as_bool().unwrap(), *exp_signatures_ok, "{} signatures_ok", zip_stem);
        assert_eq!(report["replay_ok"].as_bool().unwrap(), *exp_replay_ok, "{} replay_ok", zip_stem);
        assert_eq!(report["checksums_ok"].as_bool().unwrap(), *exp_checksums_ok, "{} checksums_ok", zip_stem);
    }
}
