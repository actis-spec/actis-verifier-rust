# ACTIS (Audit-Compliant Transaction Integrity Standard)

**Normative entrypoint:** [ACTIS_STANDARD_v1.md](./ACTIS_STANDARD_v1.md)

ACTIS is a standalone standard for **transcript and evidence-bundle integrity verification** and **deterministic replay**. It does not define blame, reputation, risk scoring, or settlement.

- **Purpose:** Integrity verification + replay (see [ACTIS_STANDARD_v1.md §1–2](./ACTIS_STANDARD_v1.md#1-purpose)).
- **Formats:** Transcript, manifest, bundle (see [ACTIS_STANDARD_v1.md §3](./ACTIS_STANDARD_v1.md#3-formats)).
- **Verification report:** Canonical JSON schema (see [ACTIS_STANDARD_v1.md §5](./ACTIS_STANDARD_v1.md#5-verification-report-schema)).

**Related docs:**

- [versions/v4/ACTIS_AUDITOR_PACK.md](./versions/v4/ACTIS_AUDITOR_PACK.md) — Core vs optional attachments in auditor packs (manifest `standard`, `core_files`, `optional_files`).
