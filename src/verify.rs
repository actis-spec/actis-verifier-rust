//! Single-bundle verification: run full pipeline and return report (for --zip and corpus runner).

use crate::bundle::read_bundle;
use crate::checksums::verify_checksums;
use crate::errors::VerifierError;
use crate::hashchain::verify_hash_chain;
use crate::report::{build_report, VerificationReport};
use crate::schema::validate_transcript;
use crate::signatures::verify_signatures;
use crate::status::{derive_status, ActisStatus, IntegrityStatus, StatusInput};
use anyhow::Context;
use std::path::Path;

/// Run the full verification pipeline on a bundle ZIP and return the report.
pub fn verify_bundle(zip_path: &Path) -> anyhow::Result<VerificationReport> {
    let contents = match read_bundle(zip_path) {
        Ok(c) => c,
        Err(VerifierError::BundleSecurity(_)) => {
            return Ok(build_report(
                ActisStatus::ActisNoncompliant,
                IntegrityStatus::Tampered,
                false,
                false,
                false,
                false,
                false,
                vec![],
            ));
        }
        Err(e) => return Err(e.into()),
    };

    let transcript: serde_json::Value =
        serde_json::from_str(&contents.transcript_json).context("Parsing transcript JSON")?;

    let schema_result = validate_transcript(&contents.transcript_json).context("Schema validation")?;

    let hash_result = verify_hash_chain(&transcript).context("Hash chain verification")?;

    let sig_result = verify_signatures(&transcript);

    let checksums_result = verify_checksums(&contents);

    let mut warnings = Vec::new();
    warnings.extend(schema_result.warnings);
    if !schema_result.errors.is_empty() {
        warnings.extend(schema_result.errors.iter().cloned());
    }
    warnings.extend(hash_result.errors.iter().cloned());
    warnings.extend(sig_result.errors.iter().cloned());
    warnings.extend(checksums_result.errors.iter().cloned());

    let (actis_status, integrity_status) = derive_status(StatusInput {
        schema_ok: schema_result.schema_ok,
        hash_chain_ok: hash_result.hash_chain_ok,
        checksums_ok: checksums_result.checksums_ok,
        signatures_ok: sig_result.signatures_ok,
    });

    Ok(build_report(
        actis_status,
        integrity_status,
        schema_result.schema_ok,
        hash_result.hash_chain_ok,
        sig_result.signatures_ok,
        hash_result.replay_ok,
        checksums_result.checksums_ok,
        warnings,
    ))
}
