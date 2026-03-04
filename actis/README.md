# ACTIS — Audit-Compliant Transaction Integrity Standard

> **ACTIS is a vendor-neutral, open standard for transcript and evidence-bundle integrity verification and deterministic replay.**

ACTIS does **not** define blame, reputation, risk scoring, or settlement. It answers one question:

> *"Is this evidence cryptographically intact and deterministically reproducible?"*

---

## Quick Links

| Document | Description |
|----------|-------------|
| [Standard v1](./docs/ACTIS_STANDARD_v1.md) | Normative specification (integrity, replay, report schema) |
| [Auditor Pack](./docs/ACTIS_AUDITOR_PACK.md) | Core vs optional attachments in evidence bundles |
| [Research](./research/) | Comparative analysis and industry landscape |

## Why a Separate Project?

ACTIS is designed to be **implementation-agnostic**. Any protocol, platform, or vendor can adopt ACTIS as their integrity layer without depending on Pact or any other specific system. This separation ensures:

- **Neutrality** — No single vendor controls the standard.
- **Interoperability** — Any system that produces hash-linked, signed transcripts can be ACTIS-verified.
- **Credibility** — Auditors, regulators, and integrators can evaluate ACTIS on its own merits.

## Core Concepts

1. **Transcript** — A hash-linked, signed JSON record of a session or transaction.
2. **Manifest** — A JSON document describing the contents of an evidence bundle.
3. **Bundle** — A container (e.g. ZIP) holding a manifest, transcript, and integrity data.
4. **Verification Report** — A canonical JSON object reporting integrity status (no blame, no risk scoring).

## Verification Report (§5 of the Standard)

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

## Project Structure

```
actis/
├── README.md                    ← You are here
├── docs/
│   ├── ACTIS_STANDARD_v1.md     ← Normative specification
│   └── ACTIS_AUDITOR_PACK.md    ← Bundle/manifest guidance
├── schemas/                     ← JSON Schemas for reports, manifests, transcripts
│   └── (coming soon)
├── research/                    ← Industry standards comparison & evolution planning
│   └── README.md
└── reference/                   ← Reference implementation notes
    └── README.md
```

## Relationship to Pact

Pact provides a **reference implementation** of ACTIS (verifier + bundle tooling), located in `/packages/verifier`. Pact-specific extensions (judgment, reputation, settlement) are clearly separated as optional, non-ACTIS attachments under `optional/pact/` in evidence bundles.

---

*ACTIS is an open standard. Contributions and implementations from any party are welcome.*
