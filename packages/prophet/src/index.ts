/**
 * @pact/prophet
 *
 * Pact Prophet – Actuarial specification and outcome aggregation (Constitution Appendix P).
 * No runtime config; all parameters from version.ts (frozen constants).
 */

export type {
  ActuarialOutcome,
  BackoffLevel,
  ClassifiedTranscript,
  ConfidenceIntervalPerOutcome,
  ContextBucket,
  ContextKey,
  CounterpartyClass,
  DataSufficiencyFlag,
  DimensionKey,
  FaultAttribution,
  NormalizedOutcomeRecord,
  OutcomeCounts,
  ProbabilityVector,
  ProphetContext,
  ProphetContextResult,
  ProphetSnapshot,
  ProphetSnapshotV1,
  SettlementMode,
  SLATier,
  TimeSeriesBucket,
  TransactionType,
  ValueTier,
  WilsonInterval,
} from "./types.js";

export {
  extractNormalizedOutcome,
  extractNormalizedOutcomesFromTranscriptBundle,
  extractOutcome,
  parseOutcomeEventsFromBundle,
  type JudgmentLike,
  type OutcomeEventsLike,
  type TranscriptBundleLike,
  type TranscriptLike,
} from "./outcome_extractor.js";

export {
  aggregate,
  aggregateToSortedObject,
  buildContextKey,
  encodeContextKeyString,
  getFallbackChain,
  getMonthBucketKey,
  getWeekBucketKey,
  stableStringify,
  contextToDimensionKey,
  extractContext,
  getCounterpartyClass,
  getSLATier,
  getSettlementMode,
  getTransactionType,
  getValueTier,
  sortKeys,
  type TranscriptForContext,
} from "./context_aggregator.js";

export {
  computeProphetContextResult,
  dataSufficiencyFlag,
  levelHasEnoughSamples,
  MIN_SAMPLES_BY_LEVEL,
  OUTCOME_PRIORS,
  posteriorRate,
  recencyWeight,
  wilsonInterval,
} from "./actuarial.js";

export {
  mergeNormalizedOutcomeRecordsForSubject,
} from "./merge_records.js";

export {
  buildProphetSnapshotV1,
  buildSnapshot,
  canonicalSnapshotString,
  computeSnapshotHash,
  prophetSnapshotV1ToJson,
  signSnapshot,
  snapshotToJson,
  type BuildProphetSnapshotV1Params,
  type SignSnapshotFn,
} from "./snapshot.js";

export {
  CONSTITUTION_APPENDIX_P_VERSION,
  CONSTITUTION_REQUIRED_VERSION,
  DRIFT_MIN_BASELINE_SAMPLES,
  DRIFT_THRESHOLD_RATE_DELTA,
  DRIFT_WINDOW_MS,
  NUMERIC_TOLERANCE,
  PRIOR_COUNTERPARTY_FAULT,
  PRIOR_DISPUTE,
  PRIOR_POLICY_ABORT,
  PRIOR_SUCCESS,
  PRIOR_TIMEOUT,
  PRIOR_TOTAL,
  PROPHET_SPEC_VERSION,
  RECENCY_DECAY_LAMBDA_DAILY,
  SEVERITY_WEIGHT_COUNTERPARTY_FAULT,
  SEVERITY_WEIGHT_DISPUTE,
  SEVERITY_WEIGHT_POLICY_ABORT,
  SEVERITY_WEIGHT_SUCCESS,
  SEVERITY_WEIGHT_TIMEOUT,
  VALUE_TIER_THRESHOLD_LARGE_MAX,
  VALUE_TIER_THRESHOLD_MEDIUM_MAX,
  VALUE_TIER_THRESHOLD_MICRO_MAX,
  VALUE_TIER_THRESHOLD_SMALL_MAX,
  VALUE_WEIGHT_ENTERPRISE,
  VALUE_WEIGHT_LARGE,
  VALUE_WEIGHT_MEDIUM,
  VALUE_WEIGHT_MICRO,
  VALUE_WEIGHT_SMALL,
  VALUE_WEIGHT_UNKNOWN,
  WILSON_Z_95,
} from "./version.js";
