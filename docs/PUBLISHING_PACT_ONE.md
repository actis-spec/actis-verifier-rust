# Publishing Pact One — Standard Release

**Purpose:** Release captain checklist and proof for the “publish the standard” release. No new features; verification gates and release docs only.

---

## One-sentence definition

**Pact is the constitutional trust layer for autonomous agent transactions: it generates cryptographic evidence, assigns responsibility, and produces insurer-grade risk signals — all offline-verifiable.**

---

## Five layers

- **Pact Core** — PoN (hash-linked, signed rounds), deterministic replay, policy enforcement, failure taxonomy, DBL, Constitution enforcement.
- **Pact Identity** — Passport, Anchors / attestations, revocation (offline-first).
- **Pact Evidence** — Evidence Bundles / Auditor Packs (ZIP), Verifier CLI (offline), Evidence Viewer, GC/Insurer PDF exports.
- **Pact Settlement Integration** — Rail-agnostic hooks; settlement rails are integrations (e.g. Noble, Stripe).
- **Pact Intelligence** — Boxer + Prophet; derived from same evidence; Prophet snapshot pack-integrated; verifier validates hashes and schema.

---

## Frozen surfaces and identifiers

| Surface | Identifier | Notes |
|--------|------------|--------|
| Transcript schema | `pact-transcript/4.0` | No breaking changes within v4.x. |
| DBL judgment | `dbl/2.0` | No semantic changes within v4.x. |
| Prophet snapshot | `prophet_snapshot_v1` + `prophet_spec_version` | No silent mutation; new behavior = new schema version. |
| Constitution | `constitution/1.0` + accepted hash list | Verifier enforces accepted constitution hashes. |

New versions only via new identifiers (e.g. v5, dbl/3.0, prophet_snapshot_v2).

---

## References

- [OCC_MODEL_RISK_MAPPING.md](OCC_MODEL_RISK_MAPPING.md) — Mapping of Pact One artifacts to OCC 2011-12A Model Risk Management expectations (governance, validation, monitoring, change control).
- [PACT_COMPATIBILITY_SPEC_v0_1.md](PACT_COMPATIBILITY_SPEC_v0_1.md) — What “Pact-Compatible” means (minimal, testable).
- [PACT_SEAL_STANDARD_v0_1.md](PACT_SEAL_STANDARD_v0_1.md) — Compliance checklist, Seal/badge, versioning.
- [STABILITY_COMMITMENT.md](STABILITY_COMMITMENT.md) — Governance: Transcript, DBL, Prophet Snapshot, Constitution (no silent mutation).
- [design_partner_bundle/verify_all.sh](../design_partner_bundle/verify_all.sh) — Full verification gate (run from repo root).

---

## Two-command proof

Requires **jq** installed.

- **macOS:** `brew install jq`
- **Linux:** `sudo apt-get install jq`

From a clean clone (after `pnpm install`), partners can verify the bundle with:

```bash
pnpm install
bash design_partner_bundle/verify_all.sh
```

Success: script auto-runs setup_demo.sh when `design_partner_bundle/packs/` is empty, generates and copies demo packs, verifies packs and demo packs, and exits 0.

---

## What “Pact-Compatible” means (4 lines)

1. The system can export (or produce) a PoN transcript conforming to `pact-transcript/4.0` that is deterministic, hash-linked, and signed per round.
2. Replay of that transcript yields `INTEGRITY: VALID`; a Pact verifier can verify it and any derived evidence bundle offline (no network required).
3. Settlement and policy outcomes are reflected in the transcript; failures use canonical PACT-xxx codes from the failure taxonomy.
4. No SDK, specific rail, or specific identity provider is required; compatibility is defined by artifact conformance and verification only.
