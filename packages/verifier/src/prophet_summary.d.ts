/**
 * Minimal Prophet summary for derived summaries (gc_view, insurer_summary).
 * Derived only from prophet_snapshot_v1.json; deterministic; no I/O.
 */
import type { ProphetSnapshotV1 } from "@pact/prophet";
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
/**
 * Build minimal prophet block for gc_view. Only call when snapshot exists.
 */
export declare function buildProphetBlockForGcView(snapshot: ProphetSnapshotV1): ProphetBlockForGcView;
/**
 * Build prophet block for insurer_summary (includes weighted overall_success_rate_estimate and overall_confidence_estimate).
 */
export declare function buildProphetBlockForInsurerSummary(snapshot: ProphetSnapshotV1): ProphetBlockForInsurerSummary;
//# sourceMappingURL=prophet_summary.d.ts.map