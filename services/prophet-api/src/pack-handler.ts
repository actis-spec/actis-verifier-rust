/**
 * Handle auditor pack zip: verify with @pact/verifier and return report + recomputed Prophet snapshot.
 * Temp files are caller's responsibility (write zip to temp, delete in finally).
 */

import { createHash } from "node:crypto";
import {
  verifyAuditorPackFromBytesWithProphet,
  getConstitutionContent,
  type VerifyReportWithProphet,
  type VerifyReport,
} from "@pact/verifier";
import type { ProphetSnapshotV1 } from "@pact/prophet";

function sha256Node(data: string | Uint8Array): string {
  const h = createHash("sha256");
  if (typeof data === "string") h.update(data, "utf8");
  else h.update(data);
  return h.digest("hex");
}

/**
 * Load standard constitution content (Node). Throws if constitution not found.
 */
export function loadStandardConstitution(): string {
  return getConstitutionContent();
}

/**
 * Verify pack bytes and get report + recomputed Prophet snapshot.
 * Uses Node sha256 and standard constitution from verifier package.
 */
export async function verifyPackAndGetProphet(zipBytes: Uint8Array): Promise<VerifyReportWithProphet> {
  const constitution = loadStandardConstitution();
  return verifyAuditorPackFromBytesWithProphet(zipBytes, {
    sha256Async: async (data: string | Uint8Array) => sha256Node(data),
    standardConstitutionContent: constitution,
    allowNonstandard: false,
  });
}

/**
 * Compute SHA-256 of the raw zip bytes (pack hash).
 */
export function packHash(zipBytes: Uint8Array): string {
  return sha256Node(zipBytes);
}

export type { VerifyReportWithProphet, VerifyReport, ProphetSnapshotV1 };
