/**
 * Prophet types (Constitution Appendix P).
 * All enums are exhaustive and frozen; no extensions without version bump.
 */

/** §2.1 transaction_type – frozen enum. */
export type TransactionType = "art.acquisition" | "api.procurement" | "generic";

/** §2.2 settlement_mode – frozen enum. */
export type SettlementMode = "boundary" | "stripe" | "escrow" | "unknown";

/** §2.3 SLA_tier – frozen enum. */
export type SLATier = "T1" | "T2" | "T3";

/** §2.4 value_tier – frozen enum. */
export type ValueTier =
  | "micro"
  | "small"
  | "medium"
  | "large"
  | "enterprise"
  | "unknown";

/** §2.5 counterparty_class – frozen enum. */
export type CounterpartyClass = "buyer" | "provider" | "other" | "unknown";

/** §3 Actuarial outcome taxonomy – frozen enum. */
export type ActuarialOutcome =
  | "SUCCESS"
  | "POLICY_ABORT"
  | "TIMEOUT"
  | "DISPUTE"
  | "COUNTERPARTY_FAULT";

/** §5 Backoff level (4 = full context → 0 = global). */
export type BackoffLevel = 0 | 1 | 2 | 3 | 4;

/** Context key for a backoff level: stable string encoding (canonical dimension order). */
export interface ContextKey {
  level: BackoffLevel;
  /** Stable encoding e.g. "L4|counterparty_class=buyer|settlement_mode=stripe|...". */
  key: string;
}

/** Time-series bucket: period key (e.g. "2024-01" or "2024-01-01" for week start) and counts. */
export interface TimeSeriesBucket {
  period_key: string;
  counts: OutcomeCounts;
}

/** Aggregated bucket for one context key (level + dimensions). No probabilities. */
export interface ContextBucket {
  context_level: BackoffLevel;
  context_key: string;
  sample_size: number;
  counts: OutcomeCounts;
  /** Recency-weighted counts when aggregation used reference_time_ms (§6.3). */
  weighted_counts?: OutcomeCounts;
  /** Weekly counts: period_key = UTC Monday "YYYY-MM-DD". */
  time_series_week: Record<string, OutcomeCounts>;
  /** Monthly counts: period_key = "YYYY-MM". */
  time_series_month: Record<string, OutcomeCounts>;
}

/** Probability vector (posterior rates) per outcome – sums to 1. */
export type ProbabilityVector = OutcomeCounts;

/** Confidence interval per outcome (Wilson §6.5). */
export type ConfidenceIntervalPerOutcome = Record<keyof OutcomeCounts, WilsonInterval>;

/** Data sufficiency flag from sample size only (§6 Appendix P). Deterministic, frozen. */
export type DataSufficiencyFlag = "LOW" | "MEDIUM" | "HIGH";

/** Result of actuarial evaluation for a context (§6 Appendix P). */
export interface ProphetContextResult {
  context_level_used: BackoffLevel;
  context_key_used: string;
  sample_size_used: number;
  probability_vector: ProbabilityVector;
  confidence: number;
  confidence_interval: ConfidenceIntervalPerOutcome;
  stability_score: number;
  drift_flag: boolean;
  drift_magnitude: number;
  /** Derived from sample_size_used: below L1 → LOW, below L3 → MEDIUM, else HIGH. */
  data_sufficiency: DataSufficiencyFlag;
  explanation: {
    backoff_reason?: string;
    data_sufficiency: string;
  };
}

/** Dimension context for one transcript (all dimensions resolved). */
export interface ProphetContext {
  transaction_type: TransactionType;
  settlement_mode: SettlementMode;
  sla_tier: SLATier;
  value_tier: ValueTier;
  counterparty_class: CounterpartyClass;
}

/** Single transcript classified: outcome + context. */
export interface ClassifiedTranscript {
  transcript_id: string;
  outcome: ActuarialOutcome;
  context: ProphetContext;
  /** Unix ms (for recency decay). */
  timestamp_ms: number;
}

/** Dimension key for aggregation (sorted key order for determinism). */
export type DimensionKey = Record<string, string>;

/** Outcome counts per dimension bucket (for aggregation). */
export interface OutcomeCounts {
  SUCCESS: number;
  POLICY_ABORT: number;
  TIMEOUT: number;
  DISPUTE: number;
  COUNTERPARTY_FAULT: number;
}

/** Wilson interval [lower, upper] for a proportion. */
export interface WilsonInterval {
  lower: number;
  upper: number;
}

/** Prophet snapshot artifact (deterministic, version-bound). */
export interface ProphetSnapshot {
  version: string;
  prophet_spec_version: string;
  constitution_appendix_version: string;
  generated_at_ms: number;
  agent_id: string;
  /** Per-level or per-bucket aggregates (structure TBD; keys sorted). */
  aggregates: Record<string, unknown>;
}

/** prophet_snapshot_v1: per-agent snapshot over all observed contexts (§6 Appendix P). */
export interface ProphetSnapshotV1 {
  schema_version: "prophet_snapshot_v1";
  prophet_spec_version: string;
  constitution_version: string;
  subject_id: string;
  /** Hashes of source transcripts/packs (e.g. transcript_hash or pack hashes). */
  generated_from: string[];
  /** Deterministic order: by context_key_used then context_level_used. */
  contexts: ProphetContextResult[];
}

/** Fault attribution for the agent being scored (§4.5, DBL-relative). */
export type FaultAttribution =
  | "SELF_FAULT"
  | "COUNTERPARTY_FAULT"
  | "NO_FAULT"
  | "INDETERMINATE";

/**
 * Normalized outcome record: one row per (transcript, agent) for actuarial use.
 * All fields from transcript/judgment/outcome events only; no Date.now().
 */
export interface NormalizedOutcomeRecord {
  agent_subject_id: string;
  counterparty_subject_id: string;
  transaction_type: TransactionType;
  settlement_mode: SettlementMode;
  sla_tier: SLATier;
  value_tier: ValueTier;
  counterparty_class: CounterpartyClass;
  /** Deterministic timestamp: failure_event.timestamp ?? last_round.timestamp_ms ?? created_at_ms. */
  occurred_at: number;
  actuarial_outcome_category: ActuarialOutcome;
  fault_attribution: FaultAttribution;
  /** Sorted list of round hashes + judgment evidenceRefs for audit. */
  evidence_refs: string[];
  constitution_version: string;
  prophet_spec_version: string;
}
