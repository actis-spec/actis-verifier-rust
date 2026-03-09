# ACTIS v1.0 Verifier (Rust)

A small, **offline**, **independently auditable** CLI that reads an ACTIS bundle ZIP, validates it according to the ACTIS v1.0 standard and compatibility rules, and emits the canonical ACTIS verification report JSON.

This is an **independent implementation** of ACTIS v1.0. It does not use or import any Pact code.

## What it does

- Opens an ACTIS bundle (ZIP) and checks for required files: `input/transcript.json`, `manifest.json` (optional), `checksums.sha256`
- Enforces bundle security: rejects duplicate entry paths, path traversal (`../`, absolute paths, drive prefixes), and symlink entries
- Validates the transcript against ACTIS structural requirements (version, required fields, rounds)
- Verifies the hash chain (genesis from `intent_id:created_at_ms`, round hashes, final hash)
- Verifies Ed25519 signatures over each round’s envelope hash (the 64-character hex string is decoded to 32 bytes; the signature is verified over those 32 bytes, per ACTIS_COMPATIBILITY §4)
- Verifies file checksums from `checksums.sha256` (strict format: 64 hex, two spaces, path)
- Derives `actis_status` (ACTIS_COMPATIBLE / ACTIS_PARTIAL / ACTIS_NONCOMPLIANT) and deprecated `integrity_status` (VALID / INDETERMINATE / TAMPERED)
- Prints a single JSON report to stdout

## Build

```bash
cargo build --release
```

Binary: `target/release/actis-verify`

## Run

**Single bundle** (emits report JSON to stdout):

```bash
cargo run -- --zip <bundle.zip>
```

Or with the release binary:

```bash
./target/release/actis-verify --zip path/to/bundle.zip
```

**Official conformance corpus** (see below):

```bash
cargo run -- --vectors <path-to-actis-repo>
```

Example: `actis-verify --vectors ../actis`

Example output:

```json
{
  "actis_version": "1.0",
  "actis_status": "ACTIS_COMPATIBLE",
  "integrity_status": "VALID",
  "schema_ok": true,
  "hash_chain_ok": true,
  "signatures_ok": true,
  "replay_ok": true,
  "checksums_ok": true,
  "warnings": []
}
```

## Status rules (ACTIS v1.0)

- **ACTIS_COMPATIBLE**: `schema_ok`, `hash_chain_ok`, `checksums_ok`, and `signatures_ok` are all true.
- **ACTIS_PARTIAL**: `schema_ok`, `hash_chain_ok`, and `checksums_ok` are true; `signatures_ok` is false.
- **ACTIS_NONCOMPLIANT**: otherwise.

`replay_ok` is set equal to `hash_chain_ok` for v1.0.

## Running the official ACTIS conformance corpus

You can run all official ACTIS v1.0 test vectors (tv-001 through tv-011) using a local clone of the ACTIS spec repository. The verifier discovers the corpus from `expected_results.json`; no manual path wiring is required.

**Requirements:** A local clone of the [actis-spec/actis](https://github.com/actis-spec/actis) repo (or equivalent layout):

- `<path>/test-vectors/expected_results.json`
- `<path>/test-vectors/generated/*.zip`

**Usage:**

```bash
actis-verify --vectors ../actis
```

Or with a full path:

```bash
actis-verify --vectors /path/to/actis
```

**Behavior:**

- Reads `<path>/test-vectors/expected_results.json` to get the list of vectors and expected `actis_status`.
- For each entry, runs the verifier on the corresponding ZIP under `<path>/test-vectors/` (e.g. `generated/tv-001-compatible-minimal.zip`).
- Compares the computed `actis_status` to the expected value and prints PASS or FAIL.
- Exit code **0** if all vectors pass, **1** if any fail or an error occurs.

**Example output:**

```
Running ACTIS v1.0 corpus
tv-001  ACTIS_COMPATIBLE  PASS
tv-002  ACTIS_NONCOMPLIANT  PASS
tv-003  ACTIS_NONCOMPLIANT  PASS
tv-004  ACTIS_NONCOMPLIANT  PASS
tv-005  ACTIS_NONCOMPLIANT  PASS
tv-006  ACTIS_NONCOMPLIANT  PASS
tv-007  ACTIS_COMPATIBLE  PASS
tv-008  ACTIS_NONCOMPLIANT  PASS
tv-009  ACTIS_NONCOMPLIANT  PASS
tv-010  ACTIS_NONCOMPLIANT  PASS
tv-011  ACTIS_NONCOMPLIANT  PASS

ACTIS corpus result: 11/11 PASS
```

The corpus runs entirely offline; no internet or Pact repositories are required.

## Tests

Unit tests:

```bash
cargo test
```

Conformance tests (require the ACTIS test vector corpus):

Place the vectors in `../actis/test-vectors/generated/` relative to this repo, or set `ACTIS_VECTORS` to that directory, then:

```bash
cargo test conformance_runner
```

Vectors: `tv-001-compatible-minimal.zip` through `tv-011-noncompliant-path-traversal.zip`.

## Project layout

- `src/main.rs` – entrypoint, dispatch to --zip or --vectors
- `src/cli.rs` – argument parsing (--zip | --vectors)
- `src/verify.rs` – single-bundle verification pipeline (shared by --zip and corpus)
- `src/conformance.rs` – corpus runner (--vectors): reads expected_results.json, runs each vector
- `src/bundle.rs` – open ZIP, read required files
- `src/schema.rs` – transcript structural validation
- `src/canonicalize.rs` – canonical JSON (sorted keys, no whitespace)
- `src/hashchain.rs` – genesis, previous_round_hash, round_hash, final_hash
- `src/signatures.rs` – Ed25519 verification (Base58 keys/signatures, message = 32-byte envelope hash)
- `src/checksums.rs` – parse and verify checksums.sha256
- `src/status.rs` – derive actis_status and integrity_status
- `src/report.rs` – build output JSON
- `src/errors.rs` – error types
- `schemas/actis_transcript_v1.json` – reference transcript schema (for documentation; validation is structural)

## License

Apache-2.0
