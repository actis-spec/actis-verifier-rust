//! Run the official ACTIS v1.0 test vector corpus from a local actis repo.
//! Reads test-vectors/expected_results.json and verifies each bundle.

use crate::verify::verify_bundle;
use anyhow::{Context, Result};
use serde::Deserialize;
use std::path::Path;

#[derive(Debug, Deserialize)]
struct ExpectedResults {
    vectors: Vec<VectorEntry>,
}

#[derive(Debug, Deserialize)]
struct VectorEntry {
    id: String,
    zip: String,
    expected: ExpectedOutcome,
}

#[derive(Debug, Deserialize)]
struct ExpectedOutcome {
    actis_status: String,
}

/// Run the corpus at the given actis repo path.
/// Path should be the root of the actis repo (containing test-vectors/).
/// Returns (passed_count, total_count).
pub fn run_corpus(actis_repo_path: &Path) -> Result<(usize, usize)> {
    let test_vectors_dir = actis_repo_path.join("test-vectors");
    let expected_path = test_vectors_dir.join("expected_results.json");

    let expected_json =
        std::fs::read_to_string(&expected_path).with_context(|| format!("Reading {}", expected_path.display()))?;
    let expected: ExpectedResults =
        serde_json::from_str(&expected_json).with_context(|| format!("Parsing {}", expected_path.display()))?;

    println!("Running ACTIS v1.0 corpus");
    let mut passed = 0usize;
    let total = expected.vectors.len();

    for entry in &expected.vectors {
        let zip_path = test_vectors_dir.join(&entry.zip);
        if !zip_path.exists() {
            eprintln!("{}  SKIP (file not found: {})", entry.id, zip_path.display());
            continue;
        }

        let report = match verify_bundle(&zip_path) {
            Ok(r) => r,
            Err(e) => {
                eprintln!("{}  ERROR {}", entry.id, e);
                continue;
            }
        };

        let expected_status = entry.expected.actis_status.trim();
        let got_status = report.actis_status.trim();

        if got_status == expected_status {
            println!("{}  {}  PASS", entry.id, got_status);
            passed += 1;
        } else {
            println!(
                "{}  EXPECTED {}  GOT {}  FAIL",
                entry.id, expected_status, got_status
            );
        }
    }

    println!();
    println!("ACTIS corpus result: {}/{} PASS", passed, total);
    Ok((passed, total))
}
