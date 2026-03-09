//! RFC 8785-style canonical JSON: sorted keys, no whitespace.
//! Supports omitting specific top-level keys (e.g. round_hash, final_hash) for hash computation.

use serde_json::Value;
use std::collections::{BTreeMap, HashSet};

/// Serialize a JSON value to canonical form (sorted object keys, no whitespace).
pub fn canonicalize(value: &Value) -> String {
    canonicalize_impl(value)
}

fn canonicalize_impl(v: &Value) -> String {
    match v {
        Value::Null => "null".to_string(),
        Value::Bool(b) => b.to_string(),
        Value::Number(n) => n.to_string(),
        Value::String(s) => escape_string(s),
        Value::Array(arr) => {
            let parts: Vec<String> = arr.iter().map(canonicalize_impl).collect();
            format!("[{}]", parts.join(","))
        }
        Value::Object(obj) => {
            let mut sorted: BTreeMap<&str, &Value> = BTreeMap::new();
            for (k, val) in obj {
                sorted.insert(k.as_str(), val);
            }
            let parts: Vec<String> = sorted
                .iter()
                .map(|(k, val)| format!("{}:{}", escape_string(k), canonicalize_impl(val)))
                .collect();
            format!("{{{}}}", parts.join(","))
        }
    }
}

fn escape_string(s: &str) -> String {
    let mut out = String::with_capacity(s.len() + 2);
    out.push('"');
    for c in s.chars() {
        match c {
            '"' => out.push_str("\\\""),
            '\\' => out.push_str("\\\\"),
            '\u{0008}' => out.push_str("\\b"),
            '\u{000c}' => out.push_str("\\f"),
            '\n' => out.push_str("\\n"),
            '\r' => out.push_str("\\r"),
            '\t' => out.push_str("\\t"),
            c if c.is_control() => out.push_str(&format!("\\u{:04x}", c as u32)),
            c => out.push(c),
        }
    }
    out.push('"');
    out
}

/// Build a new object from `obj` with the given keys omitted (one level only).
pub fn omit_keys(value: &Value, keys_to_omit: &[&str]) -> Value {
    let set: HashSet<&str> = keys_to_omit.iter().copied().collect();
    omit_keys_impl(value, &set, true)
}

fn omit_keys_impl(value: &Value, keys_to_omit: &HashSet<&str>, top_level: bool) -> Value {
    match value {
        Value::Object(obj) => {
            let mut out = serde_json::Map::new();
            for (k, v) in obj {
                if top_level && keys_to_omit.contains(k.as_str()) {
                    continue;
                }
                out.insert(k.clone(), omit_keys_impl(v, keys_to_omit, false));
            }
            Value::Object(out)
        }
        Value::Array(arr) => {
            let out: Vec<Value> = arr
                .iter()
                .map(|v| omit_keys_impl(v, keys_to_omit, false))
                .collect();
            Value::Array(out)
        }
        other => other.clone(),
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    #[test]
    fn test_canonical_sorts_keys() {
        let j = json!({"b": 1, "a": 2});
        assert_eq!(canonicalize(&j), r#"{"a":2,"b":1}"#);
    }

    #[test]
    fn test_omit_round_hash() {
        let j = json!({"round_number": 0, "round_hash": "abc", "previous_round_hash": "def"});
        let out = omit_keys(&j, &["round_hash"]);
        assert!(out.get("round_hash").is_none());
        assert_eq!(out.get("previous_round_hash").and_then(|v| v.as_str()), Some("def"));
    }
}
