//! Assemble final ACTIS verification report JSON.

use crate::status::{ActisStatus, IntegrityStatus};
use serde::Serialize;

#[derive(Debug, Serialize)]
#[serde(rename_all = "snake_case")]
pub struct VerificationReport {
    pub actis_version: String,
    pub actis_status: String,
    pub integrity_status: String,
    pub schema_ok: bool,
    pub hash_chain_ok: bool,
    pub signatures_ok: bool,
    pub replay_ok: bool,
    pub checksums_ok: bool,
    pub warnings: Vec<String>,
}

pub fn build_report(
    actis_status: ActisStatus,
    integrity_status: IntegrityStatus,
    schema_ok: bool,
    hash_chain_ok: bool,
    signatures_ok: bool,
    replay_ok: bool,
    checksums_ok: bool,
    warnings: Vec<String>,
) -> VerificationReport {
    VerificationReport {
        actis_version: "1.0".to_string(),
        actis_status: actis_status.to_string(),
        integrity_status: integrity_status.to_string(),
        schema_ok,
        hash_chain_ok,
        signatures_ok,
        replay_ok,
        checksums_ok,
        warnings,
    }
}
