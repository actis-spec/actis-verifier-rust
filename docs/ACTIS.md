# ACTIS (Autonomous Coordination & Transaction Integrity Standard)

ACTIS is the neutral standard for bundle layout, checksums, schema, and integrity verification used by Pact tooling. It was formerly known as PAS (Pact Adjudication Standard); the name was changed to remove Pact branding from the standard.

**Full name:** Autonomous Coordination & Transaction Integrity Standard

**Conformance status values:** `ACTIS_COMPATIBLE`, `ACTIS_PARTIAL`, `ACTIS_NONCOMPLIANT`

**Version field:** Reports and verify payloads use `actis_version` (e.g. `actis/1.0`). The previous field name `pas_version` is deprecated and may be removed in a future release.

**Backwards compatibility:** Consumers that read verify or report JSON may accept both `actis_status`/`actis_version` and legacy `pas_status`/`pas_version` during a transition period. New implementations should emit and prefer `actis_*` only.
