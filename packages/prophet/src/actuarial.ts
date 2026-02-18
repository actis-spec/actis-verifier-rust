/**
 * Actuarial aggregation: priors, recency decay, Wilson interval (§6 Appendix P).
 * All parameters from version.ts; no runtime config.
 */

import type {
  BackoffLevel,
  ContextBucket,
  DataSufficiencyFlag,
  OutcomeCounts,
  ProphetContextResult,
  WilsonInterval,
} from "./types.js";
import {
  PRIOR_SUCCESS,
  PRIOR_POLICY_ABORT,
  PRIOR_TIMEOUT,
  PRIOR_DISPUTE,
  PRIOR_COUNTERPARTY_FAULT,
  PRIOR_TOTAL,
  WILSON_Z_95,
  MIN_SAMPLES_LEVEL_4,
  MIN_SAMPLES_LEVEL_3,
  MIN_SAMPLES_LEVEL_2,
  MIN_SAMPLES_LEVEL_1,
  DRIFT_WINDOW_MS,
  DRIFT_THRESHOLD_RATE_DELTA,
  DRIFT_MIN_BASELINE_SAMPLES,
} from "./version.js";

export { recencyWeight } from "./version.js";

const OUTCOME_KEYS: (keyof OutcomeCounts)[] = [
  "SUCCESS",
  "POLICY_ABORT",
  "TIMEOUT",
  "DISPUTE",
  "COUNTERPARTY_FAULT",
];

/** Dirichlet prior counts (frozen). */
export const OUTCOME_PRIORS: OutcomeCounts = {
  COUNTERPARTY_FAULT: PRIOR_COUNTERPARTY_FAULT,
  DISPUTE: PRIOR_DISPUTE,
  POLICY_ABORT: PRIOR_POLICY_ABORT,
  SUCCESS: PRIOR_SUCCESS,
  TIMEOUT: PRIOR_TIMEOUT,
};

/**
 * Posterior expected rate for one outcome: (count + prior) / (N + PRIOR_TOTAL).
 */
export function posteriorRate(
  count: number,
  total: number,
  prior: number
): number {
  return (count + prior) / (total + PRIOR_TOTAL);
}

/**
 * Wilson score interval for binomial proportion (§6.5).
 */
export function wilsonInterval(successes: number, trials: number): WilsonInterval {
  if (trials <= 0) {
    return { lower: 0, upper: 1 };
  }
  const z = WILSON_Z_95;
  const z2 = z * z;
  const center = (successes + z2 / 2) / (trials + z2);
  const denom = trials + z2;
  const margin =
    z *
    Math.sqrt(
      (center * (1 - center) + z2 / (4 * trials)) / denom
    );
  return {
    lower: Math.max(0, center - margin),
    upper: Math.min(1, center + margin),
  };
}

/** Minimum sample thresholds by backoff level (§6.2). */
export const MIN_SAMPLES_BY_LEVEL: Record<number, number> = {
  0: 0,
  1: MIN_SAMPLES_LEVEL_1,
  2: MIN_SAMPLES_LEVEL_2,
  3: MIN_SAMPLES_LEVEL_3,
  4: MIN_SAMPLES_LEVEL_4,
};

/**
 * Whether level has enough samples to use (strictly less than threshold → back off).
 */
export function levelHasEnoughSamples(level: number, sampleCount: number): boolean {
  const min = MIN_SAMPLES_BY_LEVEL[level] ?? 0;
  return sampleCount >= min;
}

/**
 * Data sufficiency flag from sample size only (§6 Appendix P). Deterministic, frozen.
 * - sample_size_used < MIN_SAMPLES_LEVEL_1 → LOW
 * - sample_size_used < MIN_SAMPLES_LEVEL_3 → MEDIUM
 * - else → HIGH
 */
export function dataSufficiencyFlag(sampleSizeUsed: number): DataSufficiencyFlag {
  if (sampleSizeUsed < MIN_SAMPLES_LEVEL_1) return "LOW";
  if (sampleSizeUsed < MIN_SAMPLES_LEVEL_3) return "MEDIUM";
  return "HIGH";
}

const MS_PER_DAY = 24 * 60 * 60 * 1000;
const MS_PER_WEEK = 7 * MS_PER_DAY;

/** Parse "YYYY-MM-DD" to UTC Monday 00:00:00 ms. */
function weekKeyToStartMs(weekKey: string): number {
  const [y, m, d] = weekKey.split("-").map(Number);
  if (!y || !m || !d) return 0;
  return Date.UTC(y, m - 1, d);
}

/**
 * Compute probability vector from bucket: Bayesian smoothing with priors.
 * Uses weighted_counts when present and total weight > 0; otherwise raw counts.
 */
function probabilityVectorFromBucket(bucket: ContextBucket): OutcomeCounts {
  const counts = bucket.weighted_counts ?? bucket.counts;
  const total =
    bucket.weighted_counts != null
      ? OUTCOME_KEYS.reduce((s, k) => s + bucket.weighted_counts![k], 0)
      : bucket.sample_size;
  const result: OutcomeCounts = {
    SUCCESS: 0,
    POLICY_ABORT: 0,
    TIMEOUT: 0,
    DISPUTE: 0,
    COUNTERPARTY_FAULT: 0,
  };
  for (const k of OUTCOME_KEYS) {
    result[k] = posteriorRate(counts[k], total, OUTCOME_PRIORS[k]);
  }
  return result;
}

/**
 * Sum outcome counts from a Record<string, OutcomeCounts>.
 */
function sumOutcomeCounts(record: Record<string, OutcomeCounts>): OutcomeCounts {
  const out: OutcomeCounts = {
    SUCCESS: 0,
    POLICY_ABORT: 0,
    TIMEOUT: 0,
    DISPUTE: 0,
    COUNTERPARTY_FAULT: 0,
  };
  for (const counts of Object.values(record)) {
    for (const k of OUTCOME_KEYS) {
      out[k] += counts[k];
    }
  }
  return out;
}

/**
 * Split time_series_week into recent (overlapping [asOfMs - DRIFT_WINDOW_MS, asOfMs]) and baseline (rest).
 */
function splitRecentVsBaseline(
  timeSeriesWeek: Record<string, OutcomeCounts>,
  asOfMs: number
): { recent: OutcomeCounts; baseline: OutcomeCounts } {
  const empty: OutcomeCounts = {
    SUCCESS: 0,
    POLICY_ABORT: 0,
    TIMEOUT: 0,
    DISPUTE: 0,
    COUNTERPARTY_FAULT: 0,
  };
  const recent = { ...empty };
  const baseline = { ...empty };
  const windowStart = asOfMs - DRIFT_WINDOW_MS;
  for (const [weekKey, counts] of Object.entries(timeSeriesWeek)) {
    const weekStart = weekKeyToStartMs(weekKey);
    const weekEnd = weekStart + MS_PER_WEEK;
    const inRecent = weekEnd > windowStart && weekStart < asOfMs;
    if (inRecent) {
      for (const k of OUTCOME_KEYS) {
        recent[k] += counts[k];
      }
    } else if (weekEnd <= windowStart) {
      for (const k of OUTCOME_KEYS) {
        baseline[k] += counts[k];
      }
    }
  }
  return { recent, baseline };
}

/**
 * Outcome rates (per-outcome count / total). Total may be 0.
 */
function outcomeRates(counts: OutcomeCounts): OutcomeCounts {
  const total = OUTCOME_KEYS.reduce((s, k) => s + counts[k], 0);
  const result: OutcomeCounts = {
    SUCCESS: 0,
    POLICY_ABORT: 0,
    TIMEOUT: 0,
    DISPUTE: 0,
    COUNTERPARTY_FAULT: 0,
  };
  if (total <= 0) return result;
  for (const k of OUTCOME_KEYS) {
    result[k] = counts[k] / total;
  }
  return result;
}

/**
 * Compute drift flag and magnitude (§6.4). Returns { drift_flag, drift_magnitude }.
 */
function computeDrift(
  timeSeriesWeek: Record<string, OutcomeCounts>,
  asOfMs: number
): { drift_flag: boolean; drift_magnitude: number } {
  const { recent, baseline } = splitRecentVsBaseline(timeSeriesWeek, asOfMs);
  const baselineTotal = OUTCOME_KEYS.reduce((s, k) => s + baseline[k], 0);
  if (baselineTotal < DRIFT_MIN_BASELINE_SAMPLES) {
    return { drift_flag: false, drift_magnitude: 0 };
  }
  const recentRates = outcomeRates(recent);
  const baselineRates = outcomeRates(baseline);
  let maxDelta = 0;
  for (const k of OUTCOME_KEYS) {
    const delta = Math.abs(recentRates[k] - baselineRates[k]);
    if (delta > maxDelta) maxDelta = delta;
  }
  const drift_flag = maxDelta > DRIFT_THRESHOLD_RATE_DELTA;
  return { drift_flag, drift_magnitude: maxDelta };
}

/**
 * Compute ProphetContextResult for a context key using fallback chain and buckets (§6 Appendix P).
 * No config, no randomness, no external calls.
 *
 * @param fallbackChain - Ordered context keys [L4, L3, ..., L0] from getFallbackChain(contextKeyL4).
 * @param bucketsByKey - Map of context_key → ContextBucket (must contain chain keys that exist).
 * @param asOfMs - Reference time (e.g. max occurred_at) for drift window and determinism.
 */
export function computeProphetContextResult(
  fallbackChain: string[],
  bucketsByKey: Map<string, ContextBucket>,
  asOfMs: number
): ProphetContextResult {
  let chosenLevel: BackoffLevel = 0;
  let chosenKey = "L0|global";
  let chosenBucket: ContextBucket | null = null;
  let backoffReason: string | undefined;

  for (let i = 0; i < fallbackChain.length; i++) {
    const key = fallbackChain[i];
    const bucket = bucketsByKey.get(key);
    if (bucket == null) continue;
    const level = bucket.context_level;
    const minRequired = MIN_SAMPLES_BY_LEVEL[level] ?? 0;
    if (bucket.sample_size >= minRequired) {
      chosenLevel = level;
      chosenKey = key;
      chosenBucket = bucket;
      if (i > 0) {
        const requestedMatch = fallbackChain[0].match(/^L(\d)/);
        const requestedLevel = requestedMatch ? parseInt(requestedMatch[1], 10) : 4;
        backoffReason = `Level ${level} used; Level ${requestedLevel} had insufficient samples.`;
      }
      break;
    }
  }

  if (chosenBucket == null) {
    chosenBucket = bucketsByKey.get("L0|global") ?? null;
    if (chosenBucket == null) {
      const emptyCounts: OutcomeCounts = {
        SUCCESS: 0,
        POLICY_ABORT: 0,
        TIMEOUT: 0,
        DISPUTE: 0,
        COUNTERPARTY_FAULT: 0,
      };
      const priorTotal = PRIOR_TOTAL;
      const pv: OutcomeCounts = {
        SUCCESS: PRIOR_SUCCESS / priorTotal,
        POLICY_ABORT: PRIOR_POLICY_ABORT / priorTotal,
        TIMEOUT: PRIOR_TIMEOUT / priorTotal,
        DISPUTE: PRIOR_DISPUTE / priorTotal,
        COUNTERPARTY_FAULT: PRIOR_COUNTERPARTY_FAULT / priorTotal,
      };
      const emptyWilson: WilsonInterval = { lower: 0, upper: 1 };
      const emptyCi: ProphetContextResult["confidence_interval"] = {
        SUCCESS: emptyWilson,
        POLICY_ABORT: emptyWilson,
        TIMEOUT: emptyWilson,
        DISPUTE: emptyWilson,
        COUNTERPARTY_FAULT: emptyWilson,
      };
      return {
        context_level_used: 0,
        context_key_used: "L0|global",
        sample_size_used: 0,
        probability_vector: pv,
        confidence: 0,
        confidence_interval: emptyCi,
        stability_score: 1,
        drift_flag: false,
        drift_magnitude: 0,
        data_sufficiency: "LOW",
        explanation: {
          backoff_reason: "No bucket in fallback chain; using prior-only.",
          data_sufficiency: "No data.",
        },
      };
    }
    chosenLevel = 0;
    chosenKey = "L0|global";
    backoffReason = "Fallback to Level 0; no level in chain had sufficient samples.";
  }

  const sample_size_used = chosenBucket.sample_size;
  const probability_vector = probabilityVectorFromBucket(chosenBucket);

  const n = sample_size_used;
  const confidence_interval: ProphetContextResult["confidence_interval"] = {
    SUCCESS: wilsonInterval(chosenBucket.counts.SUCCESS, n),
    POLICY_ABORT: wilsonInterval(chosenBucket.counts.POLICY_ABORT, n),
    TIMEOUT: wilsonInterval(chosenBucket.counts.TIMEOUT, n),
    DISPUTE: wilsonInterval(chosenBucket.counts.DISPUTE, n),
    COUNTERPARTY_FAULT: wilsonInterval(chosenBucket.counts.COUNTERPARTY_FAULT, n),
  };
  const successWilson = confidence_interval.SUCCESS;
  const confidence = Math.max(0, Math.min(1, 1 - (successWilson.upper - successWilson.lower)));

  const { drift_flag, drift_magnitude } = computeDrift(chosenBucket.time_series_week, asOfMs);
  const stability_score = drift_flag ? Math.max(0, 1 - drift_magnitude) : 1;

  const dataSufficiency =
    n >= (MIN_SAMPLES_BY_LEVEL[chosenLevel] ?? 0)
      ? `Level ${chosenLevel} sufficient (n=${n}).`
      : `Level ${chosenLevel} used with n=${n} (below preferred threshold).`;

  return {
    context_level_used: chosenLevel,
    context_key_used: chosenKey,
    sample_size_used,
    probability_vector,
    confidence,
    confidence_interval,
    stability_score,
    drift_flag,
    drift_magnitude,
    data_sufficiency: dataSufficiencyFlag(sample_size_used),
    explanation: {
      backoff_reason: backoffReason,
      data_sufficiency: dataSufficiency,
    },
  };
}
