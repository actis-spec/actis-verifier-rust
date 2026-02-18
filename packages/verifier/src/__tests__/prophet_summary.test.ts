/**
 * Unit tests for prophet_summary (buildProphetBlockForGcView, buildProphetBlockForInsurerSummary).
 * Verifies backoff_usage_summary counts context_level_used (level actually used for modeling), not dimension level.
 */

import { describe, it, expect } from "vitest";
import { buildProphetBlockForGcView, buildProphetBlockForInsurerSummary } from "../prophet_summary.js";
import type { ProphetSnapshotV1 } from "@pact/prophet";

const WILSON_PLACEHOLDER = { lower: 0, upper: 1 };

/** Minimal context result shape for fixture. */
function ctx(
  context_level_used: number,
  context_key_used: string,
  overrides: Partial<{ probability_vector: Record<string, number>; confidence: number; explanation: { backoff_reason?: string; data_sufficiency: string } }> = {}
) {
  return {
    context_level_used,
    context_key_used,
    sample_size_used: 10,
    probability_vector: { SUCCESS: 0.8, POLICY_ABORT: 0.1, TIMEOUT: 0.05, DISPUTE: 0.03, COUNTERPARTY_FAULT: 0.02 },
    confidence: 0.9,
    confidence_interval: {
      SUCCESS: WILSON_PLACEHOLDER,
      POLICY_ABORT: WILSON_PLACEHOLDER,
      TIMEOUT: WILSON_PLACEHOLDER,
      DISPUTE: WILSON_PLACEHOLDER,
      COUNTERPARTY_FAULT: WILSON_PLACEHOLDER,
    },
    stability_score: 0.95,
    drift_flag: false,
    drift_magnitude: 0,
    explanation: { data_sufficiency: "ok" },
    ...overrides,
  };
}

describe("prophet_summary", () => {
  describe("backoff_usage_summary counts context_level_used", () => {
    it("counts each context by context_level_used (level actually used for modeling), including backoff to L3", () => {
      // Fixture: one context at L4, one that backed off to L3 (insufficient samples at L4), one L0 global.
      const snapshot: ProphetSnapshotV1 = {
        schema_version: "prophet_snapshot_v1",
        prophet_spec_version: "prophet_v1",
        constitution_version: "constitution/1.0",
        subject_id: "test-subject",
        generated_from: [],
        contexts: [
          ctx(4, "L4|counterparty_class=buyer|settlement_mode=stripe|sla_tier=T1|transaction_type=generic|value_tier=small"),
          ctx(3, "L3|settlement_mode=stripe|sla_tier=T1|transaction_type=generic|value_tier=small", {
            explanation: { backoff_reason: "Insufficient samples at L4", data_sufficiency: "Used L3" },
          }),
          ctx(0, "L0|global"),
        ],
      };

      const block = buildProphetBlockForGcView(snapshot);

      expect(block.backoff_usage_summary["0"]).toBe(1);
      expect(block.backoff_usage_summary["1"]).toBe(0);
      expect(block.backoff_usage_summary["2"]).toBe(0);
      expect(block.backoff_usage_summary["3"]).toBe(1); // backed off to L3
      expect(block.backoff_usage_summary["4"]).toBe(1);
      expect(block.context_count).toBe(3);
      expect(block.max_level_available).toBe(4);
    });

    it("insurer block has same backoff_usage_summary and rounded estimates", () => {
      const snapshot: ProphetSnapshotV1 = {
        schema_version: "prophet_snapshot_v1",
        prophet_spec_version: "prophet_v1",
        constitution_version: "constitution/1.0",
        subject_id: "test",
        generated_from: [],
        contexts: [
          ctx(3, "L3|settlement_mode=stripe|sla_tier=T1|transaction_type=generic|value_tier=medium"),
          ctx(0, "L0|global"),
        ],
      };

      const block = buildProphetBlockForInsurerSummary(snapshot);

      expect(block.backoff_usage_summary["3"]).toBe(1);
      expect(block.backoff_usage_summary["0"]).toBe(1);
      expect(block.estimate_method).toBe("value_tier_weighted_average");
      const round6 = (x: number) => Math.round(x * 1e6) / 1e6;
      expect(block.overall_success_rate_estimate).toBe(round6(block.overall_success_rate_estimate));
      expect(block.overall_confidence_estimate).toBe(round6(block.overall_confidence_estimate));
    });
  });
});
