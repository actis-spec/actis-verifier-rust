# ACTIS Auditor Pack: Core vs Optional Attachments

**Status:** Normative  
**Scope:** Auditor pack (evidence bundle) manifest schema and verification for ACTIS-aligned packs.  
**Entrypoint:** [ACTIS_STANDARD_v1.md](../../ACTIS_STANDARD_v1.md).

## 1. Overview

Auditor packs can be structured as **ACTIS** ([Audit-Compliant Transaction Integrity Standard](../../ACTIS_STANDARD_v1.md)) packs. ACTIS verification requires only a minimal **core** set of files; Pact-specific artifacts (DBL judgment, Prophet snapshot, Passport snapshot, constitution, derived views) are **optional** and live under a dedicated path so they are clearly non-standard for ACTIS.

## 2. Manifest Schema

The pack `manifest.json` MAY include:

| Field | Type | Description |
|-------|------|-------------|
| `standard` | `{ name: "ACTIS", version: "1.0" }` | When present, pack is ACTIS; verification uses core-only rules. |
| `core_files` | `string[]` | Paths required for ACTIS verification. Default: `["checksums.sha256", "manifest.json", "input/transcript.json"]`. |
| `optional_files` | `string[]` | Paths that are **not** required for ACTIS validity. E.g. `["optional/pact/derived/gc_view.json", ...]`. |

Legacy packs (no `standard` field) are verified using the full required set (e.g. constitution, derived artifacts).

## 3. Core Files (ACTIS)

For ACTIS verification the following are **required**:

- `checksums.sha256`
- `manifest.json`
- `input/transcript.json`

All other files are **optional** for ACTIS validity. Checksums MUST validate for at least the core files.

## 4. Optional Pact Attachments

Pact-specific artifacts (DBL judgment, Prophet snapshot, Passport snapshot, insurer summary, claim pack, constitution, etc.) MUST be placed under:

```
optional/pact/
  constitution/
    CONSTITUTION_v1.md
  derived/
    gc_view.json
    judgment.json
    insurer_summary.json
    prophet_snapshot_v1.json
    prophet_readme.txt
    passport_snapshot.json
    outcome_events.json
    ...
```

- Verifiers MUST resolve these paths by checking `optional/pact/<legacy-path>` first, then legacy top-level paths (e.g. `derived/`, `constitution/`) for backward compatibility.
- ACTIS verification MUST NOT require any file under `optional/pact/` to pass.
- When optional Pact attachments are present, verifiers MAY report a neutral notice, e.g. `optional_attachments_present: ["pact/*"]`.

## 5. Bundler Behavior

- **Default (full pack):** Emit ACTIS manifest (`standard`, `core_files`, `optional_files`) and place Pact artifacts under `optional/pact/`.
- **`--actis-only`:** Emit only core files and manifest with `optional_files: []`; no Pact artifacts in the zip. ACTIS verification passes without any optional attachments.

## 6. Evidence Viewer

- **ACTIS Verified:** Shown when core verification passes (checksums, manifest, transcript integrity). Not contingent on optional Pact content.
- **Pact panels (Judgment, Prophet, Passport):** Labeled as **Optional: Pact Extensions** and never required for ACTIS.

---

**See also:** [ACTIS_STANDARD_v1.md](../../ACTIS_STANDARD_v1.md) (normative entrypoint). Auditor pack manifest types and verifier logic are implemented in the reference implementation.
