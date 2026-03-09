//! Parse transcript JSON and validate against ACTIS transcript schema (minimal structural validation).
//! Full JSON Schema validation can be added via the actis_transcript_v1.json schema if desired.

use crate::errors::VerifierError;
use serde_json::Value;

const ACCEPTED_VERSION: &str = "actis-transcript/1.0";

/// Result of schema validation.
#[derive(Debug, Default)]
pub struct SchemaResult {
    pub schema_ok: bool,
    pub errors: Vec<String>,
    pub warnings: Vec<String>,
}

/// Validate transcript JSON: version, required fields, rounds structure.
pub fn validate_transcript(transcript_json: &str) -> Result<SchemaResult, VerifierError> {
    let transcript: Value = serde_json::from_str(transcript_json).map_err(VerifierError::Json)?;
    let mut result = SchemaResult::default();

    let obj = transcript.as_object().ok_or_else(|| {
        VerifierError::Schema("Transcript root must be an object".to_string())
    })?;

    let version = obj
        .get("transcript_version")
        .and_then(Value::as_str)
        .unwrap_or("");
    if version != ACCEPTED_VERSION {
        result.schema_ok = false;
        result.errors.push(format!(
            "Invalid transcript_version: '{}'. Must be '{}'",
            version, ACCEPTED_VERSION
        ));
        return Ok(result);
    }

    for required in &[
        "transcript_id",
        "intent_id",
        "intent_type",
        "created_at_ms",
        "policy_hash",
        "strategy_hash",
        "identity_snapshot_hash",
        "rounds",
    ] {
        if !obj.contains_key(*required) {
            result.schema_ok = false;
            result.errors.push(format!("Missing required field: {}", required));
        }
    }

    let rounds = obj.get("rounds").and_then(Value::as_array);
    let rounds = match rounds {
        Some(r) if !r.is_empty() => r,
        _ => {
            result.schema_ok = false;
            result.errors.push("rounds must be a non-empty array".to_string());
            return Ok(result);
        }
    };

    for (i, round) in rounds.iter().enumerate() {
        let ro = round.as_object().ok_or_else(|| {
            VerifierError::Schema(format!("Round {} is not an object", i))
        })?;
        for required in &[
            "round_number",
            "round_type",
            "message_hash",
            "envelope_hash",
            "signature",
            "timestamp_ms",
            "previous_round_hash",
        ] {
            if !ro.contains_key(*required) {
                result.schema_ok = false;
                result.errors.push(format!("Round {} missing required field: {}", i, required));
            }
        }
        let sig = ro.get("signature").and_then(Value::as_object);
        if let Some(sig) = sig {
            if !sig.contains_key("signer_public_key_b58") || !sig.contains_key("signature_b58") {
                result.schema_ok = false;
                result.errors.push(format!("Round {} signature missing signer_public_key_b58 or signature_b58", i));
            }
        }
    }

    if result.errors.is_empty() {
        result.schema_ok = true;
    }
    Ok(result)
}
