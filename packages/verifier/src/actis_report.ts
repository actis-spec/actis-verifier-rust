/**
 * ACTIS (Autonomous Coordination & Transaction Integrity Standard) verification report.
 * Neutral standard: transcript integrity, schema, replay, and evidence bundle integrity only.
 * No DBL, Prophet, Passport, insurer summary, or other Pact-specific outputs.
 */

import type { TranscriptV4, FailureEvent } from "./util/transcript_types.js";
import { replayTranscriptV4 } from "./util/replay.js";
import { getTranscriptHashCanonical } from "./util/transcript_hash.js";
import { hashTranscriptCanonical } from "./util/transcript_hash.js";
import type { Sha256Async } from "./util/replay.js";

export const ACTIS_VERSION = "1.0";

/** Canonical ACTIS verification output. No Pact-specific fields (no dbl, prophet, passport, etc.). */
export interface ActisVerificationReport {
  actis_version: string;
  integrity_status: "VALID" | "TAMPERED" | "INDETERMINATE";
  signatures_ok: boolean;
  hash_chain_ok: boolean;
  schema_ok: boolean;
  replay_ok: boolean;
  warnings: string[];
  evidence_refs_checked_count?: number;
  files_hashed_count?: number;
  failure_event?: FailureEvent;
}

function defaultSha256(s: string): Promise<string> {
  return import("node:crypto").then((crypto) => {
    const h = crypto.createHash("sha256");
    h.update(s, "utf8");
    return h.digest("hex");
  });
}

/**
 * Build the minimal ACTIS verification report from a transcript.
 * Uses only replay + final hash validation. No constitution, DBL, Prophet, or Passport.
 */
export async function buildActisReport(
  transcript: TranscriptV4,
  options?: { sha256Async?: Sha256Async }
): Promise<ActisVerificationReport> {
  const sha256Async = options?.sha256Async ?? defaultSha256;
  const replayResult = await replayTranscriptV4(transcript, { sha256Async });

  const hashChainBroken = replayResult.errors.some((e) => e.type === "HASH_CHAIN_BROKEN");
  const signatureInvalid = replayResult.errors.some((e) => e.type === "SIGNATURE_INVALID");
  const totalRounds = transcript.rounds?.length ?? 0;
  const signatures_ok =
    totalRounds > 0 &&
    replayResult.signature_verifications === totalRounds &&
    !signatureInvalid;
  const hash_chain_ok = !hashChainBroken;
  const schema_ok =
    transcript.transcript_version === "pact-transcript/4.0" &&
    Array.isArray(transcript.rounds) &&
    transcript.rounds.length > 0 &&
    !replayResult.errors.some((e) => e.type === "ROUND_SEQUENCE_INVALID" || e.type === "INVALID_STRUCTURE");
  const replay_ok = replayResult.ok;

  let finalHashValidation: "MATCH" | "MISMATCH" | "UNVERIFIABLE" = "UNVERIFIABLE";
  const hasClaimedFinalHash =
    transcript.final_hash !== undefined &&
    transcript.final_hash !== null &&
    String(transcript.final_hash).length > 0;
  const canRecompute = totalRounds > 0;
  if (hasClaimedFinalHash && canRecompute) {
    const canonical = getTranscriptHashCanonical(transcript, "full");
    const computed = await hashTranscriptCanonical(canonical, sha256Async);
    const claimed = String(transcript.final_hash);
    finalHashValidation = computed === claimed ? "MATCH" : "MISMATCH";
  }

  let integrity_status: ActisVerificationReport["integrity_status"];
  if (hashChainBroken || signatureInvalid || !replay_ok) {
    integrity_status = "TAMPERED";
  } else if (finalHashValidation === "UNVERIFIABLE" || finalHashValidation === "MISMATCH") {
    integrity_status = finalHashValidation === "MISMATCH" ? "TAMPERED" : "INDETERMINATE";
  } else {
    integrity_status = "VALID";
  }

  const warnings = [...replayResult.warnings];
  if (finalHashValidation === "MISMATCH") {
    warnings.push("Final hash mismatch: claimed container hash does not match computed hash.");
  }
  if (finalHashValidation === "UNVERIFIABLE") {
    warnings.push("Final/container hash not verifiable (transcript-only or missing claimed hash).");
  }

  const report: ActisVerificationReport = {
    actis_version: ACTIS_VERSION,
    integrity_status,
    signatures_ok,
    hash_chain_ok,
    schema_ok,
    replay_ok,
    warnings,
    failure_event: transcript.failure_event,
  };

  if (replayResult.signature_verifications !== undefined) {
    report.evidence_refs_checked_count = replayResult.signature_verifications;
  }
  if (replayResult.hash_chain_verifications !== undefined) {
    report.files_hashed_count = replayResult.hash_chain_verifications;
  }

  return report;
}

/** Collect all JSON keys recursively (for tests that forbid Pact-specific keys in ACTIS output). */
export function getAllJsonKeys(obj: unknown): string[] {
  const keys: string[] = [];
  if (obj === null || typeof obj !== "object") return keys;
  const o = obj as Record<string, unknown>;
  for (const k of Object.keys(o)) {
    keys.push(k);
    keys.push(...getAllJsonKeys(o[k]));
  }
  return keys;
}

/** Return true if any key in the object (recursively) contains a forbidden substring (case-insensitive). */
export function hasForbiddenActisKeys(
  obj: unknown,
  forbidden: string[] = ["dbl", "prophet", "passport"]
): boolean {
  const keys = getAllJsonKeys(obj);
  const lower = forbidden.map((f) => f.toLowerCase());
  for (const key of keys) {
    const k = key.toLowerCase();
    if (lower.some((f) => k.includes(f))) return true;
  }
  return false;
}
