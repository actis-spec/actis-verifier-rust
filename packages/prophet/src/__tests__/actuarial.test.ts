/**
 * Unit tests for actuarial.ts – computeProphetContextResult (§6 Appendix P).
 * Deterministic; fixed timestamps and no configurable weights.
 */

import { describe, it, expect } from "vitest";
import type { ContextBucket, OutcomeCounts } from "../types.js";
import { getFallbackChain } from "../context_aggregator.js";
import {
  computeProphetContextResult,
  dataSufficiencyFlag,
  MIN_SAMPLES_BY_LEVEL,
  OUTCOME_PRIORS,
  posteriorRate,
  wilsonInterval,
} from "../actuarial.js";
import { MIN_SAMPLES_LEVEL_1, MIN_SAMPLES_LEVEL_3 } from "../version.js";

/** Fixed reference time for tests (2024-01-15 12:00:00 UTC). */
const AS_OF_MS = 1705312800000;

function makeBucket(
  context_level: 0 | 1 | 2 | 3 | 4,
  context_key: string,
  sample_size: number,
  counts: OutcomeCounts,
  timeSeriesWeek: Record<string, OutcomeCounts> = {}
): ContextBucket {
  return {
    context_level,
    context_key,
    sample_size,
    counts,
    weighted_counts: counts,
    time_series_week: timeSeriesWeek,
    time_series_month: {},
  };
}

function counts(s: number, pa: number, to: number, d: number, cf: number): OutcomeCounts {
  return {
    SUCCESS: s,
    POLICY_ABORT: pa,
    TIMEOUT: to,
    DISPUTE: d,
    COUNTERPARTY_FAULT: cf,
  };
}

describe("computeProphetContextResult", () => {
  it("1) uses Level 4 when sufficient samples at L4", () => {
    const L4_KEY =
      "L4|counterparty_class=buyer|settlement_mode=stripe|sla_tier=T1|transaction_type=generic|value_tier=small";
    const chain = getFallbackChain(L4_KEY);
    expect(chain[0]).toBe(L4_KEY);
    expect(chain).toContain("L0|global");

    const n = MIN_SAMPLES_BY_LEVEL[4]! + 5;
    const c = counts(n - 4, 1, 1, 1, 1);
    const buckets = new Map<string, ContextBucket>();
    buckets.set(L4_KEY, makeBucket(4, L4_KEY, n, c));
    buckets.set(chain[1], makeBucket(3, chain[1], n + 10, counts(n + 6, 2, 2, 2, 2)));
    buckets.set(chain[2], makeBucket(2, chain[2], n + 20, counts(n + 16, 2, 2, 2, 2)));
    buckets.set(chain[3], makeBucket(1, chain[3], n + 30, counts(n + 26, 2, 2, 2, 2)));
    buckets.set("L0|global", makeBucket(0, "L0|global", n + 40, counts(n + 36, 2, 2, 2, 2)));

    const result = computeProphetContextResult(chain, buckets, AS_OF_MS);

    expect(result.context_level_used).toBe(4);
    expect(result.context_key_used).toBe(L4_KEY);
    expect(result.sample_size_used).toBe(n);
    expect(result.explanation.backoff_reason).toBeUndefined();
    expect(result.explanation.data_sufficiency).toMatch(/Level 4 sufficient/);

    const expectedSuccessRate = posteriorRate(c.SUCCESS, n, OUTCOME_PRIORS.SUCCESS);
    expect(result.probability_vector.SUCCESS).toBeCloseTo(expectedSuccessRate, 10);
    const sum = Object.values(result.probability_vector).reduce((a, b) => a + b, 0);
    expect(sum).toBeCloseTo(1, 10);

    expect(result.confidence).toBeGreaterThanOrEqual(0);
    expect(result.confidence).toBeLessThanOrEqual(1);
    expect(result.confidence_interval.SUCCESS).toEqual(
      wilsonInterval(c.SUCCESS, n)
    );
    expect(result.stability_score).toBeGreaterThanOrEqual(0);
    expect(result.stability_score).toBeLessThanOrEqual(1);
    expect(result.drift_flag).toBe(false);
    expect(result.drift_magnitude).toBe(0);
  });

  it("2) backs off to Level 3 when L4 has insufficient samples", () => {
    const L4_KEY =
      "L4|counterparty_class=buyer|settlement_mode=stripe|sla_tier=T1|transaction_type=generic|value_tier=small";
    const chain = getFallbackChain(L4_KEY);
    const L3_KEY = chain[1]!;

    const n4 = 10;
    const n3 = MIN_SAMPLES_BY_LEVEL[3]! + 5;
    const c4 = counts(n4 - 4, 1, 1, 1, 1);
    const c3 = counts(n3 - 4, 1, 1, 1, 1);

    const buckets = new Map<string, ContextBucket>();
    buckets.set(L4_KEY, makeBucket(4, L4_KEY, n4, c4));
    buckets.set(L3_KEY, makeBucket(3, L3_KEY, n3, c3));
    buckets.set(chain[2]!, makeBucket(2, chain[2]!, n3 + 10, counts(n3 + 6, 1, 1, 1, 1)));
    buckets.set(chain[3]!, makeBucket(1, chain[3]!, n3 + 20, counts(n3 + 16, 1, 1, 1, 1)));
    buckets.set("L0|global", makeBucket(0, "L0|global", n3 + 30, counts(n3 + 26, 1, 1, 1, 1)));

    const result = computeProphetContextResult(chain, buckets, AS_OF_MS);

    expect(result.context_level_used).toBe(3);
    expect(result.context_key_used).toBe(L3_KEY);
    expect(result.sample_size_used).toBe(n3);
    expect(result.explanation.backoff_reason).toBeDefined();
    expect(result.explanation.backoff_reason).toMatch(/Level 3 used/);
    expect(result.explanation.backoff_reason).toMatch(/Level 4 had insufficient/);
    expect(result.explanation.data_sufficiency).toMatch(/Level 3 sufficient/);
    expect(result.data_sufficiency).toBe("HIGH");

    const expectedSuccessRate = posteriorRate(c3.SUCCESS, n3, OUTCOME_PRIORS.SUCCESS);
    expect(result.probability_vector.SUCCESS).toBeCloseTo(expectedSuccessRate, 10);
  });

  it("3) falls back to Level 0 when all higher levels have insufficient samples", () => {
    const L4_KEY =
      "L4|counterparty_class=provider|settlement_mode=escrow|sla_tier=T2|transaction_type=generic|value_tier=medium";
    const chain = getFallbackChain(L4_KEY);

    const buckets = new Map<string, ContextBucket>();
    buckets.set(chain[0]!, makeBucket(4, chain[0]!, 2, counts(1, 0, 1, 0, 0)));
    buckets.set(chain[1]!, makeBucket(3, chain[1]!, 5, counts(3, 0, 1, 1, 0)));
    buckets.set(chain[2]!, makeBucket(2, chain[2]!, 3, counts(2, 0, 1, 0, 0)));
    buckets.set(chain[3]!, makeBucket(1, chain[3]!, 7, counts(5, 0, 1, 1, 0)));
    const L0_COUNT = 8;
    buckets.set(
      "L0|global",
      makeBucket(0, "L0|global", L0_COUNT, counts(5, 1, 1, 1, 0))
    );

    const result = computeProphetContextResult(chain, buckets, AS_OF_MS);

    expect(result.context_level_used).toBe(0);
    expect(result.context_key_used).toBe("L0|global");
    expect(result.sample_size_used).toBe(L0_COUNT);
    expect(result.explanation.backoff_reason).toBeDefined();
    expect(result.explanation.backoff_reason).toMatch(/Level 0/);
    expect(result.explanation.data_sufficiency).toMatch(/Level 0/);
    expect(result.data_sufficiency).toBe("LOW");

    expect(result.probability_vector.SUCCESS).toBeCloseTo(
      posteriorRate(5, L0_COUNT, OUTCOME_PRIORS.SUCCESS),
      10
    );
    const sum = Object.values(result.probability_vector).reduce((a, b) => a + b, 0);
    expect(sum).toBeCloseTo(1, 10);
  });
});

describe("dataSufficiencyFlag", () => {
  it("LOW below MIN_SAMPLES_LEVEL_1, MEDIUM at L1", () => {
    expect(dataSufficiencyFlag(MIN_SAMPLES_LEVEL_1 - 1)).toBe("LOW");
    expect(dataSufficiencyFlag(0)).toBe("LOW");
    expect(dataSufficiencyFlag(MIN_SAMPLES_LEVEL_1)).toBe("MEDIUM");
    expect(dataSufficiencyFlag(MIN_SAMPLES_LEVEL_1 + 5)).toBe("MEDIUM");
  });

  it("MEDIUM below MIN_SAMPLES_LEVEL_3, HIGH at L3", () => {
    expect(dataSufficiencyFlag(MIN_SAMPLES_LEVEL_3 - 1)).toBe("MEDIUM");
    expect(dataSufficiencyFlag(MIN_SAMPLES_LEVEL_3)).toBe("HIGH");
    expect(dataSufficiencyFlag(MIN_SAMPLES_LEVEL_3 + 10)).toBe("HIGH");
  });
});

describe("actuarial primitives", () => {
  it("posteriorRate and priors are consistent with PRIOR_TOTAL", () => {
    const total = 0;
    let sum = 0;
    for (const k of ["SUCCESS", "POLICY_ABORT", "TIMEOUT", "DISPUTE", "COUNTERPARTY_FAULT"] as const) {
      const r = posteriorRate(0, total, OUTCOME_PRIORS[k]);
      sum += r;
    }
    expect(sum).toBeCloseTo(1, 10);
  });

  it("wilsonInterval is deterministic for fixed inputs", () => {
    const a = wilsonInterval(10, 100);
    const b = wilsonInterval(10, 100);
    expect(a).toEqual(b);
    expect(a.lower).toBeLessThanOrEqual(a.upper);
    expect(a.lower).toBeGreaterThanOrEqual(0);
    expect(a.upper).toBeLessThanOrEqual(1);
  });
});
