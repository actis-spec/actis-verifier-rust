/**
 * GC View Renderer
 *
 * Generates a deterministic, human-readable summary for General Counsel review.
 * Outputs a single JSON document that can be read in <5 minutes.
 */
import type { TranscriptV4 } from "../util/transcript_types.js";
import type { Sha256Async } from "../util/replay.js";
import type { ProphetSnapshotV1 } from "@pact/prophet";
export interface GCView {
    version: "gc_view/1.0";
    constitution: {
        version: "constitution/1.0";
        hash: string;
        rules_applied: string[];
    };
    gc_takeaways: {
        approval_risk: "LOW" | "MEDIUM" | "HIGH";
        why: string[];
        open_questions: string[];
        recommended_remediation: string[];
    };
    chain_of_custody: {
        transcript_hash: string;
        evidence_bundle_hash?: string;
        signature_verification: {
            verified: number;
            total: number;
            status: "VERIFIED" | "PARTIAL" | "FAILED" | "UNVERIFIED";
        };
        artifacts_trusted: boolean;
        artifacts_claimed: number;
    };
    subject: {
        transcript_id_or_hash: string;
        intent_fingerprint?: string;
        parties: Array<{
            role: "buyer" | "provider";
            signer_pubkey: string;
            agent_label?: string;
        }>;
        asset?: string;
        amount?: string;
    };
    executive_summary: {
        status: "COMPLETED" | "ABORTED_POLICY" | "FAILED_TIMEOUT" | "FAILED_INTEGRITY" | "DISPUTED" | "FAILED_PROVIDER_UNREACHABLE" | "FAILED_PROVIDER_API_MISMATCH";
        what_happened: string;
        money_moved: boolean;
        settlement_attempted: boolean;
        final_outcome: string;
    };
    integrity: {
        hash_chain: "VALID" | "INVALID";
        signatures_verified: {
            verified: number;
            total: number;
        };
        final_hash_mismatch: boolean | null;
        /** MATCH = recompute matches claimed; MISMATCH = differ; UNVERIFIABLE = missing container/material. */
        final_hash_validation: "MATCH" | "MISMATCH" | "UNVERIFIABLE";
        notes: string[];
    };
    policy: {
        policy_hash: string | null;
        policy_status: "SATISFIED" | "FAILED" | "UNKNOWN";
        passport_gating_used: boolean;
        passport_state_hashes: string[];
        policy_failures: Array<{
            code: string;
            message: string;
            evidence_refs: string[];
        }>;
    };
    /** Optional audit tier metadata (informational only; default T1). Does not affect verification. */
    audit?: {
        tier: "T1" | "T2" | "T3";
        sla?: string;
        note: string;
    };
    responsibility: {
        dbl_version: "dbl/2.0";
        judgment: {
            fault_domain?: string;
            required_next_actor?: string;
            required_action?: string;
            terminal?: boolean;
            responsible_signer_pubkey?: string;
            confidence: number;
        };
        last_valid_signed_hash: string;
        blame_explanation: string;
    };
    responsibility_trace: string[];
    evidence_index: {
        trusted: Array<{
            id: string;
            type: string;
            hash: string;
            path?: string;
        }>;
        claimed: Array<{
            id: string;
            type: string;
            hash: string;
            path?: string;
        }>;
        missing_expected: string[];
    };
    timeline: Array<{
        event: string;
        round: number;
        signer: string;
        hash: string;
        timestamp_ms?: number;
    }>;
    appendix: {
        transcript_path?: string;
        bundle_path?: string;
        tool_versions: {
            verifier: string;
            passport: "passport/1.0";
        };
    };
    /** Present only when derived/prophet_snapshot_v1.json exists in pack; minimal Prophet surfacing. */
    prophet?: {
        present: true;
        prophet_spec_version: string;
        context_count: number;
        max_level_available: number;
        backoff_usage_summary: Record<string, number>;
        drift_warning_present: boolean;
    };
}
/**
 * Generate GC View from transcript.
 */
export declare function renderGCView(transcript: TranscriptV4, options?: {
    transcriptPath?: string;
    bundlePath?: string;
    constitutionPath?: string;
    /** When provided with constitutionContent, used for constitution hash (browser/runtime-agnostic). */
    constitutionContent?: string;
    /** When provided, passed to replay and used for hashing (no Node crypto). */
    sha256Async?: Sha256Async;
    /** When derived/prophet_snapshot_v1.json exists (e.g. in pack), add minimal prophet section. */
    prophetSnapshot?: ProphetSnapshotV1 | null;
}): Promise<GCView>;
//# sourceMappingURL=renderer.d.ts.map