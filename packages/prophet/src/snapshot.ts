/**
 * Prophet snapshot v1: build prophet_snapshot_v1.json for an agent over all observed contexts.
 * Deterministic ordering; canonical hashing for evidence bundles. No runtime config.
 * Node crypto is lazy-loaded in computeSnapshotHash so this module can be loaded in browser
 * when only buildProphetSnapshotV1 / canonicalSnapshotString are used (verifier uses sha256Async there).
 */

import type {
  ContextBucket,
  NormalizedOutcomeRecord,
  ProphetContextResult,
  ProphetSnapshot,
  ProphetSnapshotV1,
} from "./types.js";
import { aggregate, buildContextKey, getFallbackChain } from "./context_aggregator.js";
import { stableStringify } from "./context_aggregator.js";
import { sortKeys } from "./context_aggregator.js";
import { computeProphetContextResult } from "./actuarial.js";
import {
  PROPHET_SPEC_VERSION,
  CONSTITUTION_APPENDIX_P_VERSION,
} from "./version.js";
import { CONSTITUTION_REQUIRED_VERSION } from "./version.js";

// ---------------------------------------------------------------------------
// Legacy ProphetSnapshot (prophet/0.0) – kept for compatibility
// ---------------------------------------------------------------------------

/**
 * Build a minimal Prophet snapshot (placeholder aggregates).
 * @deprecated Prefer buildProphetSnapshotV1 for prophet_snapshot_v1 schema.
 */
export function buildSnapshot(
  agentId: string,
  options?: {
    generated_at_ms?: number;
    aggregates?: Record<string, unknown>;
  }
): ProphetSnapshot {
  const generated_at_ms = options?.generated_at_ms ?? 0;
  const raw: ProphetSnapshot = {
    agent_id: agentId,
    constitution_appendix_version: CONSTITUTION_APPENDIX_P_VERSION,
    generated_at_ms,
    prophet_spec_version: PROPHET_SPEC_VERSION,
    version: "prophet/0.0",
    aggregates: options?.aggregates ?? {},
  };
  return {
    ...raw,
    aggregates: sortKeys(raw.aggregates as Record<string, unknown>),
  };
}

/**
 * Serialize legacy snapshot to JSON with sorted keys (deterministic).
 */
export function snapshotToJson(snapshot: ProphetSnapshot): string {
  const obj = {
    agent_id: snapshot.agent_id,
    constitution_appendix_version: snapshot.constitution_appendix_version,
    generated_at_ms: snapshot.generated_at_ms,
    prophet_spec_version: snapshot.prophet_spec_version,
    version: snapshot.version,
    aggregates: snapshot.aggregates,
  };
  return JSON.stringify(sortKeys(obj as unknown as Record<string, unknown>), null, 2);
}

// ---------------------------------------------------------------------------
// prophet_snapshot_v1
// ---------------------------------------------------------------------------

const SCHEMA_VERSION = "prophet_snapshot_v1";

export interface BuildProphetSnapshotV1Params {
  /** Agent (subject) for whom the snapshot is built. */
  subject_id: string;
  /** Normalized outcome records for this agent (and optionally peers for bucket sharing). */
  records: NormalizedOutcomeRecord[];
  /** Hashes of source transcripts/packs (e.g. transcript_hash). Deterministic order. */
  generated_from: string[];
  /** Constitution version (default from version.ts). */
  constitution_version?: string;
  /** Reference time for drift/recency (default: max occurred_at in records). */
  asOfMs?: number;
}

/**
 * Build prophet_snapshot_v1 for an agent over all observed contexts.
 * Includes all Level 4 contexts observed for the subject plus parent contexts for backoff transparency.
 * Deterministic: contexts sorted by context_key_used then context_level_used.
 */
export function buildProphetSnapshotV1(params: BuildProphetSnapshotV1Params): ProphetSnapshotV1 {
  const {
    subject_id,
    records,
    generated_from,
    constitution_version = CONSTITUTION_REQUIRED_VERSION,
    asOfMs: providedAsOf,
  } = params;

  const subjectRecords = records.filter((r) => r.agent_subject_id === subject_id);
  const asOfMs =
    providedAsOf ??
    (subjectRecords.length > 0 ? Math.max(...subjectRecords.map((r) => r.occurred_at), 0) : 0);

  const buckets = aggregate(subjectRecords);
  const bucketsByKey = new Map<string, ContextBucket>();
  for (const [k, v] of buckets) bucketsByKey.set(k, v);

  const resultByKey = new Map<string, ProphetContextResult>();

  const l4Keys = new Set<string>();
  for (const r of subjectRecords) {
    const { key } = buildContextKey(r, 4);
    l4Keys.add(key);
  }

  for (const l4Key of Array.from(l4Keys).sort()) {
    const chain = getFallbackChain(l4Key);
    for (const chainKey of chain) {
      const subChain = getFallbackChain(chainKey);
      const result = computeProphetContextResult(subChain, bucketsByKey, asOfMs);
      resultByKey.set(result.context_key_used, result);
    }
  }

  if (resultByKey.size === 0) {
    const priorOnly = computeProphetContextResult(
      ["L0|global"],
      bucketsByKey,
      asOfMs
    );
    resultByKey.set("L0|global", priorOnly);
  }

  const contexts = Array.from(resultByKey.values()).sort((a, b) => {
    const keyCmp = a.context_key_used.localeCompare(b.context_key_used);
    if (keyCmp !== 0) return keyCmp;
    return a.context_level_used - b.context_level_used;
  });

  return {
    schema_version: SCHEMA_VERSION,
    prophet_spec_version: PROPHET_SPEC_VERSION,
    constitution_version,
    subject_id,
    generated_from: [...generated_from].sort(),
    contexts,
  };
}

/**
 * Serialize prophet_snapshot_v1 to JSON with deterministic key order (stableStringify).
 */
export function prophetSnapshotV1ToJson(snapshot: ProphetSnapshotV1): string {
  return JSON.stringify(JSON.parse(stableStringify(snapshot)), null, 2);
}

/**
 * Canonical string for hashing (same strategy as Pact evidence bundles: sorted keys, deterministic JSON).
 */
export function canonicalSnapshotString(snapshot: ProphetSnapshotV1): string {
  return stableStringify(snapshot);
}

/**
 * Compute SHA-256 hash of the canonical snapshot representation (hex).
 * Uses same approach as verifier: canonical JSON then SHA-256.
 * Requires Node (node:crypto). For other runtimes (e.g. browser), use canonicalSnapshotString + custom hash.
 * Lazy-loads node:crypto so this file can be bundled for browser without triggering crypto externalization.
 */
export async function computeSnapshotHash(snapshot: ProphetSnapshotV1): Promise<string> {
  const canonical = canonicalSnapshotString(snapshot);
  const { createHash } = await import("node:crypto");
  const hash = createHash("sha256");
  hash.update(canonical, "utf8");
  return hash.digest("hex");
}

/**
 * Placeholder for signing the snapshot hash. Implement interface; no crypto unless existing infra exists.
 */
export interface SignSnapshotFn {
  (snapshotHashHex: string): Promise<string>;
}

/**
 * Placeholder: implement interface but does not perform signing.
 * Callers can replace with a real signer when signing infra is available.
 */
export async function signSnapshot(snapshotHashHex: string): Promise<string> {
  void snapshotHashHex;
  return "";
}
