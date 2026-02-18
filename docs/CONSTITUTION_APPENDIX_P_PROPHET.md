# Pact Constitution Appendix P – Prophet Actuarial Specification v1

**Parent:** Pact Constitution v1 (constitution/1.0)  
**Appendix Identifier:** constitution-appendix-p/1.0  
**Status:** Normative (frozen)  
**Applies to:** Prophet actuarial computations derived from pact-transcript/4.0, DBL judgment (dbl/2.0), and GC View.

---

## 0. Purpose and Scope

This appendix defines the **Prophet** actuarial specification: deterministic, constitution-bound rules for outcome classification, dimension bucketing, hierarchical backoff, and Bayesian-style aggregation used in risk and outcome estimation. All constants and enumeration values are **frozen**; any change requires a Constitution (or Appendix) version bump and MUST be reflected in transcript/evidence-derived outputs.

Prophet outputs are **derived artifacts** only. They do not replace DBL, Passport, or GC View; they provide actuarial summaries for underwriting, pricing, and risk reporting.

---

## 1. Versioning Under the Pact Constitution

- This document is an **Appendix** to the Pact Constitution v1. The main Constitution is versioned as **constitution/1.0** (see `packages/verifier/resources/CONSTITUTION_v1.md` and `docs/architecture/PACT_CONSTITUTION_V1.md`).
- This appendix is versioned as **constitution-appendix-p/1.0**.
- References to "the Constitution" in this appendix mean the main Constitution v1 plus this Appendix P.
- **Version bump rule:** Any change to enumerated values, mapping rules, constants, or formulas in this appendix SHALL result in a new appendix version (e.g. constitution-appendix-p/1.1) and SHALL be reflected in any Prophet artifact version field and in downstream transcript/evidence outputs that cite Prophet.

---

## 2. Frozen Dimensions (Enums and Rules)

### 2.1 transaction_type

**Enum (exhaustive, frozen):**

| Value | Description |
|-------|-------------|
| `art.acquisition` | Art acquisition intent (authenticity, provenance). |
| `api.procurement` | API or data procurement intent. |
| `generic` | Any other intent_type not listed above. |

**Mapping rule:** From transcript field `intent_type` (string). If `intent_type` equals `art.acquisition` then `transaction_type = "art.acquisition"`. Else if `intent_type` equals `api.procurement` then `transaction_type = "api.procurement"`. Else `transaction_type = "generic"`.

### 2.2 settlement_mode

**Enum (exhaustive, frozen):**

| Value | Description |
|-------|-------------|
| `boundary` | Settlement at boundary (no external rail). |
| `stripe` | Stripe or Stripe-like payment rail. |
| `escrow` | Escrow (e.g. on-chain or third-party escrow). |
| `unknown` | Not determinable from transcript or policy. |

**Mapping rule:** Derived from transcript rounds and policy/settlement metadata. If transcript or GC View indicates Stripe (or `stripe` in settlement provider) then `settlement_mode = "stripe"`. Else if escrow (e.g. `escrow`, `evm_escrow`) then `settlement_mode = "escrow"`. Else if boundary-only (no external rail) then `settlement_mode = "boundary"`. Else `settlement_mode = "unknown"`.

### 2.3 SLA_tier mapping rules

**Enum (exhaustive, frozen):**

| Value | Description |
|-------|-------------|
| `T1` | Tier 1 (e.g. standard SLA). |
| `T2` | Tier 2 (e.g. extended SLA). |
| `T3` | Tier 3 (e.g. premium SLA). |

**Mapping rule:** From transcript metadata. If `transcript.metadata.audit_tier` exists and is one of `T1`, `T2`, `T3`, then `SLA_tier = transcript.metadata.audit_tier`. Else `SLA_tier = "T1"` (default).

### 2.4 value_tier bucketing rules

**Enum (exhaustive, frozen):**

| Value | Description | Rule (in USD, fixed thresholds) |
|-------|-------------|----------------------------------|
| `micro` | 0 &lt; value &lt; 10 | price_usd &lt; 10 |
| `small` | 10 ≤ value &lt; 100 | 10 ≤ price_usd &lt; 100 |
| `medium` | 100 ≤ value &lt; 1_000 | 100 ≤ price_usd &lt; 1_000 |
| `large` | 1_000 ≤ value &lt; 10_000 | 1_000 ≤ price_usd &lt; 10_000 |
| `enterprise` | value ≥ 10_000 | price_usd ≥ 10_000 |
| `unknown` | Not determinable | No price or invalid price |

**Constants (frozen):**

- `VALUE_TIER_THRESHOLD_MICRO_MAX = 10`
- `VALUE_TIER_THRESHOLD_SMALL_MAX = 100`
- `VALUE_TIER_THRESHOLD_MEDIUM_MAX = 1_000`
- `VALUE_TIER_THRESHOLD_LARGE_MAX = 10_000`

**Mapping rule:** Extract price from transcript (e.g. last ACCEPT round `content_summary.price`, or equivalent). If price is missing or not a non-negative number, `value_tier = "unknown"`. Else apply thresholds above in order (micro → small → medium → large → enterprise).

### 2.5 counterparty_class classification rules

**Enum (exhaustive, frozen):**

| Value | Description | Rule |
|-------|-------------|------|
| `buyer` | Agent is buyer in this transcript. | Role from transcript (INTENT signer = buyer). |
| `provider` | Agent is provider in this transcript. | Role from transcript (first ASK/COUNTER/ACCEPT from different signer = provider). |
| `other` | Agent is neither buyer nor provider (e.g. expert, observer). | Any other signer. |
| `unknown` | Role cannot be determined. | Signer not mapped to buyer/provider/other. |

**Mapping rule:** For a given agent (signer_public_key_b58), compare to transcript rounds: if signer is INTENT signer then `counterparty_class = "buyer"`. Else if signer is the first distinct signer with ASK, COUNTER, or ACCEPT then `counterparty_class = "provider"`. Else `counterparty_class = "other"`. If agent not present in transcript, `counterparty_class = "unknown"`.

---

## 3. Actuarial Outcome Taxonomy

**Enum (exhaustive, frozen):**

| Outcome | Description |
|---------|-------------|
| `SUCCESS` | Transaction completed successfully (terminal, no failure event). |
| `POLICY_ABORT` | Transaction aborted due to policy violation (buyer or policy guard). |
| `TIMEOUT` | Transaction failed due to timeout (negotiation or settlement). |
| `DISPUTE` | Transaction involved a dispute (resolved or unresolved). |
| `COUNTERPARTY_FAULT` | Transaction failed with fault attributed to counterparty (provider or rail, per DBL). |

**Single outcome per transcript:** Each transcript SHALL be classified into exactly one of the above outcomes for actuarial aggregation.

---

## 4. Deterministic Mapping from Pact Artifacts to Actuarial Outcomes

### 4.1 Terminal success

- If transcript has **no** `failure_event` and GC View `executive_summary.status === "COMPLETED"` (or equivalent terminal success):  
  **Outcome = SUCCESS.**

### 4.2 Policy abort

- If transcript `failure_event.code` is in the **PACT-1xx** family (Policy Violations), or DBL `dblDetermination === "BUYER_AT_FAULT"` with `failureCode === "PACT-101"` (or any PACT-1xx):  
  **Outcome = POLICY_ABORT.**

**Frozen code set:** All codes matching pattern `PACT-1xx` (100–114, etc. per Failure Taxonomy v4).

### 4.3 Timeout

- If transcript `failure_event.code` is **PACT-301** (NEGOTIATION_TIMEOUT), **PACT-405** (SETTLEMENT_TIMEOUT), **PACT-501** (DEPENDENCY_TIMEOUT), or **PACT-404** when interpreted as settlement timeout (SETTLEMENT_*):  
  **Outcome = TIMEOUT.**

**Frozen code set:** `PACT-301`, `PACT-405`, `PACT-501`. Also `PACT-404` when `failure_event.stage` is settlement-related (e.g. `settlement`, `commitment`, `reveal`).

### 4.4 Dispute

- If dispute is indicated by the **DISPUTE mapping** below: **Outcome = DISPUTE.**

#### 4.4.1 DISPUTE mapping (trigger order)

Apply in order; first match wins. Derive only from existing pack artifacts (no new fields).

1. **Outcome_events DISPUTE category**  
   If `derived/outcome_events.json` is present and any event has `outcome_category === "DISPUTE"`, or any event has `event_type` / `type` that includes a dispute-related token (e.g. `dispute_resolved`, `dispute_opened`, `refund_requested`):  
   **→ DISPUTE.**

2. **Transcript arbiter reference**  
   Else if transcript has `arbiter_decision_ref` set (non-null, non-empty string):  
   **→ DISPUTE.**

3. **Judgment dispute/arbiter indication**  
   Else if the DBL judgment artifact has `recommendation` or `notes` (case-insensitive) containing the substring `"dispute"` or `"arbiter"`:  
   **→ DISPUTE.**

4. **Else**  
   **→ Not DISPUTE** (continue with §4.1–4.3, 4.5, and default order).

**COUNTERPARTY_FAULT and fault attribution when dispute is present:**  
The actuarial **outcome** remains DISPUTE when any trigger above fires. Fault attribution for the agent (e.g. in NormalizedOutcomeRecord) is still computed from DBL: if the dispute has resolved and DBL attributes fault to the counterparty, `fault_attribution` may be COUNTERPARTY_FAULT; if the dispute is unresolved or DBL is indeterminate, `fault_attribution` remains INDETERMINATE until resolution. Do not assign COUNTERPARTY_FAULT as the **outcome** category solely because a dispute was present; use §4.5 only when DISPUTE was not indicated by the order above.

### 4.5 Counterparty fault

- If DBL `dblDetermination === "PROVIDER_AT_FAULT"` or `"PROVIDER_RAIL_AT_FAULT"` or `"BUYER_RAIL_AT_FAULT"` (counterparty or rail at fault from perspective of the agent being scored):  
  **Outcome = COUNTERPARTY_FAULT.**

**DBL mapping (frozen):**

- `NO_FAULT` → already handled as SUCCESS (or DISPUTE if dispute present).
- `BUYER_AT_FAULT` → from **provider’s** perspective this is COUNTERPARTY_FAULT; from **buyer’s** perspective this is POLICY_ABORT or other (per failure code).
- `PROVIDER_AT_FAULT` → from **buyer’s** perspective this is COUNTERPARTY_FAULT.
- `PROVIDER_RAIL_AT_FAULT` → COUNTERPARTY_FAULT (provider/rail).
- `BUYER_RAIL_AT_FAULT` → COUNTERPARTY_FAULT (buyer/rail from provider’s perspective).
- `INDETERMINATE` / `INDETERMINATE_TAMPER` → do not map to COUNTERPARTY_FAULT; map to TIMEOUT if code is timeout, else POLICY_ABORT or a reserved “INDETERMINATE” bucket if Appendix is extended; for v1, map INDETERMINATE to the most specific of POLICY_ABORT/TIMEOUT by failure code.

**Priority order when multiple signals exist:** (1) SUCCESS if terminal success. (2) DISPUTE if dispute indicated. (3) POLICY_ABORT if PACT-1xx. (4) TIMEOUT if timeout code. (5) COUNTERPARTY_FAULT if DBL attributes to provider/rail. (6) Else POLICY_ABORT as default for other failures.

---

## 5. Hierarchical Backoff Levels and Order

Prophet SHALL support hierarchical aggregation with the following **backoff levels** (from most specific to least). When sample count at a level is below the minimum threshold for that level, SHALL fall back to the next level. Order of application: **Level 4 → 3 → 2 → 1 → 0.**

| Level | Dimensions included | Description |
|-------|---------------------|-------------|
| **4** | transaction_type, settlement_mode, SLA_tier, value_tier, counterparty_class | Full context. |
| **3** | transaction_type, settlement_mode, SLA_tier, value_tier | Drop counterparty_class. |
| **2** | transaction_type, settlement_mode, SLA_tier | Drop value_tier. |
| **1** | transaction_type only | Single dimension. |
| **0** | (none) | Global agent-level only. |

**Backoff rule:** For a given agent and dimension tuple, if the sample count at the current level is less than the **minimum sample threshold** for that level (see §7), use the next lower level (higher number → lower number). Level 0 always has no dimension key and uses global agent stats.

---

## 6. Frozen Constants (All Explicit)

### 6.1 Bayesian prior (Dirichlet-equivalent) for outcome categories

Outcome categories for the actuarial taxonomy are exactly five: SUCCESS, POLICY_ABORT, TIMEOUT, DISPUTE, COUNTERPARTY_FAULT. A Dirichlet prior is specified by five concentration parameters (pseudo-counts).

**Frozen constants (pseudo-counts per outcome):**

- `PRIOR_SUCCESS = 2`
- `PRIOR_POLICY_ABORT = 1`
- `PRIOR_TIMEOUT = 1`
- `PRIOR_DISPUTE = 1`
- `PRIOR_COUNTERPARTY_FAULT = 1`

**Total prior weight:** `PRIOR_TOTAL = 6`.  
Posterior expected rate for outcome k: `(count_k + prior_k) / (N + PRIOR_TOTAL)`.

### 6.2 Minimum sample thresholds per level

**Frozen constants (minimum number of transactions required to use that level):**

- `MIN_SAMPLES_LEVEL_4 = 30`
- `MIN_SAMPLES_LEVEL_3 = 20`
- `MIN_SAMPLES_LEVEL_2 = 15`
- `MIN_SAMPLES_LEVEL_1 = 10`
- `MIN_SAMPLES_LEVEL_0 = 0` (always allowed as fallback)

If at a level the sample count is strictly less than the threshold, SHALL back off to the next level.

### 6.3 Recency decay (exponential decay lambda)

**Frozen constant:**

- `RECENCY_DECAY_LAMBDA_DAILY = 0.0001` (decay constant per day).

**Formula:** Weight for a transaction at age `t_ms` (milliseconds ago):  
`t_days = t_ms / (24 * 60 * 60 * 1000)`  
`weight = exp(-RECENCY_DECAY_LAMBDA_DAILY * t_days)`.

### 6.4 Drift detection

**Frozen constants:**

- `DRIFT_WINDOW_MS = 30 * 24 * 60 * 60 * 1000` (30 days in ms).
- `DRIFT_THRESHOLD_RATE_DELTA = 0.15` (15 percentage points: if outcome rate in recent window differs from baseline by more than 0.15, flag drift).
- `DRIFT_MIN_BASELINE_SAMPLES = 50` (minimum samples in baseline to compute drift).

Drift detection SHALL compare outcome rates in the most recent `DRIFT_WINDOW_MS` vs. prior baseline; if absolute difference in any outcome rate exceeds `DRIFT_THRESHOLD_RATE_DELTA` and baseline has at least `DRIFT_MIN_BASELINE_SAMPLES`, drift SHALL be flagged (implementation-defined output).

### 6.5 Confidence formula (Wilson score interval)

**Formula:** Wilson score interval for a binomial proportion. Given successes `s` and trials `n`, and a frozen z-score for 95% two-sided:

**Frozen constant:**

- `WILSON_Z_95 = 1.959963984540054` (approximate z for 95% confidence).

**Formula (frozen):**  
`center = (s + WILSON_Z_95^2 / 2) / (n + WILSON_Z_95^2)`  
`margin = WILSON_Z_95 * sqrt((center * (1 - center) + WILSON_Z_95^2 / (4 * n)) / (n + WILSON_Z_95^2))`  
Lower bound = `max(0, center - margin)`, Upper bound = `min(1, center + margin)`.

Confidence interval SHALL be reported as [lower, upper] for the outcome proportion in question.

### 6.6 Severity weights (for composite risk score, if used)

**Frozen constants (non-negative, relative weights):**

- `SEVERITY_WEIGHT_SUCCESS = 0`
- `SEVERITY_WEIGHT_POLICY_ABORT = 1`
- `SEVERITY_WEIGHT_TIMEOUT = 2`
- `SEVERITY_WEIGHT_DISPUTE = 3`
- `SEVERITY_WEIGHT_COUNTERPARTY_FAULT = 2`

Higher weight = worse for risk. These SHALL be used only for deterministic composite scores defined in this appendix (e.g. weighted outcome rate).

### 6.7 Value-tier weights (for value-weighted metrics)

**Frozen constants (multipliers by value_tier):**

- `VALUE_WEIGHT_UNKNOWN = 0.5`
- `VALUE_WEIGHT_MICRO = 0.5`
- `VALUE_WEIGHT_SMALL = 1.0`
- `VALUE_WEIGHT_MEDIUM = 2.0`
- `VALUE_WEIGHT_LARGE = 3.0`
- `VALUE_WEIGHT_ENTERPRISE = 5.0`

Used when computing value-weighted outcome rates or exposure. All constants SHALL be fixed; no config overrides.

### 6.8 Verification spot-check (probability comparison)

**Frozen constant:**

- `NUMERIC_TOLERANCE = 1e-6` — Tolerance for comparing Prophet `probability_vector` values when the verifier spot-checks packed vs recomputed snapshot; two probabilities are considered equal iff `|a - b| <= NUMERIC_TOLERANCE`.

---

## 7. Version Bump and Output Binding

**Constitutional requirement:** Any change to:

- Enumerations (transaction_type, settlement_mode, SLA_tier, value_tier, counterparty_class, actuarial outcome taxonomy),
- Mapping rules from failure codes or DBL to outcomes,
- Hierarchical backoff level definitions or order,
- Any constant in §6 (priors, thresholds, lambda, drift, Wilson, severity weights, value-tier weights),

SHALL require a **Constitution or Appendix version bump** (e.g. constitution-appendix-p/1.1). The new version SHALL be reflected in:

- Prophet artifact version field (e.g. `prophet_artifact_version: "constitution-appendix-p/1.0"`),
- Any transcript or evidence bundle metadata that references Prophet or actuarial parameters.

Implementations MUST NOT allow runtime or configuration overrides of these constants; they are frozen in the Constitution.

---

## 8. Non-Goals

- **No marketplace ranking:** Prophet does not define or support ranking of providers or buyers for a marketplace. It provides actuarial outcome and risk metrics only.
- **No utility optimization:** Prophet does not define utility functions or recommend actions to maximize utility; it provides deterministic classification and aggregation.
- **No user-tunable knobs:** All constants and enums are fixed by this appendix. There are no user- or deployment-configurable parameters for priors, thresholds, decay, or weights.

---

## 9. References

- Pact Constitution v1: `packages/verifier/resources/CONSTITUTION_v1.md`, `docs/architecture/PACT_CONSTITUTION_V1.md`
- Pact Failure Taxonomy v4: `docs/versions/v4/FAILURE_TAXONOMY.md`
- DBL (Default Blame Logic): `packages/verifier/src/dbl/blame_resolver_v1.ts` (JudgmentArtifact, dblDetermination)
- Transcript schema: `schemas/pact_transcript_v4.json` (pact-transcript/4.0)
