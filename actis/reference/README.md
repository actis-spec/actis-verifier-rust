# ACTIS Reference Implementations

This directory tracks known reference implementations of the ACTIS standard.

## Current Implementations

| Implementation | Language | Maintainer | Location |
|----------------|----------|------------|----------|
| Pact Verifier | TypeScript | Pact Project | [`/packages/verifier`](../../packages/verifier) |

## Building a New Implementation

Any system that produces hash-linked, signed transcripts can implement ACTIS. A conformant implementation must:

1. **Verify** transcripts and bundles per [ACTIS Standard v1 §4](../docs/ACTIS_STANDARD_v1.md#4-verification-semantics).
2. **Produce** verification reports per [ACTIS Standard v1 §5](../docs/ACTIS_STANDARD_v1.md#5-verification-report-schema).
3. **Not** include blame, reputation, risk scoring, or settlement in the ACTIS report.

## Conformance Testing

*(Coming soon — a conformance test suite that any implementation can run to validate ACTIS compliance.)*
