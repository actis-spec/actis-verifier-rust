/**
 * Shared transcript hashing: canonical string + SHA-256.
 * Browser-safe (no node:* at top level). Single source of truth for pack verification.
 * Deterministic, no Date.now, no runtime config.
 */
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
export declare function getTranscriptHashCanonical(transcript: TranscriptV4, mode: TranscriptHashMode): string;
export type Sha256Async = (data: string) => Promise<string>;
/**
 * Hash the canonical string. Uses sha256Async when provided (e.g. Viewer WebCrypto);
 * otherwise Node crypto (dynamic import) or global crypto.subtle when available.
 */
export declare function hashTranscriptCanonical(canonicalUtf8: string, sha256Async?: Sha256Async): Promise<string>;
/**
 * One-shot: canonical string for mode then hash. Same semantics as replay/renderer.
 */
export declare function computeTranscriptHash(transcript: TranscriptV4, mode: TranscriptHashMode, sha256Async?: Sha256Async): Promise<string>;
//# sourceMappingURL=transcript_hash.d.ts.map