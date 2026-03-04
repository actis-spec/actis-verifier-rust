/**
 * Types for Pact Console — API results and Pact Cloud response shapes.
 */

export type DisclosureLevel = "internal" | "shareable";

/** Result of a Pact Cloud API call. Never throws; use ok to discriminate. */
export type ApiResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: { kind: string; message: string; status?: number } };

/** Subset of POST /v1/adjudicate response used by Console. */
export interface AdjudicateResponse {
  ok: boolean;
  run_id: string;
  bundle_id: string;
  report_url: string;
  pdf_url?: string;
  report_content_hash: string;
  report_model: ReportModel;
}

/** GET /v1/bundles/:bundle_id response. */
export interface BundleResponse {
  bundle_id: string;
  report_model: ReportModel;
  report_content_hash: string;
  report_instance_id: string;
  report_url: string;
  pdf_url: string;
}

/** Share endpoint response: disclosure_level + raw upstream bundle. */
export interface ShareResponse {
  disclosure_level: "shareable";
  bundle: BundleResponse;
}

/** GET /v1/verify/:bundleId response (public verify summary). */
export interface VerifySummaryResponse {
  bundle_id: string;
  actis_status: "ACTIS_VERIFIED" | "ACTIS_PARTIAL" | "ACTIS_NONCOMPLIANT";
  actis_version?: string;
  verified_at?: string;
  verifier_version?: string;
  report_schema_version?: string;
  report_content_hash?: string;
}

/**
 * Report model (sections we render). Typed as any for now; sections listed for reference.
 * - section_0_cover
 * - section_1_executive_summary
 * - section_1_proves_limits
 * - section_2_integrity
 * - section_3_transcript_summary
 * - section_4_rounds
 * - section_5_adjudication
 * - section_7_checksums
 * - section_8_manifest
 * - section_9_reproducibility
 */
export interface ReportModel {
  section_0_cover: any;
  section_1_executive_summary: any;
  section_1_proves_limits: any;
  section_2_integrity: any;
  section_3_transcript_summary: any;
  section_4_rounds: any;
  section_5_adjudication?: any;
  section_7_checksums: any;
  section_8_manifest: any;
  section_9_reproducibility: any;
  [key: string]: any;
}

/** Shareable report: no adjudication; disclosure_level shareable; enforces boundary. */
export type ShareableReportModel = Omit<ReportModel, "section_5_adjudication"> & {
  section_shareable_banner: true;
  section_0_cover: ReportModel["section_0_cover"] & {
    disclosure_level: "shareable";
  };
};
