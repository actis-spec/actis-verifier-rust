# ACTIS Intellectual Property Commitment (v1.0)

**Status:** Normative  
**Version:** 1.0  
**Scope:** Copyright, patent non-assert, contribution license, and termination terms for the ACTIS specification and reference implementation.  
**Effective Date:** [DATE — to be set upon legal review]

> **⚠ IMPORTANT:** This document contains intellectual property commitment language. It has been drafted following Apache License 2.0 and OpenID Foundation IPR Policy precedent, but **MUST be reviewed by qualified legal counsel before publication** or reliance by any party.

---

## 1. Definitions

**"ACTIS Specification"** means the normative documents defining ACTIS v1.x, including: ACTIS_STANDARD_v1.md, ACTIS_SCOPE_v1.md, ACTIS_SEMANTIC_CONVENTIONS_v1.md, ACTIS_AUTHORIZATION_EVIDENCE.md, and the Test Vector Corpus.

**"Necessary Claims"** means claims of patents or patent applications, throughout the world, owned or controlled by a Contributor, that would be infringed by implementing the ACTIS Specification. "Necessary Claims" excludes claims that would be infringed only by an implementation's use of features not described in the ACTIS Specification (e.g., vendor-specific extensions, proprietary optimization techniques).

**"Contribution"** means any work of authorship submitted to the ACTIS Specification or its reference implementations, including modifications, additions, or supplements, whether submitted via pull request, patch, issue, or other communication channel.

**"Contributor"** means any individual or legal entity that submits a Contribution.

**"Compliant Implementation"** means a software implementation that conforms to the normative requirements of the ACTIS Specification for a specific version, as demonstrated by passing the ACTIS conformance test vectors for that version.

---

## 2. Specification License (Copyright)

### 2.1 License Grant

The ACTIS Specification text is made available under the **Creative Commons Attribution 4.0 International License** (CC BY 4.0).

You are free to:
- **Share** — copy and redistribute the specification in any medium or format.
- **Adapt** — remix, transform, and build upon the specification for any purpose, including commercial use.

Under the following terms:
- **Attribution** — You must give appropriate credit to the ACTIS project, provide a link to the license, and indicate if changes were made.

Full license text: https://creativecommons.org/licenses/by/4.0/legalcode

### 2.2 Specification Integrity

While the specification text may be freely reproduced, the designation "ACTIS" and version numbers (e.g., "ACTIS v1.0") MUST NOT be applied to modified specifications that do not conform to the original normative requirements. Modified specifications MUST be clearly identified as derivative works.

---

## 3. Patent Non-Assert

### 3.1 Non-Assert Commitment

Each Contributor, by submitting a Contribution that is accepted into the ACTIS Specification, irrevocably commits on behalf of itself and its successors-in-interest:

> I will not assert any Necessary Claims against any party for making, using, selling, offering for sale, importing, or distributing a **Compliant Implementation** of the ACTIS Specification, subject to the conditions in §3.2 and §3.3.

This commitment applies to the version of the ACTIS Specification in effect at the time the Contribution is accepted, and to all subsequent minor versions of the same major version (e.g., a Contribution to ACTIS v1.0 extends to v1.1, v1.2, ..., v1.x, but not to v2.0).

### 3.2 Scope of Non-Assert

The non-assert commitment covers only **Compliant Implementations**: implementations that conform to the normative requirements of the ACTIS Specification as determined by the conformance test vectors. Specifically:

- An implementation that passes all "ACTIS Core Conformant" test vectors (tv-001 through tv-004, tv-007, tv-008) is covered for ACTIS core verification.
- An implementation that passes all "ACTIS Fully Conformant" test vectors (all 8) is covered for ACTIS core + bundle verification.
- Vendor-specific extensions, profiles, or features beyond the ACTIS Specification are **not covered** by this commitment.

### 3.3 Defensive Termination

The non-assert commitment by a Contributor terminates with respect to any party that:

1. **Asserts patent claims** against the Contributor (or its affiliates) for implementing the ACTIS Specification, or
2. **Asserts patent claims** against any other party for making, using, or distributing a Compliant Implementation of the ACTIS Specification.

Termination is automatic and effective as of the date such assertion is made. This defensive termination applies only to the asserting party; the non-assert commitment remains in effect for all other parties.

---

## 4. Contribution License

### 4.1 License Grant

By submitting a Contribution to the ACTIS Specification or reference implementations:

1. **Copyright:** Contributor grants a perpetual, worldwide, non-exclusive, no-charge, royalty-free, irrevocable copyright license to reproduce, prepare derivative works of, publicly display, publicly perform, sublicense, and distribute the Contribution and derivative works thereof.

2. **Patent:** Contributor grants a perpetual, worldwide, non-exclusive, no-charge, royalty-free, irrevocable patent license to make, have made, use, offer to sell, sell, import, and otherwise transfer the Contribution, where such license applies only to those patent claims licensable by Contributor that are necessarily infringed by the Contribution alone or by combination of the Contribution with the work to which it was submitted.

### 4.2 Representation

Contributor represents that they are legally entitled to grant the above license. If Contributor's employer(s) has rights to intellectual property that Contributor creates, Contributor represents that they have received permission to make Contributions on behalf of that employer or that the employer has waived such rights.

### 4.3 No Obligation

Nothing in this section creates an obligation for any party to accept any Contribution.

---

## 5. Reference Implementation License

The ACTIS reference implementation (currently within the Pact verifier package at `packages/verifier/src/actis_report.ts` and related files) is licensed under the **Apache License, Version 2.0**.

This includes:
- The `buildActisReport` function
- The `hasForbiddenActisKeys` utility
- The `actis-verify` CLI tool
- The conformance test harness

Full license text: https://www.apache.org/licenses/LICENSE-2.0

---

## 6. Trademark

### 6.1 Current Status

"ACTIS" and "Audit-Compliant Transaction Integrity Standard" are not currently registered trademarks. The ACTIS project reserves the right to file trademark applications in the future to protect the standard's identity and prevent misleading use.

### 6.2 Fair Use

Any party MAY use the term "ACTIS" to factually describe their implementation's conformance to the ACTIS Specification (e.g., "ACTIS v1.0 compatible," "ACTIS-verified"). Such descriptive use does not require a license.

A party MUST NOT use "ACTIS" in a way that suggests endorsement, certification, or affiliation with the ACTIS project without written permission.

---

## 7. Governance

### 7.1 Current Governance

The ACTIS Specification is currently maintained by Pact Protocol. Change control follows the process described in the ACTIS Semantic Conventions and Scope documents. Contributions are accepted via the ACTIS repository.

### 7.2 Path to Independent Governance

The ACTIS project intends to transition to an independent governance model as adoption grows. The target model follows the OpenID Foundation structure:

- **Technical Committee:** Responsible for specification development, test vectors, and conformance criteria.
- **Steering Committee:** Responsible for strategic direction, profile approval, and trademark policy.
- **Membership:** Open to any organization that has produced or verified ACTIS-compliant implementations.

Independent adopters who demonstrate conformance (via the interoperability event or equivalent) gain the right to participate in governance.

### 7.3 Legal Entity

Formation of a separate legal entity (e.g., a 501(c)(6) trade association or equivalent) is planned when:
- ≥ 3 independent organizations have demonstrated ACTIS conformance, or
- Trademark registration or liability insulation is required.

---

## 8. Summary Table

| Aspect | License / Commitment |
|---|---|
| Specification text | CC BY 4.0 |
| Patent claims (Compliant Implementations) | Non-assert with defensive termination |
| Contributions (copyright) | Perpetual royalty-free license |
| Contributions (patent) | Perpetual royalty-free license |
| Reference implementation | Apache License 2.0 |
| Trademark | Not yet registered; fair descriptive use permitted |

---

*This document will be effective upon legal review and formal adoption of the effective date in §0. Contributors who submit Contributions before the effective date will be asked to confirm acceptance of these terms retroactively.*
