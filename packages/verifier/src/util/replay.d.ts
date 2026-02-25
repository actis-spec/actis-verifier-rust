/**
 * Pact v4 Transcript Replayer
 *
 * Self-contained implementation for the verifier package.
 * Validates signatures, verifies hash chains, and verifies transcript integrity.
 * Uses canonical_pure (no node:crypto at top level) so this module can load in browser
 * when sha256Async is provided; node:crypto is only loaded on the sync path (Node CLI).
 */
import type { TranscriptV4, ReplayResult } from "./transcript_types.js";
export type { TranscriptV4, TranscriptRound, Signature, FailureEvent, ReplayResult } from "./transcript_types.js";
export type Sha256Async = (data: string) => Promise<string>;
/**
 * Full transcript hash (excluding final_hash). Delegates to shared transcript_hash module.
 */
export declare function computeTranscriptHash(transcript: TranscriptV4): Promise<string>;
/**
 * Compute transcript hash up to failure (excluding failure_event and final_hash).
 * Delegates to shared transcript_hash module for parity with Viewer.
 */
export declare function computeFailureEventTranscriptHash(transcript: TranscriptV4): Promise<string>;
/**
 * Compute initial hash for round 0 (genesis hash).
 * Uses intent_id:created_at_ms format for deterministic genesis.
 *
 * NOTE: This MUST match the SDK's genesis.ts format exactly:
 * `${intent_id}:${created_at_ms}` (not canonical JSON)
 * Uses dynamic import("node:crypto") so browser bundles do not pull in node:crypto at load time.
 */
export declare function computeInitialHash(intentId: string, createdAtMs: number): Promise<string>;
/**
 * Replay and verify a v4 transcript.
 * When options.sha256Async is provided (e.g. browser WebCrypto), hashing is async and Node crypto is not used.
 *
 * @param transcript - Transcript to verify
 * @param options - Optional sha256Async for browser/runtime-agnostic hashing
 * @returns ReplayResult with verification details
 */
export declare function replayTranscriptV4(transcript: TranscriptV4, options?: {
    sha256Async?: Sha256Async;
}): Promise<ReplayResult>;
//# sourceMappingURL=replay.d.ts.map