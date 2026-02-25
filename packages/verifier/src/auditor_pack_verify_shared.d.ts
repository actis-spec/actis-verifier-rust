/**
 * Shared verification helpers (no Node deps). Used by CLI and verify_auditor_pack_core.
 */
import type { TranscriptV4 } from "./util/transcript_types.js";
import type { GCView } from "./gc_view/renderer.js";
import type { JudgmentArtifact } from "./dbl/blame_resolver_v1.js";
import type { ProphetSnapshotV1 } from "@pact/prophet";
type ArtifactKind = "gc_view" | "judgment" | "insurer_summary";
export declare function stripNondeterministic(obj: Record<string, unknown>, kind: ArtifactKind): Record<string, unknown>;
export declare function generateInsurerSummary(transcript: TranscriptV4, gcView: GCView, judgment: JudgmentArtifact, prophetSnapshot?: ProphetSnapshotV1 | null): Promise<Record<string, unknown>>;
export {};
//# sourceMappingURL=auditor_pack_verify_shared.d.ts.map