/**
 * Extract ProphetContext (dimensions) from transcript (§2 Appendix P).
 * Deterministic: stable ordering and enum mapping only.
 *
 * Also: ContextKey encoding, backoff chain, and aggregate(records) → Map<context_key, ContextBucket>
 * with time-series buckets (weekly/monthly, UTC, deterministic boundaries).
 */

import type {
  ActuarialOutcome,
  BackoffLevel,
  ContextBucket,
  ContextKey,
  NormalizedOutcomeRecord,
  OutcomeCounts,
  ProphetContext,
  TransactionType,
  SettlementMode,
  SLATier,
  ValueTier,
  CounterpartyClass,
} from "./types.js";
import { recencyWeight } from "./version.js";
import {
  VALUE_TIER_THRESHOLD_MICRO_MAX,
  VALUE_TIER_THRESHOLD_SMALL_MAX,
  VALUE_TIER_THRESHOLD_MEDIUM_MAX,
  VALUE_TIER_THRESHOLD_LARGE_MAX,
} from "./version.js";

/** Canonical dimension key order (alphabetical) for stable encoding. */
const DIMENSION_KEYS_ORDER = [
  "counterparty_class",
  "settlement_mode",
  "sla_tier",
  "transaction_type",
  "value_tier",
] as const;

/** Dimensions included per level (§5 Appendix P). */
const DIMENSIONS_BY_LEVEL: Record<BackoffLevel, readonly string[]> = {
  4: ["counterparty_class", "settlement_mode", "sla_tier", "transaction_type", "value_tier"],
  3: ["settlement_mode", "sla_tier", "transaction_type", "value_tier"],
  2: ["settlement_mode", "sla_tier", "transaction_type"],
  1: ["transaction_type"],
  0: [],
};

/**
 * Stable JSON stringify (keys sorted). Use for deterministic serialization.
 * Replicates behavior of verifier's stableCanonicalize for objects; no @pact/verifier dependency.
 */
export function stableStringify(obj: unknown): string {
  if (obj === null || obj === undefined) return "null";
  if (typeof obj === "string" || typeof obj === "number" || typeof obj === "boolean")
    return JSON.stringify(obj);
  if (Array.isArray(obj)) {
    const items = obj.map((item) => stableStringify(item));
    return `[${items.join(",")}]`;
  }
  if (typeof obj === "object") {
    const keys = Object.keys(obj as Record<string, unknown>).sort();
    const pairs = keys.map((key) => {
      const value = (obj as Record<string, unknown>)[key];
      return `${JSON.stringify(key)}:${stableStringify(value)}`;
    });
    return `{${pairs.join(",")}}`;
  }
  return JSON.stringify(obj);
}

/** Minimal transcript-like for context extraction (no verifier dependency). */
export interface TranscriptForContext {
  intent_type?: string;
  metadata?: { audit_tier?: string };
  rounds?: Array<{
    round_type?: string;
    content_summary?: { price?: number; settlement_rail?: string | null };
    signature?: { signer_public_key_b58?: string };
    public_key_b58?: string;
  }>;
}

/**
 * Resolve transaction_type from intent_type (§2.1).
 */
export function getTransactionType(intentType?: string): TransactionType {
  if (intentType === "art.acquisition") return "art.acquisition";
  if (intentType === "api.procurement") return "api.procurement";
  return "generic";
}

/**
 * Resolve settlement_mode from transcript (§2.2).
 * Uses last ACCEPT round content_summary.settlement_rail; else unknown.
 */
export function getSettlementMode(transcript?: TranscriptForContext): SettlementMode {
  const rounds = transcript?.rounds ?? [];
  for (let i = rounds.length - 1; i >= 0; i--) {
    const r = rounds[i];
    if (r?.round_type !== "ACCEPT" || !r?.content_summary) continue;
    const rail = r.content_summary.settlement_rail;
    if (rail == null || rail === "") return "unknown";
    const s = String(rail).toLowerCase();
    if (s === "stripe") return "stripe";
    if (s === "escrow" || s === "evm_escrow") return "escrow";
    if (s === "boundary") return "boundary";
    return "unknown";
  }
  return "unknown";
}

/**
 * Resolve SLA_tier from metadata (§2.3).
 */
export function getSLATier(transcript?: TranscriptForContext): SLATier {
  const tier = transcript?.metadata?.audit_tier;
  if (tier === "T2" || tier === "T3") return tier;
  return "T1";
}

/**
 * Resolve value_tier from price in transcript (§2.4).
 */
export function getValueTier(transcript?: TranscriptForContext): ValueTier {
  let price: number | undefined;
  const rounds = transcript?.rounds ?? [];
  for (let i = rounds.length - 1; i >= 0; i--) {
    const r = rounds[i];
    if (r?.round_type === "ACCEPT" && typeof r?.content_summary?.price === "number") {
      price = r.content_summary.price;
      break;
    }
  }
  if (price == null || price < 0 || !Number.isFinite(price)) {
    return "unknown";
  }
  if (price < VALUE_TIER_THRESHOLD_MICRO_MAX) return "micro";
  if (price < VALUE_TIER_THRESHOLD_SMALL_MAX) return "small";
  if (price < VALUE_TIER_THRESHOLD_MEDIUM_MAX) return "medium";
  if (price < VALUE_TIER_THRESHOLD_LARGE_MAX) return "large";
  return "enterprise";
}

/**
 * Resolve counterparty_class for a given signer (§2.5).
 */
export function getCounterpartyClass(
  transcript: TranscriptForContext,
  signerPublicKeyB58: string
): CounterpartyClass {
  const rounds = transcript.rounds ?? [];
  let buyerKey: string | null = null;
  let providerKey: string | null = null;

  for (const r of rounds) {
    const pk = r?.signature?.signer_public_key_b58 ?? r?.public_key_b58 ?? null;
    if (!pk) continue;
    if (r?.round_type === "INTENT") {
      buyerKey = pk;
    } else if (
      (r?.round_type === "ASK" || r?.round_type === "COUNTER" || r?.round_type === "ACCEPT") &&
      pk !== buyerKey &&
      providerKey == null
    ) {
      providerKey = pk;
    }
  }

  if (signerPublicKeyB58 === buyerKey) return "buyer";
  if (signerPublicKeyB58 === providerKey) return "provider";
  if (buyerKey !== null || providerKey !== null) return "other";
  return "unknown";
}

/**
 * Build full ProphetContext for a transcript and agent (deterministic).
 */
export function extractContext(
  transcript: TranscriptForContext,
  signerPublicKeyB58: string
): ProphetContext {
  return {
    counterparty_class: getCounterpartyClass(transcript, signerPublicKeyB58),
    settlement_mode: getSettlementMode(transcript),
    sla_tier: getSLATier(transcript),
    transaction_type: getTransactionType(transcript.intent_type),
    value_tier: getValueTier(transcript),
  };
}

/**
 * Build a stable dimension key object for aggregation (sorted keys).
 */
export function contextToDimensionKey(ctx: ProphetContext): Record<string, string> {
  const out: Record<string, string> = {
    counterparty_class: ctx.counterparty_class,
    settlement_mode: ctx.settlement_mode,
    sla_tier: ctx.sla_tier,
    transaction_type: ctx.transaction_type,
    value_tier: ctx.value_tier,
  };
  return sortKeys(out);
}

/** Sort object keys for deterministic iteration (Appendix P: stable ordering). */
export function sortKeys<T extends Record<string, unknown>>(obj: T): T {
  const keys = Object.keys(obj).sort();
  const result: Record<string, unknown> = {};
  for (const k of keys) {
    result[k] = obj[k];
  }
  return result as T;
}

// ---------------------------------------------------------------------------
// ContextKey encoding (Level 4/3/2/1/0) and backoff chain
// ---------------------------------------------------------------------------

/** Build dimension object from record for a given level (subset of dimensions). */
function getDimensionsForLevel(record: NormalizedOutcomeRecord, level: BackoffLevel): Record<string, string> {
  const dims: Record<string, string> = {};
  const keys = DIMENSIONS_BY_LEVEL[level];
  for (const k of keys) {
    if (k === "transaction_type") dims[k] = record.transaction_type;
    else if (k === "settlement_mode") dims[k] = record.settlement_mode;
    else if (k === "sla_tier") dims[k] = record.sla_tier;
    else if (k === "value_tier") dims[k] = record.value_tier;
    else if (k === "counterparty_class") dims[k] = record.counterparty_class;
  }
  return dims;
}

/**
 * Encode context key as stable string: "L{level}|k1=v1|k2=v2" with keys in canonical order.
 * Level 0: "L0|global".
 */
export function encodeContextKeyString(level: BackoffLevel, dimensions: Record<string, string>): string {
  if (level === 0) return "L0|global";
  const keys = DIMENSION_KEYS_ORDER.filter((k) => dimensions[k] != null);
  const parts = keys.map((k) => `${k}=${dimensions[k]}`);
  return `L${level}|${parts.join("|")}`;
}

/**
 * Build ContextKey for a record at the given backoff level.
 */
export function buildContextKey(record: NormalizedOutcomeRecord, level: BackoffLevel): ContextKey {
  const dims = getDimensionsForLevel(record, level);
  const key = encodeContextKeyString(level, dims);
  return { level, key };
}

/**
 * Return fallback chain for a context key: [self, parent, ..., L0].
 * Input key must be of form "L{n}|..." or "L0|global". Produces L(n), L(n-1), ..., L0.
 */
export function getFallbackChain(contextKey: string): string[] {
  const match = contextKey.match(/^L(\d)\|/);
  const startLevel = match ? parseInt(match[1], 10) : 0;
  const chain: string[] = [];
  const dims = parseContextKeyString(contextKey);
  for (let L = startLevel; L >= 0; L--) {
    const sub: Record<string, string> = {};
    const keys = DIMENSIONS_BY_LEVEL[L as BackoffLevel];
    for (const k of keys) {
      if (dims[k] != null) sub[k] = dims[k];
    }
    chain.push(encodeContextKeyString(L as BackoffLevel, sub));
  }
  return chain;
}

/** Parse "L4|k1=v1|k2=v2" into { k1: v1, k2: v2 }. Level 0 returns {}. */
function parseContextKeyString(key: string): Record<string, string> {
  if (key === "L0|global") return {};
  const parts = key.split("|");
  const out: Record<string, string> = {};
  for (let i = 1; i < parts.length; i++) {
    const eq = parts[i].indexOf("=");
    if (eq >= 0) {
      const k = parts[i].slice(0, eq);
      const v = parts[i].slice(eq + 1);
      out[k] = v;
    }
  }
  return out;
}

// ---------------------------------------------------------------------------
// Time-series bucket boundaries (UTC, deterministic)
// ---------------------------------------------------------------------------

/** UTC month key "YYYY-MM" from occurred_at_ms. */
export function getMonthBucketKey(occurred_at_ms: number): string {
  const d = new Date(occurred_at_ms);
  const y = d.getUTCFullYear();
  const m = d.getUTCMonth() + 1;
  return `${y}-${String(m).padStart(2, "0")}`;
}

/** UTC week key "YYYY-MM-DD" (Monday of week). Deterministic. */
export function getWeekBucketKey(occurred_at_ms: number): string {
  const d = new Date(occurred_at_ms);
  const day = d.getUTCDay();
  const diff = day === 0 ? 6 : day - 1;
  const monday = new Date(d);
  monday.setUTCDate(d.getUTCDate() - diff);
  monday.setUTCHours(0, 0, 0, 0);
  const y = monday.getUTCFullYear();
  const m = monday.getUTCMonth() + 1;
  const dayOfMonth = monday.getUTCDate();
  return `${y}-${String(m).padStart(2, "0")}-${String(dayOfMonth).padStart(2, "0")}`;
}

// ---------------------------------------------------------------------------
// Outcome counts (mutable accumulator)
// ---------------------------------------------------------------------------

function emptyOutcomeCounts(): OutcomeCounts {
  return {
    COUNTERPARTY_FAULT: 0,
    DISPUTE: 0,
    POLICY_ABORT: 0,
    SUCCESS: 0,
    TIMEOUT: 0,
  };
}

function addToCounts(counts: OutcomeCounts, outcome: ActuarialOutcome): void {
  counts[outcome]++;
}

function addWeightToCounts(counts: OutcomeCounts, outcome: ActuarialOutcome, weight: number): void {
  counts[outcome] += weight;
}

// ---------------------------------------------------------------------------
// Aggregate: records → Map<context_key, ContextBucket>
// ---------------------------------------------------------------------------

/**
 * Aggregate NormalizedOutcomeRecord[] into buckets per context key (all levels).
 * Returns Map keyed by stable context_key string (sorted iteration not guaranteed by Map;
 * callers should sort keys when serializing). Time-series use weekly and monthly UTC boundaries.
 */
export function aggregate(records: NormalizedOutcomeRecord[]): Map<string, ContextBucket> {
  const map = new Map<string, ContextBucket>();

  const referenceTimeMs =
    records.length > 0 ? Math.max(...records.map((r) => r.occurred_at), 0) : 0;

  function getOrCreateBucket(key: string, level: BackoffLevel): ContextBucket {
    let b = map.get(key);
    if (!b) {
      b = {
        context_level: level,
        context_key: key,
        sample_size: 0,
        counts: emptyOutcomeCounts(),
        weighted_counts: emptyOutcomeCounts(),
        time_series_week: {},
        time_series_month: {},
      };
      map.set(key, b);
    }
    return b;
  }

  const levels: BackoffLevel[] = [4, 3, 2, 1, 0];
  for (const record of records) {
    const outcome = record.actuarial_outcome_category;
    const weekKey = getWeekBucketKey(record.occurred_at);
    const monthKey = getMonthBucketKey(record.occurred_at);
    const weight = recencyWeight(referenceTimeMs - record.occurred_at);

    for (const level of levels) {
      const { key } = buildContextKey(record, level);
      const bucket = getOrCreateBucket(key, level);
      bucket.sample_size++;
      addToCounts(bucket.counts, outcome);
      addWeightToCounts(bucket.weighted_counts!, outcome, weight);

      if (!bucket.time_series_week[weekKey]) {
        bucket.time_series_week[weekKey] = emptyOutcomeCounts();
      }
      addToCounts(bucket.time_series_week[weekKey], outcome);

      if (!bucket.time_series_month[monthKey]) {
        bucket.time_series_month[monthKey] = emptyOutcomeCounts();
      }
      addToCounts(bucket.time_series_month[monthKey], outcome);
    }
  }

  return map;
}

/**
 * Return aggregate map as object with sorted keys (for stable JSON serialization).
 */
export function aggregateToSortedObject(records: NormalizedOutcomeRecord[]): Record<string, ContextBucket> {
  const map = aggregate(records);
  const keys = Array.from(map.keys()).sort();
  const out: Record<string, ContextBucket> = {};
  for (const k of keys) {
    out[k] = map.get(k)!;
  }
  return out;
}
