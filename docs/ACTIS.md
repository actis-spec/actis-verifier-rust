# ACTIS (Autonomous Coordination & Transaction Integrity Standard)

ACTIS is a **neutral standard** for transcript and evidence-bundle integrity verification. It defines only:

- Transcript integrity: signature validity, hash chain validity
- Schema validity (e.g. transcript version and structure)
- Replay validity (deterministic replay consistency)
- Evidence bundle / manifest integrity

ACTIS does **not** include Pact-specific protocols or outputs. The following are **not** part of the ACTIS standard and must not appear as normative requirements or as keys in the canonical ACTIS verification output:

- **DBL** (Default Blame Logic) / fault determination
- **Prophet** snapshots or prophet verification logic
- **Passport** / anchors / reputation / confidence scoring
- Insurer summary logic
- Claim eligibility or payout likelihood

Those features belong to the **Pact adjudication** layer. Implementations that produce or consume them should treat them as optional, non-ACTIS attachments (e.g. labeled “Pact adjudication” or “non-standard” in UIs).

---

## Canonical ACTIS verification output

The canonical ACTIS verification report is a single JSON object with **only** the following fields. No key in this object may be named or contain `dbl`, `prophet`, or `passport` (case-insensitive).

**Required:**

| Field | Type | Description |
|-------|------|-------------|
| `actis_version` | string | e.g. `"1.0"` |
| `integrity_status` | string | One of: `"VALID"`, `"TAMPERED"`, `"INDETERMINATE"` |
| `signatures_ok` | boolean | All required signatures verified |
| `hash_chain_ok` | boolean | Hash chain intact |
| `schema_ok` | boolean | Transcript schema valid |
| `replay_ok` | boolean | Deterministic replay succeeded |
| `warnings` | string[] | Neutral warnings (no blame) |

**Optional:**

| Field | Type | Description |
|-------|------|-------------|
| `evidence_refs_checked_count` | number | Number of evidence refs checked |
| `files_hashed_count` | number | Number of files hashed in replay |

**Example:**

```json
{
  "actis_version": "1.0",
  "integrity_status": "VALID",
  "signatures_ok": true,
  "hash_chain_ok": true,
  "schema_ok": true,
  "replay_ok": true,
  "warnings": []
}
```

To produce this output from a transcript file, use:

```bash
pact-verifier actis-verify --transcript <path> [--out <file>]
```

---

## Legacy / compatibility (non-ACTIS report formats)

Some Pact report formats (e.g. multi-section reports with `section_1_executive_summary`, `section_5_adjudication`, or GC View) may include:

- **ACTIS-related** content: integrity outcome, schema/replay/checksum conformance (e.g. `ACTIS_COMPATIBLE` / `ACTIS_PARTIAL` / `ACTIS_NONCOMPLIANT`).
- **Pact-specific** content: DBL judgment, Prophet snapshot, Passport, insurer summary, etc.

When such reports are used, the **ACTIS** part should be understood as the neutral integrity result; the rest are **Pact adjudication** or optional attachments and are not part of the ACTIS standard. Evidence Viewer and other UIs may show Pact-specific sections in a separate panel with clear labeling (e.g. “Pact adjudication”, “Non-ACTIS”).

**Backwards compatibility:** Consumers may accept both `actis_status`/`actis_version` and legacy `pas_status`/`pas_version` during a transition period. New implementations should emit and prefer the canonical ACTIS output and `actis_*` fields only.
