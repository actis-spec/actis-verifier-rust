# OCC Model Risk Management Mapping — Pact One

**Purpose:** This document explains how Pact One artifacts map to OCC Bulletin 2011-12A (Sound Practices for Model Risk Management) supervisory expectations. It supports compliance processes by identifying corresponding evidence and verification mechanisms; it does not constitute legal or regulatory advice.

**Audience:** Examiners, compliance officers, General Counsel, risk officers.

---

## Pact One Surfaces and Identifiers

| Surface | Identifier | Notes |
|---------|------------|-------|
| Transcript schema | `pact-transcript/4.0` | Hash-linked, signed rounds; deterministic replay. |
| DBL judgment | `dbl/2.0` | Responsibility attribution; no semantic changes within v2.x. |
| Prophet snapshot | `prophet_snapshot_v1` + `prophet_spec_version` | Risk/outcome layer; new behavior = new schema version. |
| Constitution | `constitution/1.0` + accepted hash list | Verifier enforces accepted constitution hashes. |
| Evidence artifacts | Auditor packs + offline verifier + Evidence Viewer exports | ZIP bundles with transcript, GC view, judgment, Prophet snapshot, insurer summary. |

**model_context (optional):** Transcripts may include optional `model_context` metadata for MRM traceability (e.g. `model_id`, `deployment_hash`, `runtime`). This supports bank-style model attribution without affecting verification. `model_context` is excluded from all hash computations and does not influence integrity checks or DBL judgment.

---

## OCC MRM Concept → Pact Mechanism Mapping

| OCC MRM Concept | Pact One Mechanism |
|-----------------|--------------------|
| **Governance** | Constitution hash + policy snapshot + anchors + explicit version identifiers. Rules of evidence and responsibility are immutable; verifier enforces accepted constitution hashes. |
| **Validation** | Deterministic replay + signed rounds + verifier outputs (`gc_view.json`, integrity fields) + DBL judgment (`dbl/2.0`). Offline verification with no network dependency. |
| **Monitoring** | Auditor packs + Prophet snapshot + passport snapshots + insurer/GC exports. Evidence Viewer and CLI support inspection and PDF export for ongoing review. |
| **Change management** | Explicit version identifiers (`pact-transcript/4.0`, `dbl/2.0`, `prophet_snapshot_v1`, `constitution/1.0`) + constitution hash allowlist + stability commitment (no silent mutation; new behavior = new version). |

---

## What Pact Does NOT Claim

- **No OCC approval or endorsement.** Pact is not certified, approved, or endorsed by the OCC or any regulator.
- **Not a bank; not a payment rail.** Pact is a trust-layer protocol that produces evidence artifacts. It is not a financial institution, payment system, or settlement rail.
- **Evidence supports compliance.** Pact provides artifacts (transcript, verification report, DBL judgment, Prophet snapshot, insurer summary) that *support* an institution’s compliance and MRM processes. The institution remains responsible for its own model risk management and regulatory obligations.

---

## How an Examiner Would Use This

### Commands

From a clean clone, from the repository root:

```bash
pnpm install
bash design_partner_bundle/verify_all.sh
```

### What the Examiner Gets

- **Transcript** — `source/transcript.json` (within auditor pack or unpacked)
- **Verification report** — `derived/gc_view.json` (integrity, constitution, executive summary)
- **DBL judgment** — `derived/judgment.json` (fault domain, required actor, required action)
- **Prophet snapshot** — `derived/prophet_snapshot_v1.json` (when pack includes Prophet)
- **Insurer summary** — `derived/insurer_summary.json` (risk/coverage view)

For individual packs, the verifier CLI can be run directly (e.g., `pact-verifier auditor-pack-verify --zip <path>`). The Evidence Viewer supports loading packs, exploring artifacts, and exporting GC View and Insurer Summary PDFs.

---

## References

- [PUBLISHING_PACT_ONE.md](PUBLISHING_PACT_ONE.md) — Release proof and frozen surfaces
- [design_partner_bundle/verify_all.sh](../design_partner_bundle/verify_all.sh) — Full verification gate
- [STABILITY_COMMITMENT.md](STABILITY_COMMITMENT.md) — Governance and versioning commitment
- [PACT_COMPLIANCE_CHECKLIST.md](../design_partner_bundle/PACT_COMPLIANCE_CHECKLIST.md) — Institutional compliance checklist
