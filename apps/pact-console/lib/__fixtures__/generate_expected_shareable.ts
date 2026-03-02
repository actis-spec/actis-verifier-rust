/**
 * Deterministic generation of report-shareable-success.expected.json.
 * Run: pnpm -C apps/pact-console exec tsx lib/__fixtures__/generate_expected_shareable.ts
 */

import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { makeShareableReportModel } from "../makeShareableReportModel.js";
import type { ReportModel } from "../types.js";

const __dirname = dirname(fileURLToPath(import.meta.url));
const internalPath = join(__dirname, "report-internal-success.real.json");
const expectedPath = join(__dirname, "report-shareable-success.expected.json");

if (!existsSync(internalPath)) {
  console.error("report-internal-success.real.json is missing.");
  console.error("Generate it first: from repo root run ./apps/pact-console/scripts/generate-real-fixtures.sh (with Pact Cloud up).");
  process.exit(1);
}

let raw: string;
let internal: ReportModel;
try {
  raw = readFileSync(internalPath, "utf8");
  internal = JSON.parse(raw) as ReportModel;
} catch (err) {
  console.error("report-internal-success.real.json is not valid JSON:", err instanceof Error ? err.message : err);
  process.exit(1);
}

const cover = internal?.section_0_cover as Record<string, unknown> | undefined;
const hasProves = internal?.section_1_proves_limits && Array.isArray((internal.section_1_proves_limits as { proves?: unknown }).proves);
const hasAdjudication = internal?.section_5_adjudication != null;
if (!cover || !hasProves) {
  console.error("report-internal-success.real.json is missing section_0_cover or section_1_proves_limits. It may be placeholder or from an error response.");
  console.error("Generate real fixtures: ./apps/pact-console/scripts/generate-real-fixtures.sh (with Pact Cloud up).");
  process.exit(1);
}
if (cover.disclosure_level !== "internal") {
  console.error("report-internal-success.real.json has disclosure_level !== 'internal'. Use an internal report from Pact Cloud.");
  process.exit(1);
}
if (!hasAdjudication) {
  console.error("report-internal-success.real.json has no section_5_adjudication. Expected a full internal report from POST /v1/adjudicate.");
  process.exit(1);
}

const shareable = makeShareableReportModel(internal);
writeFileSync(expectedPath, JSON.stringify(shareable, null, 2) + "\n", "utf8");
console.log("Wrote", expectedPath);
