# Pact Seal Standard v0.1

**Version:** v0.1  
**Status:** Normative  
**Purpose:** Define how a protocol or implementation may claim **“Pact-Compatible”** or **“Pact Seal”** and how to use the Seal (badge, wording, versioning).

---

## 1. Scope

- **Compliance checklist** for claiming Pact compatibility.
- **Verification commands** that must pass.
- **Allowed language and badge usage** for marketing and docs.
- **Versioning rules** tied to Constitution and transcript schema.

---

## 2. Compliance checklist

Before claiming Pact compatibility or using the Pact Seal, the following MUST be true:

- [ ] **Transcript export:** The system can export (or produce) a PoN transcript conforming to `pact-transcript/4.0` (see [PACT_COMPATIBILITY_SPEC_v0_1.md](PACT_COMPATIBILITY_SPEC_v0_1.md)).
- [ ] **Replay:** Exported transcript(s) pass `pnpm replay:v4 <transcript_path>` with result `INTEGRITY: VALID`.
- [ ] **Determinism:** No non-deterministic data (e.g. timestamps, random IDs) in transcript content that affects hashes or verification.
- [ ] **Constitution:** Verification uses the same Constitution version and hash as the transcript (or a documented compatible version).
- [ ] **Failure codes:** Any failure events use canonical PACT-xxx codes from [versions/v4/FAILURE_TAXONOMY.md](versions/v4/FAILURE_TAXONOMY.md).
- [ ] **Offline verification:** Evidence can be verified offline (no required network for verification).

Optional but recommended:

- [ ] **Auditor pack:** System can produce (or be used to produce) an auditor pack that passes `pact-verifier auditor-pack-verify --zip <pack.zip>`.

---

## 3. Verification commands

From the Pact repo root (or using an installed `pact-verifier`):

| Step | Command |
|------|--------|
| Replay transcript | `pnpm replay:v4 <path/to/transcript.json>` |
| Verify auditor pack | `node packages/verifier/dist/bin/pact-verifier.js auditor-pack-verify --zip <path/to/pack.zip>` |

Success: replay prints `INTEGRITY: VALID`; pack verify prints `ok: true` and checksums/recompute pass.

---

## 4. Allowed language and badge usage

- **Allowed:** “Pact-Compatible,” “Compatible with Pact,” “Supports Pact verification,” “Pact v4 transcript export.”
- **Seal / badge:** Use of a “Pact Seal” or “Pact-Compatible” badge is permitted only when the compliance checklist (§2) is satisfied and verification commands (§3) pass. Badge MUST reference spec version (e.g. “Pact-Compatible v0.1” or “Pact Seal v0.1”).
- **Not allowed:** Claiming compatibility without meeting the spec; using the Seal for a system that does not pass verification; implying endorsement by the Pact project beyond compatibility with the open spec.

---

## 5. Versioning rules

- **Spec version:** This document is **Pact Seal Standard v0.1**. Claims MUST reference this version (or a later compatible version) when using the Seal or “Pact-Compatible.”
- **Constitution:** Transcripts and packs MUST reference a Constitution version (e.g. `constitution/1.0`) and hash. Verification MUST use the same Constitution or a documented compatible one.
- **Transcript schema:** Transcript MUST conform to a published schema version (e.g. `pact-transcript/4.0`). Schema changes that break replay or verification imply a new compatibility/schema version.
- **Backward compatibility:** Implementations that are compatible with `pact-transcript/4.0` remain compatible with all v4.x releases unless the schema or Constitution is explicitly broken (not additive-only).

---

## 6. Authority

- **Compatibility requirements:** [PACT_COMPATIBILITY_SPEC_v0_1.md](PACT_COMPATIBILITY_SPEC_v0_1.md).
- **Full compatibility specification:** [architecture/PACT_COMPATIBILITY.md](architecture/PACT_COMPATIBILITY.md).
- **Constitution:** [architecture/PACT_CONSTITUTION_V1.md](architecture/PACT_CONSTITUTION_V1.md); Appendix P for Prophet (Intelligence layer) where applicable.
