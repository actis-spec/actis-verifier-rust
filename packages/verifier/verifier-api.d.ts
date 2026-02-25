/**
 * Type declarations for @pact/verifier public API (programmatic use).
 * Mirrors exports from src/index.ts.
 */

export interface VerifyReport {
  version: string;
  ok: boolean;
  checksums_ok: boolean;
  recompute_ok: boolean;
  mismatches: string[];
  tool_version: string;
  prophet_present: boolean;
  prophet_schema_ok?: boolean;
  prophet_hash_ok?: boolean;
  prophet_spotcheck_ok?: boolean;
  prophet_ok_summary?: string;
  prophet_lines: string[];
}

export interface VerifyAuditorPackOptions {
  sha256Async: (data: string | Uint8Array) => Promise<string>;
  standardConstitutionContent: string;
  allowNonstandard?: boolean;
}

export interface VerifyReportWithProphet {
  report: VerifyReport;
  prophetSnapshot: import("@pact/prophet").ProphetSnapshotV1 | null;
  prophetSnapshotHash: string | null;
}

export function verifyAuditorPackFromBytes(
  zipBytes: Uint8Array,
  options: VerifyAuditorPackOptions
): Promise<VerifyReport>;

export function verifyAuditorPackFromBytesWithProphet(
  zipBytes: Uint8Array,
  options: VerifyAuditorPackOptions
): Promise<VerifyReportWithProphet>;

export function validateOutcomeEventsPack(content: string): string | null;

export function findConstitutionInZip(zip: import("jszip")): import("jszip").JSZip.JSZipObject | undefined;

export function getConstitutionContent(constitutionPath?: string): string;
export function getConstitutionPath(constitutionPath?: string): string;
