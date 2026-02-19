# Pact architecture: five layers

Pact is one system with five layers. This document maps repo packages and apps to those layers. No new trust is introduced; Intelligence is derived from the same evidence as Core and Evidence.

| Layer | Purpose | Packages / apps |
|-------|---------|------------------|
| **Pact Core** | PoN (hash-linked, signed rounds), deterministic replay, policy enforcement, failure taxonomy, DBL, Constitution | `@pact/verifier` |
| **Pact Identity** | Passport (reputation from transcripts), Anchors / attestations, revocation | `@pact/passport`, `@pact/registry`, `@pact/anchor-onboarding` |
| **Pact Evidence** | Auditor packs (ZIP), Verifier CLI, Evidence Viewer, GC/Insurer PDFs, claims | `@pact/verifier` (CLI), `@pact/evidence-viewer` |
| **Pact Settlement Integration** | Rail-agnostic hooks; settlement rails (e.g. Stripe, Noble) are integrations | `@pact/acp-adapter`, `@pact/ucp-adapter` (adapter stubs) |
| **Pact Intelligence** | Derived from same evidence: Boxer (passport snapshot / trust signals), Prophet (actuarial) | `@pact/boxer`, `@pact/prophet` |

Runtime (e.g. SDK, agent execution) creates evidence; Pact verifies and derives. See [README.md](../README.md) and [PACT_COMPATIBILITY_SPEC_v0_1.md](./PACT_COMPATIBILITY_SPEC_v0_1.md).
