/**
 * Minimal Prophet summary for derived summaries (gc_view, insurer_summary).
 * Derived only from prophet_snapshot_v1.json; deterministic; no I/O.
 */

import type { ProphetSnapshotV1 } from "@pact/prophet";
import {
  VALUE_WEIGHT_UNKNOWN,
  VALUE_WEIGHT_MICRO,
  VALUE_WEIGHT_SMALL,
  VALUE_WEIGHT_MEDIUM,
  VALUE_WEIGHT_LARGE,
  VALUE_WEIGHT_ENTERPRISE,
} from "@pact/prophet";

/** Round to 6 decimal places deterministically (no locale). */
function roundTo6(x: number): number {
  return Math.round(x * 1e6) / 1e6;
}

export interface ProphetBlockForGcView {
  present: true;
  prophet_spec_version: string;
  context_count: number;
  max_level_available: number;
  backoff_usage_summary: Record<string, number>;
  drift_warning_present: boolean;
}

export interface ProphetBlockForInsurerSummary extends ProphetBlockForGcView {
  estimate_method: "value_tier_weighted_average";
  overall_success_rate_estimate: number;
  overall_confidence_estimate: number;
}

const VALUE_WEIGHT_BY_TIER: Record<string, number> = {
  unknown: VALUE_WEIGHT_UNKNOWN,
  micro: VALUE_WEIGHT_MICRO,
  small: VALUE_WEIGHT_SMALL,
  medium: VALUE_WEIGHT_MEDIUM,
  large: VALUE_WEIGHT_LARGE,
  enterprise: VALUE_WEIGHT_ENTERPRISE,
};

function parseValueTierFromContextKey(contextKeyUsed: string): string {
  const m = contextKeyUsed.match(/value_tier=(\w+)/);
  return m ? m[1].toLowerCase() : "unknown";
}

function getValueWeight(valueTier: string): number {
  return VALUE_WEIGHT_BY_TIER[valueTier] ?? VALUE_WEIGHT_UNKNOWN;
}

/**
 * Build minimal prophet block for gc_view. Only call when snapshot exists.
 */
export function buildProphetBlockForGcView(snapshot: ProphetSnapshotV1): ProphetBlockForGcView {
  const contexts = snapshot.contexts ?? [];
  // Count by context_level_used (level actually used for modeling), not by context_key_used prefix.
  // When a context backs off (e.g. L4 → L3), context_level_used is the backed-off level.
  const backoff_usage_summary: Record<string, number> = { "0": 0, "1": 0, "2": 0, "3": 0, "4": 0 };
  let max_level_available = 0;
  let drift_warning_present = false;

  for (const ctx of contexts) {
    const level = ctx.context_level_used ?? 0;
    const key = String(level);
    backoff_usage_summary[key] = (backoff_usage_summary[key] ?? 0) + 1;
    if (level > max_level_available) max_level_available = level;
    if (ctx.drift_flag === true) drift_warning_present = true;
  }

  return {
    present: true,
    prophet_spec_version: snapshot.prophet_spec_version ?? "",
    context_count: contexts.length,
    max_level_available,
    backoff_usage_summary,
    drift_warning_present,
  };
}

/**
 * Build prophet block for insurer_summary (includes weighted overall_success_rate_estimate and overall_confidence_estimate).
 */
export function buildProphetBlockForInsurerSummary(
  snapshot: ProphetSnapshotV1
): ProphetBlockForInsurerSummary {
  const base = buildProphetBlockForGcView(snapshot);
  const contexts = snapshot.contexts ?? [];
  if (contexts.length === 0) {
    return {
      ...base,
      estimate_method: "value_tier_weighted_average" as const,
      overall_success_rate_estimate: 0,
      overall_confidence_estimate: 0,
    };
  }

  let weightedSuccessSum = 0;
  let weightedConfidenceSum = 0;
  let totalWeight = 0;

  for (const ctx of contexts) {
    const w = getValueWeight(parseValueTierFromContextKey(ctx.context_key_used ?? ""));
    const successRate = Number((ctx.probability_vector as unknown as Record<string, number>)?.SUCCESS ?? 0) || 0;
    const confidence = Number(ctx.confidence ?? 0) || 0;
    weightedSuccessSum += w * successRate;
    weightedConfidenceSum += w * confidence;
    totalWeight += w;
  }

  const total = totalWeight > 0 ? totalWeight : 1;
  return {
    ...base,
    estimate_method: "value_tier_weighted_average",
    overall_success_rate_estimate: roundTo6(weightedSuccessSum / total),
    overall_confidence_estimate: roundTo6(weightedConfidenceSum / total),
  };
}
