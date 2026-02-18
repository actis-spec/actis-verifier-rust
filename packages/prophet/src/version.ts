/**
 * Prophet spec version and Constitution Appendix P frozen constants.
 * All values MUST match docs/CONSTITUTION_APPENDIX_P_PROPHET.md.
 * No runtime config; any change requires a Constitution/Appendix version bump.
 */

/** Prophet artifact/spec version (constitution-appendix-p binding). */
export const PROPHET_SPEC_VERSION = "prophet_v1";

/** Constitution version required for Prophet (main Constitution v1). */
export const CONSTITUTION_REQUIRED_VERSION = "constitution/1.0";

/** Appendix P identifier (frozen in Appendix). */
export const CONSTITUTION_APPENDIX_P_VERSION = "constitution-appendix-p/1.0";

// ---------------------------------------------------------------------------
// §2.4 Value-tier thresholds (USD) – Appendix P
// ---------------------------------------------------------------------------
export const VALUE_TIER_THRESHOLD_MICRO_MAX = 10;
export const VALUE_TIER_THRESHOLD_SMALL_MAX = 100;
export const VALUE_TIER_THRESHOLD_MEDIUM_MAX = 1_000;
export const VALUE_TIER_THRESHOLD_LARGE_MAX = 10_000;

// ---------------------------------------------------------------------------
// §6.1 Dirichlet prior (pseudo-counts per outcome) – Appendix P
// ---------------------------------------------------------------------------
export const PRIOR_SUCCESS = 2;
export const PRIOR_POLICY_ABORT = 1;
export const PRIOR_TIMEOUT = 1;
export const PRIOR_DISPUTE = 1;
export const PRIOR_COUNTERPARTY_FAULT = 1;
export const PRIOR_TOTAL = 6;

// ---------------------------------------------------------------------------
// §6.2 Minimum sample thresholds per backoff level – Appendix P
// ---------------------------------------------------------------------------
export const MIN_SAMPLES_LEVEL_4 = 30;
export const MIN_SAMPLES_LEVEL_3 = 20;
export const MIN_SAMPLES_LEVEL_2 = 15;
export const MIN_SAMPLES_LEVEL_1 = 10;
/** Level 0 = global; always allowed as fallback (§6.2). */
export const MIN_SAMPLES_LEVEL_0 = 0;

// ---------------------------------------------------------------------------
// §6.3 Recency decay (per day) – Appendix P
// ---------------------------------------------------------------------------
export const RECENCY_DECAY_LAMBDA_DAILY = 0.0001;

const MS_PER_DAY = 24 * 60 * 60 * 1000;

/** Weight for a transaction at age t_ms: exp(-lambda * t_days). Frozen formula. */
export function recencyWeight(ageMs: number): number {
  const tDays = ageMs / MS_PER_DAY;
  return Math.exp(-RECENCY_DECAY_LAMBDA_DAILY * tDays);
}

// ---------------------------------------------------------------------------
// §6.4 Drift detection – Appendix P
// ---------------------------------------------------------------------------
/** 30 days in milliseconds. */
export const DRIFT_WINDOW_MS = 30 * 24 * 60 * 60 * 1000;
export const DRIFT_THRESHOLD_RATE_DELTA = 0.15;
export const DRIFT_MIN_BASELINE_SAMPLES = 50;

// ---------------------------------------------------------------------------
// §6.5 Wilson score interval (95% two-sided z) – Appendix P
// ---------------------------------------------------------------------------
export const WILSON_Z_95 = 1.959963984540054;

// ---------------------------------------------------------------------------
// §6.6 Severity weights (outcome categories) – Appendix P
// ---------------------------------------------------------------------------
export const SEVERITY_WEIGHT_SUCCESS = 0;
export const SEVERITY_WEIGHT_POLICY_ABORT = 1;
export const SEVERITY_WEIGHT_TIMEOUT = 2;
export const SEVERITY_WEIGHT_DISPUTE = 3;
export const SEVERITY_WEIGHT_COUNTERPARTY_FAULT = 2;

// ---------------------------------------------------------------------------
// §6.7 Value-tier weights (for value-weighted metrics) – Appendix P
// ---------------------------------------------------------------------------
export const VALUE_WEIGHT_UNKNOWN = 0.5;
export const VALUE_WEIGHT_MICRO = 0.5;
export const VALUE_WEIGHT_SMALL = 1.0;
export const VALUE_WEIGHT_MEDIUM = 2.0;
export const VALUE_WEIGHT_LARGE = 3.0;
export const VALUE_WEIGHT_ENTERPRISE = 5.0;

// ---------------------------------------------------------------------------
// §6.8 Verification spot-check (probability comparison tolerance) – Appendix P
// ---------------------------------------------------------------------------
/** Tolerance for comparing Prophet probability_vector values in verifier spot-check (pack vs recompute). */
export const NUMERIC_TOLERANCE = 1e-6;
