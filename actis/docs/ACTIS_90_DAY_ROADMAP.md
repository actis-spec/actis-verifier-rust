# ACTIS 90-Day Hardening Roadmap

**Status:** Informational  
**Version:** 1.0  
**Start Date:** [To be set]

---

## Overview

Three 30-day phases to take ACTIS from internal specification to externally credible, independently verified open standard.

```mermaid
gantt
    title ACTIS 90-Day Hardening Roadmap
    dateFormat YYYY-MM-DD
    section Phase 1: Foundation
    EU AI Act Appendix       :p1a, 2026-03-10, 10d
    IP Commitment (legal)    :p1b, 2026-03-10, 15d
    Partner Guide shipped    :p1c, 2026-03-15, 10d
    Test Vector Corpus final :p1d, 2026-03-20, 10d
    section Phase 2: Adoption
    Partner 1 emitting       :p2a, 2026-04-10, 15d
    Partner 2 emitting       :p2b, 2026-04-15, 15d
    CI Harness live          :p2c, 2026-04-10, 10d
    Semantic Conv published  :p2d, 2026-04-20, 10d
    section Phase 3: Credibility
    Interop Event            :p3a, 2026-05-10, 5d
    NIST Mapping published   :p3b, 2026-05-10, 10d
    Governance commitment    :p3c, 2026-05-15, 15d
```

---

## Phase 1: Foundation (Days 1–30)

**Goal:** Ship the documents and tools that partners need to start building.

| # | Deliverable | Owner | Success Criteria | Governance Signal |
|---|---|---|---|---|
| 1.1 | EU AI Act Alignment Appendix (D5) | Pact | Published under `actis/docs/`; reviewed by at least one EU-aware legal contact | "ACTIS has a regulatory alignment story" |
| 1.2 | IP Commitment (D7) | Pact + Legal | Legal review complete; effective date set; published under `actis/docs/` | "Contributors and implementers have IP safety" |
| 1.3 | Partner Bundle Integration Guide (D8) | Pact | Shipped to Noble.xyz, fin.com, natural.io, brickroadapp.com; at least one partner confirms receipt and begins implementation | "Partners have everything they need to emit bundles" |
| 1.4 | Test Vector Corpus (D4) | Pact | All 8 test vectors finalized; baseline valid bundle (`tv-001`) verified against reference verifier | "Conformance testing is possible" |
| 1.5 | Scope Boundary Statement (D1) | Pact | Published under `actis/docs/` | "ACTIS scope is formally defined" |

**Phase 1 Exit Criteria:**
- [ ] D1, D4, D5, D7, D8 published in `actis/` repository
- [ ] At least 1 partner has started implementation (confirmed by communication)
- [ ] Legal review of D7 complete

---

## Phase 2: Adoption (Days 31–60)

**Goal:** Two independent organizations producing valid ACTIS bundles + CI verification running.

| # | Deliverable | Owner | Success Criteria | Governance Signal |
|---|---|---|---|---|
| 2.1 | Partner 1 (Noble.xyz) emitting bundles | Noble + Pact support | Noble produces a bundle from their agent system that passes `tv-001` (ACTIS_COMPATIBLE) verified by Pact's reference verifier | "First independent implementation exists" |
| 2.2 | Partner 2 (fin.com or natural.io) emitting bundles | Partner + Pact support | Second partner produces a bundle that passes `tv-001` verified by Pact's reference verifier | "Two independent implementations exist" |
| 2.3 | CI Conformance Harness | Pact | Test harness runs all 8 vectors against reference verifier on every commit; results published in CI output | "Conformance is continuously verified" |
| 2.4 | Semantic Conventions published (D2) | Pact | Published under `actis/docs/`; field names and types verified against live schema | "Stable vocabulary established" |
| 2.5 | Authorization Evidence extension (D3) | Pact | Published under `actis/docs/`; at least one partner reviews and provides feedback | "Non-commerce use cases covered" |

**Phase 2 Exit Criteria:**
- [ ] 2 independent organizations have produced bundles verified as ACTIS_COMPATIBLE
- [ ] CI harness running and green
- [ ] D2, D3 published

---

## Phase 3: Credibility (Days 61–90)

**Goal:** Demonstrate interoperability, publish regulatory mappings, formalize governance commitment.

| # | Deliverable | Owner | Success Criteria | Governance Signal |
|---|---|---|---|---|
| 3.1 | Interoperability Event (D9) | Pact + all partners | Event completed per D9 spec; ≥ 2 independent producers, ≥ 1 independent verifier; aggregate results published | "IETF-style two-implementation claim is credible" |
| 3.2 | NIST AI RMF Mapping (D6) | Pact | Published under `actis/docs/`; reviewed by at least one risk management / GRC contact | "US regulatory alignment story exists" |
| 3.3 | Governance commitment | Pact | Public statement: ACTIS governance will transition to independent model when ≥ 3 organizations demonstrate conformance; timeline and structure published | "ACTIS has a credible neutrality path" |
| 3.4 | Updated Scope + Semantic Conventions | Pact | Incorporate any spec clarifications from interop event into v1.1 errata | "Standard evolves based on real implementation feedback" |
| 3.5 | Interoperability Statement | Pact + partners | Co-signed public statement: "ACTIS v1.0 has been demonstrated with N independent implementations" | "Credibility artifact for AI labs and enterprises" |

**Phase 3 Exit Criteria:**
- [ ] Interoperability event completed, results published
- [ ] D6 published
- [ ] Governance commitment published
- [ ] Co-signed interoperability statement available

---

## Dependency Graph

```mermaid
flowchart TD
    D1[D1: Scope] --> D2[D2: Semantic Conventions]
    D1 --> D3[D3: Authorization Evidence]
    D4[D4: Test Vectors] --> CI[CI Harness]
    D7[D7: IP Commitment] --> Legal[Legal Review]
    D8[D8: Partner Guide] --> P1[Partner 1 Emitting]
    D8 --> P2[Partner 2 Emitting]
    P1 --> IE[D9: Interop Event]
    P2 --> IE
    CI --> IE
    D5[D5: EU AI Act] --> D6[D6: NIST RMF Mapping]
    IE --> IS[Interop Statement]
    IE --> D10_GOV[Governance Commitment]
    Legal --> D10_GOV
```

---

## Risk Register

| Risk | Likelihood | Impact | Mitigation |
|---|---|---|---|
| Legal review of D7 delays beyond 30 days | Medium | High | Start legal review on Day 1; engage IP-familiar counsel; provide Apache/OpenID precedent docs |
| No partner begins implementation in Phase 1 | Low | Critical | Pre-commit Noble.xyz and at least one other partner before starting the clock; share guide early |
| Interop event reveals fundamental spec ambiguity | Medium | High | The test vectors (D4) are designed to surface ambiguities early; run informal "pre-interop" check during Phase 2 |
| Partners produce bundles that are "almost valid" — minor divergences | High | Low | Integration guide (D8) troubleshooting section covers top 5 failures; Pact provides debugging support during Phase 2 |
| Governance commitment is perceived as insufficient | Medium | Medium | Publish concrete timeline + criteria for independent governance; reference OpenID Foundation as model |

---

## Success Metrics (Day 90)

| Metric | Target |
|---|---|
| Independent organizations producing valid ACTIS bundles | ≥ 2 |
| Test vector pass rate (reference verifier) | 8/8 (100%) |
| Interoperability event participants | ≥ 3 organizations |
| Spec clarifications identified and resolved | All resolved in v1.1 errata |
| Public artifacts published | All 10 deliverables + interop statement |
| Legal review of IP commitment | Complete; effective date set |

---

*This roadmap is a living document. Progress is tracked in the ACTIS project repository and updated at each phase boundary.*
