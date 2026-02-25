/**
 * Transcript signer extraction (no Node deps).
 * Used by verify_auditor_pack_core so the core can be bundled for browser without pulling in canonical.js (node:crypto).
 */
import type { TranscriptV4, TranscriptRound } from "./transcript_types.js";
/**
 * Get the canonical signer key from a round.
 */
export declare function getRoundSignerKey(round: TranscriptRound): string | null;
/**
 * Get all unique signer keys from a transcript (sorted lexicographically).
 */
export declare function getTranscriptSigners(transcript: TranscriptV4): string[];
//# sourceMappingURL=passport_v1_signers.d.ts.map