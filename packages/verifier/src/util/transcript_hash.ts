/**
 * Shared transcript hashing: canonical string + SHA-256.
 * Browser-safe (no node:* at top level). Single source of truth for pack verification.
 * Deterministic, no Date.now, no runtime config.
 */

import { stableCanonicalize } from "./canonical_pure.js";
import type { TranscriptV4 } from "./transcript_types.js";

export type TranscriptHashMode = "full" | "failure_event";

/**
 * Returns the exact UTF-8 string that must be hashed for the given mode.
 * - full: transcript minus final_hash (for final_hash verification).
 * - failure_event: transcript minus failure_event and final_hash (for failure_event.transcript_hash).
 *   The payload is non-self-referential: failure_event (and thus failure_event.transcript_hash) is
 *   excluded so the hash does not depend on the claimed value.
 * Same canonicalization everywhere (CLI, Viewer, fixture generator).
 * model_context is excluded from hash (optional MRM metadata; MUST NOT affect determinism).
 */
export function getTranscriptHashCanonical(transcript: TranscriptV4, mode: TranscriptHashMode): string {
  if (mode === "full") {
    const { final_hash: _fh, model_context: _mc, ...rest } = transcript as TranscriptV4 & { model_context?: unknown };
    return stableCanonicalize(rest);
  }
  const { failure_event: _fe, final_hash: _fh, model_context: _mc, ...transcriptUpToFailure } = transcript as TranscriptV4 & { model_context?: unknown };
  return stableCanonicalize(transcriptUpToFailure);
}

export type Sha256Async = (data: string) => Promise<string>;

/**
 * Hash the canonical string. Uses sha256Async when provided (e.g. Viewer WebCrypto);
 * otherwise Node crypto (dynamic import) or global crypto.subtle when available.
 */
export async function hashTranscriptCanonical(
  canonicalUtf8: string,
  sha256Async?: Sha256Async
): Promise<string> {
  if (sha256Async) return sha256Async(canonicalUtf8);
  if (typeof crypto !== "undefined" && crypto.subtle) {
    const bytes = new TextEncoder().encode(canonicalUtf8);
    const buf = await crypto.subtle.digest("SHA-256", bytes);
    return Array.from(new Uint8Array(buf))
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");
  }
  const nodeCrypto = await import("node:crypto");
  const h = nodeCrypto.createHash("sha256");
  h.update(canonicalUtf8, "utf8");
  return h.digest("hex");
}

/**
 * One-shot: canonical string for mode then hash. Same semantics as replay/renderer.
 */
export async function computeTranscriptHash(
  transcript: TranscriptV4,
  mode: TranscriptHashMode,
  sha256Async?: Sha256Async
): Promise<string> {
  const canonical = getTranscriptHashCanonical(transcript, mode);
  return hashTranscriptCanonical(canonical, sha256Async);
}
