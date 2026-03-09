//! Ed25519 signature verification: Base58 decode keys/signatures, verify over envelope_hash.

use ed25519_dalek::{PublicKey, Signature, Verifier};
use serde_json::Value;

/// Result of signature verification.
#[derive(Debug, Default)]
pub struct SignaturesResult {
    pub signatures_ok: bool,
    pub errors: Vec<String>,
}

/// Decode hex string to 32 bytes (envelope_hash is 64 hex chars = 32 bytes).
fn hex_to_32_bytes(hex_str: &str) -> Option<[u8; 32]> {
    let s = hex_str.trim().to_lowercase();
    if s.len() != 64 || !s.chars().all(|c| c.is_ascii_hexdigit()) {
        return None;
    }
    let bytes = hex::decode(s.as_bytes()).ok()?;
    bytes.try_into().ok()
}

/// Verify all round signatures. At least one valid signature required for signatures_ok = true.
/// Signature is over the 32-byte decoded envelope_hash (standard: sign the hash value).
pub fn verify_signatures(transcript: &Value) -> SignaturesResult {
    let mut result = SignaturesResult::default();

    let rounds = match transcript.get("rounds").and_then(Value::as_array) {
        Some(r) if !r.is_empty() => r,
        _ => {
            result.errors.push("No rounds or empty rounds".to_string());
            return result;
        }
    };

    let mut valid_count = 0u32;
    for (i, round) in rounds.iter().enumerate() {
        let envelope_hash = match round.get("envelope_hash").and_then(Value::as_str) {
            Some(h) => h,
            None => {
                result.errors.push(format!("Round {} missing envelope_hash", i));
                continue;
            }
        };

        let msg = match hex_to_32_bytes(envelope_hash) {
            Some(m) => m,
            None => {
                result.errors.push(format!("Round {} invalid envelope_hash (not 64 hex chars)", i));
                continue;
            }
        };

        let sig = round.get("signature").and_then(Value::as_object).ok_or("");
        let sig_obj = match sig {
            Ok(o) => o,
            Err(_) => {
                result.errors.push(format!("Round {} missing signature object", i));
                continue;
            }
        };

        let pub_b58 = sig_obj
            .get("signer_public_key_b58")
            .or_else(|| round.get("public_key_b58"))
            .and_then(Value::as_str)
            .unwrap_or("");
        let sig_b58 = sig_obj.get("signature_b58").and_then(Value::as_str).unwrap_or("");

        if pub_b58.is_empty() || sig_b58.is_empty() {
            result.errors.push(format!("Round {} missing signer_public_key_b58 or signature_b58", i));
            continue;
        }

        let pub_bytes = match bs58::decode(pub_b58).into_vec() {
            Ok(v) => v,
            Err(_) => {
                result.errors.push(format!("Round {} invalid Base58 public key", i));
                continue;
            }
        };

        let sig_bytes = match bs58::decode(sig_b58).into_vec() {
            Ok(v) => v,
            Err(_) => {
                result.errors.push(format!("Round {} invalid Base58 signature", i));
                continue;
            }
        };

        if pub_bytes.len() != 32 {
            result.errors.push(format!("Round {} public key length != 32", i));
            continue;
        }
        if sig_bytes.len() != 64 {
            result.errors.push(format!("Round {} signature length != 64", i));
            continue;
        }

        let pub_arr: [u8; 32] = pub_bytes.try_into().unwrap();
        let public_key = match PublicKey::from_bytes(&pub_arr) {
            Ok(k) => k,
            Err(_) => {
                result.errors.push(format!("Round {} invalid Ed25519 public key", i));
                continue;
            }
        };

        let sig_arr: [u8; 64] = sig_bytes.try_into().unwrap();
        let signature = match Signature::from_bytes(&sig_arr) {
            Ok(s) => s,
            Err(_) => {
                result.errors.push(format!("Round {} invalid signature bytes", i));
                continue;
            }
        };

        if public_key.verify(&msg, &signature).is_ok() {
            valid_count += 1;
        } else {
            result.errors.push(format!("Round {} signature verification failed", i));
        }
    }

    result.signatures_ok = valid_count > 0 && valid_count == rounds.len() as u32;
    result
}
