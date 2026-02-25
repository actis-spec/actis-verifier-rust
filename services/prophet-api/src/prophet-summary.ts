/**
 * Pact One–aligned Prophet summary from a prophet_snapshot_v1.
 * Insurer/GC credible: frozen, deterministic quality rules per context and snapshot.
 */

import type { ProphetSnapshotV1, ProphetContextResult } from "@pact/prophet";

/** Frozen thresholds (Pact One). Single source of truth; see docs/prophet/QUALITY_GATE_SPEC_v1.md. */
export const QUALITY_GATE_THRESHOLDS = {
  MIN_SAMPLE_SIZE_HIGH: 30,
  MIN_CONFIDENCE_LOW: 0.55,
  MIN_CONFIDENCE_HIGH: 0.75,
  MIN_CONTEXT_LEVEL_HIGH: 3,
  MIN_STABILITY_HIGH: 0.7,
} as const;

const MIN_SAMPLE_SIZE_HIGH = QUALITY_GATE_THRESHOLDS.MIN_SAMPLE_SIZE_HIGH;
const MIN_CONFIDENCE_LOW = QUALITY_GATE_THRESHOLDS.MIN_CONFIDENCE_LOW;
const MIN_CONFIDENCE_HIGH = QUALITY_GATE_THRESHOLDS.MIN_CONFIDENCE_HIGH;
const MIN_CONTEXT_LEVEL_HIGH = QUALITY_GATE_THRESHOLDS.MIN_CONTEXT_LEVEL_HIGH;
const MIN_STABILITY_HIGH = QUALITY_GATE_THRESHOLDS.MIN_STABILITY_HIGH;

export type SnapshotQuality = "HIGH" | "MEDIUM" | "LOW";

export type ProphetSummaryWarning = "TAMPER_NOT_OK" | "DRIFT_PRESENT" | "LOW_QUALITY";

/** Deterministic gates for "why not HIGH" (underwriting defensibility). No knobs. */
export interface QualityGate {
  passed: string[];
  failed: string[];
}

export interface ProphetSummaryV1 {
  schema: "pact.prophet_summary.v1";
  snapshot_quality: SnapshotQuality;
  context_quality?: SnapshotQuality;
  top_contexts: Array<{
    context_key_used: string;
    sample_size_used: number;
    confidence: number;
    context_quality: SnapshotQuality;
    context_level_used: number;
    stability_score: number;
    data_sufficiency?: "LOW" | "MEDIUM" | "HIGH";
    drift_flag?: boolean;
  }>;
  quality_gate: QualityGate;
  warnings: ProphetSummaryWarning[];
  explanation: string;
}

/**
 * Per-context quality (frozen, deterministic).
 * - LOW if sample_size_used < 30 OR confidence < 0.55 OR (data_sufficiency exists and != "HIGH")
 * - HIGH if context_level_used >= 3 AND stability_score >= 0.7 AND confidence >= 0.75 AND drift_flag=false
 * - Else MEDIUM
 */
function computeContextQuality(c: ProphetContextResult): SnapshotQuality {
  const sample = c.sample_size_used ?? 0;
  const confidence = Number(c.confidence) ?? 0;
  const dataSuff = (c as Record<string, unknown>).data_sufficiency;
  if (sample < MIN_SAMPLE_SIZE_HIGH || confidence < MIN_CONFIDENCE_LOW) return "LOW";
  if (typeof dataSuff === "string" && dataSuff !== "HIGH") return "LOW";

  const level = (c as Record<string, unknown>).context_level_used;
  const stability = (c as Record<string, unknown>).stability_score;
  const drift = c.drift_flag === true;
  if (
    typeof level === "number" &&
    level >= MIN_CONTEXT_LEVEL_HIGH &&
    typeof stability === "number" &&
    stability >= MIN_STABILITY_HIGH &&
    confidence >= MIN_CONFIDENCE_HIGH &&
    !drift
  ) {
    return "HIGH";
  }
  return "MEDIUM";
}

/**
 * Snapshot quality (frozen, deterministic).
 * - No contexts => LOW
 * - If any top_context is LOW => cap at MEDIUM (cannot be HIGH)
 * - If all top_contexts are HIGH and no drift => HIGH
 * - Else MEDIUM
 * - If drift_flag true anywhere => downgrade one tier (HIGH->MEDIUM, MEDIUM->LOW)
 */
export function computeSnapshotQuality(
  snapshot: ProphetSnapshotV1,
  contextQualities: SnapshotQuality[],
  hasDrift: boolean
): SnapshotQuality {
  if (contextQualities.length === 0) return "LOW";

  let quality: SnapshotQuality;
  if (contextQualities.some((q) => q === "LOW")) {
    quality = "MEDIUM";
  } else if (contextQualities.every((q) => q === "HIGH") && !hasDrift) {
    quality = "HIGH";
  } else {
    quality = "MEDIUM";
  }

  if (hasDrift) {
    if (quality === "HIGH") quality = "MEDIUM";
    else if (quality === "MEDIUM") quality = "LOW";
  }
  return quality;
}

/**
 * Deterministic 2-paragraph explanation (Pact One aligned).
 */
function buildExplanation(snapshot: ProphetSnapshotV1, quality: SnapshotQuality, warnings: ProphetSummaryWarning[]): string {
  const contextCount = (snapshot.contexts ?? []).length;
  const p1 =
    `This Prophet snapshot was derived deterministically from the auditor pack (transcript, judgment, and outcome events). ` +
    `It contains ${contextCount} context(s) with outcome distributions and confidence. ` +
    `Same pack yields the same snapshot.`;
  const p2 =
    warnings.length > 0
      ? `Summary: quality=${quality}; warnings: ${warnings.join(", ")}. Review pack integrity and context drift when present.`
      : `Summary: quality=${quality}; no warnings. Snapshot is suitable for GC/underwriter use when integrity is OK.`;
  return `${p1} ${p2}`;
}

/**
 * Build pact.prophet_summary.v1 from snapshot and verifier integrity.
 */
export function buildProphetSummaryV1(
  snapshot: ProphetSnapshotV1,
  options: { integrityOk: boolean }
): ProphetSummaryV1 {
  const contexts = snapshot.contexts ?? [];
  const hasDrift = contexts.some((c) => c.drift_flag === true);

  // Deterministic sort: by context_key_used then context_level_used
  const sorted = [...contexts].sort((a, b) => {
    const keyCmp = (a.context_key_used ?? "").localeCompare(b.context_key_used ?? "");
    if (keyCmp !== 0) return keyCmp;
    return (a.context_level_used ?? 0) - (b.context_level_used ?? 0);
  });

  const topContexts = sorted.slice(0, 20);
  const contextQualities = topContexts.map(computeContextQuality);
  const snapshot_quality = computeSnapshotQuality(snapshot, contextQualities, hasDrift);
  const context_quality = snapshot_quality;

  const warnings: ProphetSummaryWarning[] = [];
  if (!options.integrityOk) warnings.push("TAMPER_NOT_OK");
  if (hasDrift) warnings.push("DRIFT_PRESENT");
  if (snapshot_quality === "LOW") warnings.push("LOW_QUALITY");

  const top_contexts = topContexts.map((c, i) => {
    const dataSuff = (c as Record<string, unknown>).data_sufficiency;
    const out: ProphetSummaryV1["top_contexts"][0] = {
      context_key_used: c.context_key_used ?? "",
      sample_size_used: c.sample_size_used ?? 0,
      confidence: Number(c.confidence) ?? 0,
      context_quality: contextQualities[i] ?? "MEDIUM",
      context_level_used: typeof c.context_level_used === "number" ? c.context_level_used : 0,
      stability_score: typeof c.stability_score === "number" ? c.stability_score : 0,
    };
    if (typeof dataSuff === "string" && (dataSuff === "LOW" || dataSuff === "MEDIUM" || dataSuff === "HIGH")) {
      out.data_sufficiency = dataSuff;
    }
    if (c.drift_flag === true) out.drift_flag = true;
    return out;
  });

  const noLowContext = !contextQualities.some((q) => q === "LOW");
  const allHighContext = contextQualities.length > 0 && contextQualities.every((q) => q === "HIGH");
  const noDrift = !hasDrift;
  const quality_gate: QualityGate = {
    passed: [],
    failed: [],
  };
  if (noLowContext) quality_gate.passed.push("no_low_context");
  else quality_gate.failed.push("no_low_context");
  if (allHighContext) quality_gate.passed.push("all_high_context");
  else quality_gate.failed.push("all_high_context");
  if (noDrift) quality_gate.passed.push("no_drift");
  else quality_gate.failed.push("no_drift");

  const explanation = buildExplanation(snapshot, snapshot_quality, warnings);

  return {
    schema: "pact.prophet_summary.v1",
    snapshot_quality,
    context_quality,
    top_contexts,
    quality_gate,
    warnings,
    explanation,
  };
}
