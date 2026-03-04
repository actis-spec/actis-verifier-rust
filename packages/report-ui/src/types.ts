/**
 * Minimal ReportModel types for the report renderer.
 * Permissive (index signatures / unknown) where needed; required keys enforced for known sections.
 */

export interface Section0Cover {
  report_schema_version?: string;
  transcript_id: string;
  run_id?: string;
  generated_at?: string;
  verified_at?: string;
  disclosure_level?: string;
  confidentiality_definition?: string;
  verifier_version?: string;
  [key: string]: unknown;
}

export interface Section1ExecutiveSummary {
  status?: string;
  outcome?: string;
  narrative?: string;
  [key: string]: unknown;
}

export interface Section1ProvesLimits {
  proves?: string[];
  does_not_prove?: string[];
  [key: string]: unknown;
}

export interface Section2Integrity {
  hash_chain?: string;
  signatures_verified?: number;
  signatures_total?: number;
  final_hash_validation?: string;
  recompute_ok?: boolean;
  notes?: string[];
  [key: string]: unknown;
}

export interface Section3TranscriptSummary {
  round_count?: number;
  intent_id?: string;
  protocol_version?: string;
  [key: string]: unknown;
}

export interface RoundRow {
  round_number?: number;
  round_type?: string;
  timestamp?: string;
  signer?: string;
  [key: string]: unknown;
}

export interface Section5Adjudication {
  dbl_determination?: string;
  required_next_actor?: string;
  required_action?: string;
  terminal?: boolean;
  confidence_level?: string;
  confidence_basis?: Record<string, unknown>;
  [key: string]: unknown;
}

export interface ChecksumMismatch {
  path?: string;
  expected_sha256?: string;
  actual_sha256?: string;
  bytes?: number;
  [key: string]: unknown;
}

export interface Section7Checksums {
  verified?: boolean | "SKIPPED";
  mismatches?: ChecksumMismatch[];
  missing?: string[];
  [key: string]: unknown;
}

export interface Section9Reproducibility {
  bundle_digest_sha256?: string;
  transcript_final_hash?: string;
  actis_version?: string;
  verifier_version?: string;
  report_schema_version?: string;
  report_content_hash?: string;
  statement?: string;
  [key: string]: unknown;
}

export interface SectionFailureEvent {
  code?: string;
  stage?: string;
  fault_domain?: string;
  terminality?: string;
  evidence_refs?: string[];
  timestamp?: number;
  transcript_hash?: string;
  [key: string]: unknown;
}

export interface ReportModel {
  section_0_cover: Section0Cover;
  section_1_executive_summary: Section1ExecutiveSummary;
  section_1_proves_limits: Section1ProvesLimits;
  section_2_integrity: Section2Integrity;
  section_3_transcript_summary: Section3TranscriptSummary;
  section_4_rounds?: RoundRow[];
  section_5_adjudication?: Section5Adjudication;
  section_6_evidence_index?: string[];
  section_7_checksums?: Section7Checksums;
  section_8_manifest?: Record<string, unknown>;
  section_9_reproducibility?: Section9Reproducibility;
  section_failure_event?: SectionFailureEvent;
  section_shareable_banner?: boolean;
  [key: string]: unknown;
}
