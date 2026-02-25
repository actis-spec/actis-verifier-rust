/**
 * Default Blame Logic (DBL) v2
 *
 * A deterministic "default attribution" engine that takes a verified v4 transcript
 * and outputs a deterministic Judgment Artifact with required-next-actor state machine.
 * DBL must never depend on unsigned tail events. It relies only on the Last Valid
 * Signed Hash-linked state (LVSH) as determined by the canonical replay verifier.
 *
 * DBL v2 extends v1 with:
 * - version: "dbl/2.0"
 * - required_action: Action enum (RETRY, ABORT, REMEDIATE_POLICY, etc.)
 * - terminal: Boolean indicating if this is a terminal state
 * - required_next_actor: "BUYER" | "PROVIDER" | "RAIL" | "NONE" | null
 *
 * CONSTITUTIONAL PRINCIPLES:
 * - Uses ONLY LVSH (last valid signed hash-linked prefix) from canonical replay verifier
 * - EvidenceRefs contain only signed hashes from LVSH
 * - No heuristics that change fault outcomes
 * - If actor roles cannot be determined, returns INDETERMINATE
 */
import type { TranscriptV4 } from "../util/transcript_types.js";
import type { Sha256Async } from "../util/replay.js";
/**
 * Judgment Artifact - the output of DBL v2
 *
 * DBL v2 extends v1 with a required-next-actor state machine:
 * - terminal: indicates if this is a terminal state (no further actions possible)
 * - required_action: the action the required_next_actor must take (never null)
 * - required_next_actor: which actor must act next (never null: "NONE" | "BUYER" | "PROVIDER" | "SETTLEMENT" | "ARBITER")
 *
 * For NO_FAULT success: required_next_actor="NONE", required_action="NONE", terminal=true
 */
export type JudgmentArtifact = {
    version: "dbl/2.0";
    status: "OK" | "FAILED" | "INDETERMINATE";
    failureCode: string | null;
    lastValidRound: number;
    lastValidSummary: string;
    lastValidHash: string;
    requiredNextActor: "BUYER" | "PROVIDER" | "RAIL" | "SETTLEMENT" | "ARBITER" | "NONE";
    requiredAction: string;
    terminal: boolean;
    dblDetermination: "NO_FAULT" | "BUYER_AT_FAULT" | "PROVIDER_AT_FAULT" | "BUYER_RAIL_AT_FAULT" | "PROVIDER_RAIL_AT_FAULT" | "INDETERMINATE" | "INDETERMINATE_TAMPER";
    passportImpact: number;
    confidence: number;
    recommendation: string;
    evidenceRefs: string[];
    claimedEvidenceRefs?: string[];
    notes?: string;
    recommendedActions?: Array<{
        action: string;
        target: "BUYER" | "PROVIDER" | "RAIL" | "SYSTEM";
        reason: string;
        evidenceRefs: string[];
        claimedEvidenceRefs?: string[];
    }>;
};
/**
 * Constitutional invariants (v4):
 *
 * - PACT-331 (Double Commit) ALWAYS → BUYER_AT_FAULT
 * - PACT-330 (Contention Exclusivity Violation) ALWAYS → PROVIDER_AT_FAULT
 *
 * These determinations:
 * - do NOT depend on LVSH position
 * - do NOT depend on continuity
 * - require a valid LVSH only to move status from INDETERMINATE → FAILED
 *
 * Any change here must update verifier fixtures and tests.
 */
/**
 * Resolve blame using DBL v1 logic.
 *
 * CONSTITUTIONAL PRINCIPLES:
 * - Uses ONLY LVSH (last valid signed hash-linked prefix) from canonical replay verifier
 * - EvidenceRefs contain only signed hashes from LVSH
 * - No heuristics that change fault outcomes
 * - If actor roles cannot be determined, returns INDETERMINATE
 */
export declare function resolveBlameV1(transcriptPathOrObject: string | TranscriptV4, options?: {
    sha256Async?: Sha256Async;
}): Promise<JudgmentArtifact>;
//# sourceMappingURL=blame_resolver_v1.d.ts.map