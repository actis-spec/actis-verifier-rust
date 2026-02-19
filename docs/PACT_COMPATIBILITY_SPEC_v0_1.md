# Pact Compatibility Spec v0.1

**Version:** v0.1  
**Status:** Normative (minimal, testable)  
**Audience:** External protocols (e.g. ACP, UCP) and implementations claiming Pact compatibility.

This spec defines what **“Pact-Compatible”** means for external protocols and implementations. Full normative detail remains in [architecture/PACT_COMPATIBILITY.md](architecture/PACT_COMPATIBILITY.md); transcript schema and failure taxonomy are authoritative. This document is the minimal, testable checklist.

---

## 1. Definition

A system is **Pact-Compatible** if it satisfies the requirements below and its artifacts pass the verification commands in §4.

---

## 2. Requirements (minimal checklist)

### 2.1 Deterministic transcript export

- **Export:** The system MUST be able to export (or produce) a **Proof of Negotiation (PoN) transcript** that conforms to `pact-transcript/4.0` (schema: `schemas/pact_transcript_v4.json`).
- **Determinism:** Same negotiation + policy + identity inputs MUST yield the same transcript (hash chain, round hashes, final_hash). No `Date.now()`, randomness, or non-deterministic ordering in exported transcript content.
- **Hash chain:** Each round MUST include `previous_round_hash` and `round_hash`; `final_hash` MUST match the last round’s chain.

### 2.2 Signed identity requirements

- **Signatures:** Every round in the transcript MUST include a **signature** (e.g. `signature_b58`, `signer_public_key_b58`, `scheme`) over the round’s canonical envelope.
- **Identity in transcript:** Identity snapshots (if used) MUST be hashed and embedded in the transcript (e.g. `identity_snapshot_hash`). Identity verification failures MUST use canonical failure codes (PACT-2xx).

### 2.3 Settlement hook requirements

- **Settlement as transcript event:** Settlement attempts and outcomes MUST be reflected in the transcript (e.g. rounds, content_summary, or failure_event at settlement stage).
- **Settlement failures:** MUST use canonical failure codes (e.g. PACT-4xx for settlement/rail failures). See [versions/v4/FAILURE_TAXONOMY.md](versions/v4/FAILURE_TAXONOMY.md).
- **Rail-agnostic:** No specific settlement rail is required; any rail is an integration. Memo / hash commitment MAY be included where the rail supports it.

### 2.4 Policy callback requirements

- **Policy hash:** The transcript MUST include a deterministic **policy_hash** of the policy that governed the transaction.
- **Policy evaluation:** Policy evaluation MUST be deterministic (same policy + context → same result). Policy violations MUST use canonical failure codes (PACT-1xx) and MAY include `evidence_refs`.

### 2.5 Replay / verification requirements

- **Replay:** The exported transcript MUST pass **deterministic replay** (e.g. `pnpm replay:v4 <transcript_path>`) with result **INTEGRITY: VALID**.
- **Offline verification:** A Pact verifier MUST be able to verify the transcript and any derived evidence bundle **without network access** (offline-first).

---

## 3. Explicit non-requirements

- Use of Pact SDK or any specific implementation language is NOT required.
- A specific settlement rail (Stripe, Noble, etc.) is NOT required.
- A specific identity provider or KYA is NOT required.
- Deployment model is NOT specified.

---

## 4. Verification commands (testable)

| Check | Command (from repo root) |
|-------|---------------------------|
| Transcript replay | `pnpm replay:v4 <transcript_path>` → expect `INTEGRITY: VALID` |
| Auditor pack verify | `node packages/verifier/dist/bin/pact-verifier.js auditor-pack-verify --zip <pack.zip>` → expect `ok: true` |

Constitution and schema authority: [architecture/PACT_COMPATIBILITY.md](architecture/PACT_COMPATIBILITY.md) §8.

---

## 5. Versioning

- This spec is **v0.1**. Compatibility claims MUST reference this spec version and the transcript schema version (e.g. `pact-transcript/4.0`).
- Versioning of the Pact Seal and badge usage is defined in [PACT_SEAL_STANDARD_v0_1.md](PACT_SEAL_STANDARD_v0_1.md).
