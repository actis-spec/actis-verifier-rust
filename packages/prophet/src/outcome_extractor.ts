/**
 * Map Pact artifacts (transcript + judgment + outcome events) to NormalizedOutcomeRecord.
 * Pure, deterministic; no I/O, no Date.now(), no randomness.
 * Uses only data inside transcripts/judgment/outcome events (no @pact/verifier dependency).
 *
 * Schema refs: schemas/pact_transcript_v4.json, pact_outcome_event_v4.json,
 * docs/versions/v4/FAILURE_TAXONOMY.md, packages/verifier/src/dbl/blame_resolver_v1.ts (JudgmentArtifact).
 */

import type {
  ActuarialOutcome,
  FaultAttribution,
  NormalizedOutcomeRecord,
  CounterpartyClass,
} from "./types.js";
import {
  extractContext,
  getCounterpartyClass,
  type TranscriptForContext,
} from "./context_aggregator.js";
import {
  PROPHET_SPEC_VERSION,
  CONSTITUTION_REQUIRED_VERSION,
} from "./version.js";

// ---------------------------------------------------------------------------
// Input types (mirror existing schema / pack contents; no @pact deps)
// ---------------------------------------------------------------------------

/** Transcript shape: pact-transcript/4.0 (required + optional fields used here). */
export interface TranscriptLike {
  transcript_id?: string;
  transcript_version?: string;
  intent_type?: string;
  created_at_ms?: number;
  arbiter_decision_ref?: string | null;
  metadata?: { audit_tier?: string };
  rounds?: Array<{
    round_type?: string;
    round_number?: number;
    timestamp_ms?: number;
    round_hash?: string;
    message_hash?: string;
    previous_round_hash?: string;
    content_summary?: { price?: number; settlement_rail?: string | null };
    signature?: { signer_public_key_b58?: string };
    public_key_b58?: string;
  }>;
  failure_event?: {
    code?: string;
    stage?: string;
    fault_domain?: string;
    timestamp?: number;
    evidence_refs?: string[];
  };
}

/** DBL judgment shape: dbl/2.0 (camelCase from resolver; pack may have snake_case). */
export interface JudgmentLike {
  version?: string;
  dblDetermination?: string;
  failureCode?: string | null;
  evidenceRefs?: string[];
  evidence_refs?: string[];
  responsible_signer_pubkey?: string;
  requiredNextActor?: string;
  recommendation?: string;
  notes?: string;
}

/** Pack outcome_events.json shape (derived/outcome_events.json). Schema: pact_outcome_events_pack/1.0 or legacy outcome_events/1.0. */
export interface OutcomeEventsLike {
  schema_version?: string;
  version?: string;
  transcript_id?: string;
  events?: Array<{
    event_type?: string;
    type?: string;
    timestamp_ms?: number;
    at_ms?: number;
    ref?: string;
    transcript_id?: string;
    outcome_category?: string;
    failure_code?: string;
    evidence_refs?: string[];
    subject?: string;
    [k: string]: unknown;
  }>;
}

/** Bundle: what verifier/viewer loads (auditor pack or claims pack). */
export interface TranscriptBundleLike {
  transcript: TranscriptLike | string;
  judgment?: JudgmentLike | null;
  outcomeEvents?: OutcomeEventsLike | string | null;
  manifest?: { constitution_version?: string } | null;
}

/**
 * Parse and optionally validate outcome_events from bundle. Returns null on invalid/missing (graceful fallback).
 * Accepts pact_outcome_events_pack/1.0 (event_type, timestamp_ms, ref) and legacy (type, at_ms, ref).
 */
export function parseOutcomeEventsFromBundle(
  value: OutcomeEventsLike | string | null | undefined
): OutcomeEventsLike | null {
  if (value == null) return null;
  let obj: unknown;
  if (typeof value === "string") {
    try {
      obj = JSON.parse(value);
    } catch {
      return null;
    }
  } else {
    obj = value;
  }
  if (obj == null || typeof obj !== "object" || Array.isArray(obj)) return null;
  const o = obj as Record<string, unknown>;
  if (!Array.isArray(o.events)) return null;
  if (o.schema_version === "pact_outcome_events_pack/1.0") {
    for (let i = 0; i < o.events.length; i++) {
      const e = o.events[i];
      if (e == null || typeof e !== "object" || Array.isArray(e)) return null;
      const ev = e as Record<string, unknown>;
      if (typeof ev.event_type !== "string" || ev.event_type.length === 0) return null;
      if (typeof ev.timestamp_ms !== "number") return null;
      if (typeof ev.ref !== "string") return null;
    }
  }
  return o as OutcomeEventsLike;
}

// ---------------------------------------------------------------------------
// Canonical timestamp (§4 / deterministic)
// ---------------------------------------------------------------------------

function getOccurredAt(transcript: TranscriptLike): number {
  const fe = transcript.failure_event;
  if (fe != null && typeof fe.timestamp === "number" && fe.timestamp >= 0) {
    return fe.timestamp;
  }
  const rounds = transcript.rounds ?? [];
  if (rounds.length > 0) {
    const last = rounds[rounds.length - 1];
    const ts = last?.timestamp_ms;
    if (typeof ts === "number" && ts >= 0) return ts;
  }
  const created = transcript.created_at_ms;
  if (typeof created === "number" && created >= 0) return created;
  return 0;
}

// ---------------------------------------------------------------------------
// Evidence refs (round hashes + judgment refs; sorted for determinism)
// ---------------------------------------------------------------------------

function collectEvidenceRefs(
  transcript: TranscriptLike,
  judgment?: JudgmentLike | null
): string[] {
  const refs: string[] = [];
  const rounds = transcript.rounds ?? [];
  for (const r of rounds) {
    const h = r?.round_hash ?? r?.message_hash;
    if (typeof h === "string" && h.length > 0) refs.push(h);
  }
  const je = judgment?.evidenceRefs ?? judgment?.evidence_refs;
  if (Array.isArray(je)) {
    for (const e of je) {
      if (typeof e === "string" && e.length > 0 && !refs.includes(e)) refs.push(e);
    }
  }
  if (transcript.failure_event?.evidence_refs) {
    for (const e of transcript.failure_event.evidence_refs) {
      if (typeof e === "string" && e.length > 0 && !refs.includes(e)) refs.push(e);
    }
  }
  refs.sort();
  return refs;
}

// ---------------------------------------------------------------------------
// Fault attribution (DBL-relative to agent_subject_id)
// ---------------------------------------------------------------------------

function getFaultAttribution(
  agentSubjectId: string,
  counterpartySubjectId: string,
  judgment: JudgmentLike | null | undefined,
  buyerKey: string | null,
  providerKey: string | null
): FaultAttribution {
  if (!judgment?.dblDetermination) return "INDETERMINATE";
  const d = judgment.dblDetermination;
  const responsible = judgment.responsible_signer_pubkey ?? null;

  if (d === "NO_FAULT") return "NO_FAULT";
  if (d === "INDETERMINATE" || d === "INDETERMINATE_TAMPER") return "INDETERMINATE";

  if (responsible != null) {
    if (responsible === agentSubjectId) return "SELF_FAULT";
    if (responsible === counterpartySubjectId) return "COUNTERPARTY_FAULT";
  }

  const isBuyer = agentSubjectId === buyerKey;
  const isProvider = agentSubjectId === providerKey;
  if (d === "BUYER_AT_FAULT" || d === "BUYER_RAIL_AT_FAULT") {
    if (isBuyer) return "SELF_FAULT";
    if (isProvider) return "COUNTERPARTY_FAULT";
    return "INDETERMINATE";
  }
  if (d === "PROVIDER_AT_FAULT" || d === "PROVIDER_RAIL_AT_FAULT") {
    if (isProvider) return "SELF_FAULT";
    if (isBuyer) return "COUNTERPARTY_FAULT";
    return "INDETERMINATE";
  }
  return "INDETERMINATE";
}

/** Resolve buyer and provider pubkeys from transcript (deterministic order). */
function getBuyerAndProviderKeys(transcript: TranscriptLike): {
  buyer: string | null;
  provider: string | null;
} {
  const rounds = transcript.rounds ?? [];
  let buyerKey: string | null = null;
  let providerKey: string | null = null;
  for (const r of rounds) {
    const pk = r?.signature?.signer_public_key_b58 ?? r?.public_key_b58 ?? null;
    if (!pk) continue;
    if (r?.round_type === "INTENT") buyerKey = pk;
    else if (
      (r?.round_type === "ASK" || r?.round_type === "COUNTER" || r?.round_type === "ACCEPT") &&
      pk !== buyerKey &&
      providerKey == null
    ) {
      providerKey = pk;
    }
  }
  return { buyer: buyerKey, provider: providerKey };
}

/** Counterparty subject id for a given agent (buyer → provider, provider → buyer, else empty). */
function getCounterpartySubjectId(
  agentSubjectId: string,
  buyer: string | null,
  provider: string | null
): string {
  if (agentSubjectId === buyer && provider) return provider;
  if (agentSubjectId === provider && buyer) return buyer;
  return "";
}

// ---------------------------------------------------------------------------
// DISPUTE mapping (Appendix P §4.4.1 trigger order)
// ---------------------------------------------------------------------------

const DISPUTE_EVENT_TYPE_TOKENS = ["refund_requested", "dispute", "dispute_resolved", "dispute_opened"];
const DISPUTE_JUDGMENT_SUBSTRINGS = ["dispute", "arbiter"];

/**
 * Returns true iff DISPUTE is indicated by the exact trigger order (Appendix P §4.4.1).
 * (a) outcome_events contains DISPUTE category or dispute-related event_type/type;
 * (b) else transcript.arbiter_decision_ref present;
 * (c) else judgment.recommendation or .notes contains "dispute" or "arbiter".
 */
function isDisputeIndicatedByTriggerOrder(
  transcript: TranscriptLike,
  judgment: JudgmentLike | null | undefined,
  outcomeEvents: OutcomeEventsLike | null | undefined
): boolean {
  if (outcomeEvents?.events?.length) {
    for (const e of outcomeEvents.events) {
      if (String(e?.outcome_category ?? "").toUpperCase() === "DISPUTE") return true;
      const t = (e?.type ?? e?.event_type ?? "").toLowerCase();
      if (DISPUTE_EVENT_TYPE_TOKENS.some((d) => t.includes(d))) return true;
    }
  }
  const arbiterRef = transcript?.arbiter_decision_ref;
  if (arbiterRef != null && typeof arbiterRef === "string" && arbiterRef.trim().length > 0) return true;
  if (judgment) {
    const rec = (judgment.recommendation ?? "").toLowerCase();
    const notes = (judgment.notes ?? "").toLowerCase();
    if (DISPUTE_JUDGMENT_SUBSTRINGS.some((s) => rec.includes(s) || notes.includes(s))) return true;
  }
  return false;
}

export function extractOutcome(
  transcript: TranscriptLike,
  judgment?: JudgmentLike | null,
  outcomeEvents?: OutcomeEventsLike | null
): ActuarialOutcome {
  const code = transcript.failure_event?.code ?? judgment?.failureCode ?? null;
  const dbl = judgment?.dblDetermination ?? null;
  const dispute = isDisputeIndicatedByTriggerOrder(transcript, judgment ?? null, outcomeEvents);

  if (!transcript.failure_event && !code) {
    if (dispute) return "DISPUTE";
    return "SUCCESS";
  }

  if (dispute) return "DISPUTE";

  if (code?.startsWith("PACT-1")) return "POLICY_ABORT";

  if (
    code === "PACT-301" ||
    code === "PACT-405" ||
    code === "PACT-501" ||
    (code === "PACT-404" &&
      transcript.failure_event?.stage != null &&
      ["settlement", "commitment", "reveal"].includes(transcript.failure_event.stage))
  ) {
    return "TIMEOUT";
  }

  if (
    dbl === "PROVIDER_AT_FAULT" ||
    dbl === "PROVIDER_RAIL_AT_FAULT" ||
    dbl === "BUYER_RAIL_AT_FAULT"
  ) {
    return "COUNTERPARTY_FAULT";
  }

  if (code) return "POLICY_ABORT";
  return "SUCCESS";
}

// ---------------------------------------------------------------------------
// NormalizedOutcomeRecord (one per agent)
// ---------------------------------------------------------------------------

/**
 * Build one NormalizedOutcomeRecord for a single agent (agent_subject_id).
 * Counterparty and counterparty_class are derived from transcript roles.
 */
export function extractNormalizedOutcome(
  transcript: TranscriptLike,
  agentSubjectId: string,
  options?: {
    judgment?: JudgmentLike | null;
    outcomeEvents?: OutcomeEventsLike | null;
    constitutionVersion?: string;
  }
): NormalizedOutcomeRecord {
  const judgment = options?.judgment ?? null;
  const outcomeEvents = options?.outcomeEvents ?? null;
  const constitutionVersion = options?.constitutionVersion ?? CONSTITUTION_REQUIRED_VERSION;

  const ctx = extractContext(transcript as TranscriptForContext, agentSubjectId);
  const counterpartyClass = getCounterpartyClass(
    transcript as TranscriptForContext,
    agentSubjectId
  ) as CounterpartyClass;

  const { buyer, provider } = getBuyerAndProviderKeys(transcript);
  const counterpartySubjectId = getCounterpartySubjectId(agentSubjectId, buyer, provider);

  const occurred_at = getOccurredAt(transcript);
  const actuarial_outcome_category = extractOutcome(transcript, judgment, outcomeEvents);
  const fault_attribution = getFaultAttribution(
    agentSubjectId,
    counterpartySubjectId,
    judgment,
    buyer,
    provider
  );
  const evidence_refs = collectEvidenceRefs(transcript, judgment);

  return {
    agent_subject_id: agentSubjectId,
    counterparty_subject_id: counterpartySubjectId,
    transaction_type: ctx.transaction_type,
    settlement_mode: ctx.settlement_mode,
    sla_tier: ctx.sla_tier,
    value_tier: ctx.value_tier,
    counterparty_class: counterpartyClass,
    occurred_at,
    actuarial_outcome_category,
    fault_attribution,
    evidence_refs,
    constitution_version: constitutionVersion,
    prophet_spec_version: PROPHET_SPEC_VERSION,
  };
}

/**
 * Extract all NormalizedOutcomeRecords from a transcript bundle (auditor pack / claims pack).
 * Returns one record per agent present in the transcript (typically buyer + provider).
 * Bundle transcript/judgment/outcomeEvents may be parsed from pack contents.
 */
export function extractNormalizedOutcomesFromTranscriptBundle(
  bundle: TranscriptBundleLike
): NormalizedOutcomeRecord[] {
  const transcript: TranscriptLike =
    typeof bundle.transcript === "string"
      ? (JSON.parse(bundle.transcript) as TranscriptLike)
      : bundle.transcript;

  const judgment: JudgmentLike | null =
    bundle.judgment == null
      ? null
      : typeof bundle.judgment === "object"
        ? bundle.judgment
        : null;

  const outcomeEvents = parseOutcomeEventsFromBundle(bundle.outcomeEvents);

  const constitutionVersion =
    bundle.manifest?.constitution_version ?? CONSTITUTION_REQUIRED_VERSION;

  const { buyer, provider } = getBuyerAndProviderKeys(transcript);
  const agents: string[] = [];
  if (buyer && !agents.includes(buyer)) agents.push(buyer);
  if (provider && !agents.includes(provider)) agents.push(provider);

  if (agents.length === 0) {
    return [];
  }

  agents.sort();

  const options = {
    judgment,
    outcomeEvents,
    constitutionVersion,
  };

  return agents.map((agentSubjectId) =>
    extractNormalizedOutcome(transcript, agentSubjectId, options)
  );
}
