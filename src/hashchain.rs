//! Hash chain verification: round 0 genesis, previous_round_hash chain, round_hash, final_hash.

use crate::canonicalize::{canonicalize, omit_keys};
use crate::errors::VerifierError;
use serde_json::Value;
use sha2::{Digest, Sha256};

/// Genesis hash for round 0: SHA-256(intent_id:created_at_ms) as UTF-8.
/// Matches reference test vector corpus.
fn genesis_hash(intent_id: &str, created_at_ms: u64) -> String {
    let s = format!("{}:{}", intent_id, created_at_ms);
    let mut hasher = Sha256::new();
    hasher.update(s.as_bytes());
    hex::encode(hasher.finalize())
}

fn sha256_hex(input: &str) -> String {
    let mut hasher = Sha256::new();
    hasher.update(input.as_bytes());
    hex::encode(hasher.finalize())
}

/// Result of hash chain verification.
#[derive(Debug, Default)]
pub struct HashChainResult {
    pub hash_chain_ok: bool,
    pub replay_ok: bool,
    pub errors: Vec<String>,
}

/// Verify hash chain and set replay_ok = hash_chain_ok (v1.0).
pub fn verify_hash_chain(transcript: &Value) -> Result<HashChainResult, VerifierError> {
    let mut result = HashChainResult::default();

    let rounds = transcript
        .get("rounds")
        .and_then(Value::as_array)
        .ok_or_else(|| VerifierError::Bundle("missing or invalid rounds".to_string()))?;

    let intent_id = transcript
        .get("intent_id")
        .and_then(Value::as_str)
        .ok_or_else(|| VerifierError::Bundle("missing intent_id".to_string()))?;
    let created_at_ms = transcript
        .get("created_at_ms")
        .and_then(Value::as_u64)
        .ok_or_else(|| VerifierError::Bundle("missing created_at_ms".to_string()))?;

    let mut previous_hash: Option<String> = None;

    for (i, round) in rounds.iter().enumerate() {
        let expected_previous = if i == 0 {
            genesis_hash(intent_id, created_at_ms)
        } else {
            previous_hash.clone().expect("previous_hash set after round 0")
        };

        let claimed_previous = round
            .get("previous_round_hash")
            .and_then(Value::as_str)
            .ok_or_else(|| VerifierError::Bundle(format!("round {} missing previous_round_hash", i)))?;

        if claimed_previous != expected_previous {
            result.errors.push(format!(
                "Hash chain broken at round {}: expected previous_round_hash {}, got {}",
                i, expected_previous, claimed_previous
            ));
            result.hash_chain_ok = false;
            result.replay_ok = false;
            return Ok(result);
        }

        let round_without_hash = omit_keys(round, &["round_hash"]);
        let computed_round_hash = sha256_hex(&canonicalize(&round_without_hash));

        if let Some(claimed_round_hash) = round.get("round_hash").and_then(Value::as_str) {
            if claimed_round_hash != computed_round_hash {
                result.errors.push(format!(
                    "Round hash mismatch at round {}: expected {}, got {}",
                    i, computed_round_hash, claimed_round_hash
                ));
                result.hash_chain_ok = false;
                result.replay_ok = false;
                return Ok(result);
            }
        }

        previous_hash = Some(
            round.get("round_hash")
                .and_then(Value::as_str)
                .map(String::from)
                .unwrap_or(computed_round_hash),
        );
    }

    if let Some(claimed_final) = transcript.get("final_hash").and_then(Value::as_str) {
        if !claimed_final.is_empty() {
            let transcript_without_final = omit_keys(transcript, &["final_hash", "model_context"]);
            let computed_final = sha256_hex(&canonicalize(&transcript_without_final));
            if claimed_final != computed_final {
                result.errors.push(format!(
                    "Final hash mismatch: expected {}, got {}",
                    computed_final, claimed_final
                ));
                result.hash_chain_ok = false;
                result.replay_ok = false;
                return Ok(result);
            }
        }
    }

    result.hash_chain_ok = true;
    result.replay_ok = result.hash_chain_ok;
    Ok(result)
}
