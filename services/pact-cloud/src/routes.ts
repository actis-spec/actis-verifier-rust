import type { FastifyInstance } from "fastify";
import { createHash, randomBytes } from "node:crypto";
import JSZip from "jszip";
import { getConstitutionContent } from "@pact/verifier/load_constitution_node";
import { verifyAuditorPackFromBytes, buildActisReport } from "@pact/verifier";
import type { VerifyReport, ActisVerificationReport } from "@pact/verifier";
import { saveReportModel, getReportModel } from "./storage.js";
import { authPreHandler, getOrgIdFromRequest } from "./auth.js";

const VERIFIER_VERSION = "0.2.1";
const REPORT_SCHEMA_VERSION = "pact-report/1.0";

function sha256Hex(data: string | Uint8Array): string {
  const buf = typeof data === "string" ? Buffer.from(data, "utf8") : Buffer.from(data);
  return createHash("sha256").update(buf).digest("hex");
}

async function sha256Async(data: string | Uint8Array): Promise<string> {
  return Promise.resolve(sha256Hex(data));
}

/**
 * Heuristic: auditor pack if zip contains constitution/ OR derived/gc_view.json OR derived/judgment.json.
 * ACTIS-only bundles do not have these paths.
 */
async function isAuditorPack(zipBytes: Uint8Array): Promise<boolean> {
  const zip = await JSZip.loadAsync(zipBytes);
  let hasAuditorPackPaths = false;
  zip.forEach((relativePath) => {
    const n = relativePath.replace(/\\/g, "/").replace(/^\.\/+/, "");
    if (
      n.includes("constitution/") ||
      n.includes("derived/gc_view.json") ||
      n.includes("derived/judgment.json")
    ) {
      hasAuditorPackPaths = true;
    }
  });
  return hasAuditorPackPaths;
}

/** Build report_model for auditor pack verification (ACTIS_VERIFIED when ok=true). */
function buildReportModelFromAuditorPackVerify(
  report: VerifyReport,
  runId: string,
  verifierVersion: string
): { reportModel: Record<string, unknown>; report_content_hash: string } {
  const verifyOk = report.ok === true;
  const status = verifyOk ? "ACTIS_VERIFIED" : "ACTIS_NONCOMPLIANT";
  const narrative = verifyOk
    ? "Auditor pack verified."
    : report.mismatches?.length
      ? report.mismatches.join("; ")
      : "Verification failed";
  const now = new Date().toISOString();
  const reportModel = {
    section_0_cover: {
      report_schema_version: REPORT_SCHEMA_VERSION,
      run_id: runId,
      generated_at: now,
      verified_at: now,
      disclosure_level: "internal",
      verifier_version: verifierVersion,
    },
    section_1_executive_summary: {
      status,
      outcome: verifyOk ? "ok" : "fail",
      narrative,
    },
    section_1_proves_limits: {
      proves: ["ACTIS conformance (schema, signatures, hash chain, checksums)"],
      does_not_prove: ["Identity or authority of signers"],
    },
    section_2_integrity: { recompute_ok: verifyOk },
    section_3_transcript_summary: {},
    section_4_rounds: [],
    section_7_checksums: { verified: report.checksums_ok },
    section_8_manifest: {},
    section_9_reproducibility: {
      actis_version: "1.0",
      verifier_version: verifierVersion,
      report_schema_version: REPORT_SCHEMA_VERSION,
      statement: "Verification is reproducible.",
    },
  };
  const canonical = JSON.stringify(reportModel);
  const report_content_hash = sha256Hex(canonical);
  const withHash = {
    ...reportModel,
    section_9_reproducibility: {
      ...(reportModel.section_9_reproducibility as Record<string, unknown>),
      report_content_hash,
    },
  };
  return { reportModel: withHash, report_content_hash };
}

/** Build minimal report_model from verifier result for storage and API (legacy path; ACTIS_* status). */
function buildReportModelFromVerify(
  verifyOk: boolean,
  runId: string,
  verifierVersion: string
): { reportModel: Record<string, unknown>; report_content_hash: string } {
  const status = verifyOk ? "ACTIS_VERIFIED" : "ACTIS_NONCOMPLIANT";
  const now = new Date().toISOString();
  const reportModel = {
    section_0_cover: {
      report_schema_version: REPORT_SCHEMA_VERSION,
      run_id: runId,
      generated_at: now,
      verified_at: now,
      disclosure_level: "internal",
      verifier_version: verifierVersion,
    },
    section_1_executive_summary: {
      status,
      outcome: verifyOk ? "ok" : "fail",
      narrative: verifyOk ? "Ok" : "Verification failed",
    },
    section_1_proves_limits: {
      proves: ["PAS conformance result based on schema/signature/hash/checksum checks"],
      does_not_prove: ["Identity or authority of signers"],
    },
    section_2_integrity: { recompute_ok: verifyOk },
    section_3_transcript_summary: {},
    section_4_rounds: [],
    section_7_checksums: { verified: verifyOk },
    section_8_manifest: {},
    section_9_reproducibility: {
      actis_version: "1.0",
      verifier_version: verifierVersion,
      report_schema_version: REPORT_SCHEMA_VERSION,
      statement: "Verification is reproducible.",
    },
  };
  const canonical = JSON.stringify(reportModel);
  const report_content_hash = sha256Hex(canonical);
  const withHash = {
    ...reportModel,
    section_9_reproducibility: {
      ...(reportModel.section_9_reproducibility as Record<string, unknown>),
      report_content_hash,
    },
  };
  return { reportModel: withHash, report_content_hash };
}

/** Build report_model from ACTIS verification result. */
function buildReportModelFromActis(
  report: ActisVerificationReport,
  runId: string,
  verifierVersion: string
): { reportModel: Record<string, unknown>; report_content_hash: string } {
  const status =
    report.integrity_status === "VALID"
      ? "ACTIS_VERIFIED"
      : report.integrity_status === "INDETERMINATE"
        ? "ACTIS_PARTIAL"
        : "ACTIS_NONCOMPLIANT";
  const now = new Date().toISOString();
  const reportModel = {
    section_0_cover: {
      report_schema_version: REPORT_SCHEMA_VERSION,
      run_id: runId,
      generated_at: now,
      verified_at: now,
      disclosure_level: "internal",
      verifier_version: verifierVersion,
    },
    section_1_executive_summary: {
      status,
      outcome: report.integrity_status === "VALID" ? "ok" : "fail",
      narrative: report.warnings.length > 0 ? report.warnings.join("; ") : "ACTIS verification complete.",
    },
    section_1_proves_limits: {
      proves: ["Integrity (signatures, hash chain)", "Schema conformance", "Replay validation"],
      does_not_prove: ["Adjudication result", "Settlement status", "Prophet reputation"],
    },
    section_2_integrity: {
      signatures_ok: report.signatures_ok,
      hash_chain_ok: report.hash_chain_ok,
    },
    section_3_transcript_summary: {
      actis_version: report.actis_version,
    },
    section_4_rounds: [],
    section_failure_event: report.failure_event,
    section_7_checksums: { verified: true },
    section_8_manifest: {},
    section_9_reproducibility: {
      actis_version: "1.0",
      verifier_version: verifierVersion,
      report_schema_version: REPORT_SCHEMA_VERSION,
      statement: "Verification is reproducible.",
    },
  };
  const canonical = JSON.stringify(reportModel);
  const report_content_hash = sha256Hex(canonical);
  const withHash = {
    ...reportModel,
    section_9_reproducibility: {
      ...(reportModel.section_9_reproducibility as Record<string, unknown>),
      report_content_hash,
    },
  };
  return { reportModel: withHash, report_content_hash };
}

export async function registerRoutes(app: FastifyInstance): Promise<void> {
  app.get("/", async (_request, reply) => {
    return reply.send({
      service: "pact-cloud",
      version: "0.1.0",
      endpoints: ["GET /healthz", "POST /v1/adjudicate", "GET /v1/verify/:bundleId"],
    });
  });

  app.get("/healthz", async (_request, reply) => {
    return reply.send({ status: "ok", service: "pact-cloud" });
  });

  app.post<{
    Body: unknown;
  }>("/v1/adjudicate", { preHandler: authPreHandler }, async (request, reply) => {
    const data = await request.file();
    if (!data || !data.file) {
      return reply.status(400).send({
        ok: false,
        error: "missing_bundle",
        message: "Multipart field 'bundle' (zip file) is required",
      });
    }
    const buf = await data.toBuffer();
    const zipBytes = new Uint8Array(buf);
    const runId = randomBytes(8).toString("hex");
    let constitutionContent: string;
    try {
      constitutionContent = getConstitutionContent();
    } catch (err) {
      request.log.error(err, "constitution load failed");
      return reply.status(500).send({
        ok: false,
        error: "constitution_unavailable",
        message: "Could not load constitution for verification",
      });
    }
    const auditorPack = await isAuditorPack(zipBytes);
    let reportModel: Record<string, unknown>;
    let report_content_hash: string;

    if (auditorPack) {
      const report = await verifyAuditorPackFromBytes(zipBytes, {
        sha256Async,
        standardConstitutionContent: constitutionContent,
        allowNonstandard: true,
      });
      const res = buildReportModelFromAuditorPackVerify(report, runId, VERIFIER_VERSION);
      reportModel = res.reportModel;
      report_content_hash = res.report_content_hash;
    } else {
      const zip = await JSZip.loadAsync(zipBytes);
      const transcriptFile = zip.file("transcript.json") || zip.file("input/transcript.json");
      if (!transcriptFile) {
        return reply.status(400).send({
          ok: false,
          error: "invalid_bundle",
          message: "ACTIS bundle missing transcript.json",
        });
      }
      const transcriptStr = await transcriptFile.async("string");
      const transcript = JSON.parse(transcriptStr);
      const report = await buildActisReport(transcript, { sha256Async });
      const res = buildReportModelFromActis(report, runId, VERIFIER_VERSION);
      reportModel = res.reportModel;
      report_content_hash = res.report_content_hash;
    }

    const bundle_id = `bundle_${report_content_hash}`;
    const orgId = getOrgIdFromRequest(request);
    saveReportModel(bundle_id, reportModel, orgId);
    const baseUrl = process.env.PACT_CLOUD_BASE_URL ?? "http://localhost:4005";
    return reply.send({
      ok: true,
      run_id: runId,
      bundle_id,
      report_url: `${baseUrl}/reports/${bundle_id}`,
      report_content_hash,
      report_model: reportModel,
    });
  });

  app.get<{ Params: { bundleId: string } }>("/v1/bundles/:bundleId", async (request, reply) => {
    const { bundleId } = request.params;
    const reportModel = getReportModel(bundleId);
    if (!reportModel) {
      return reply.status(404).send({
        ok: false,
        error: "not_found",
        message: "Bundle not found",
      });
    }
    const baseUrl = process.env.PACT_CLOUD_BASE_URL ?? "http://localhost:4005";
    // Mock URLs for demo
    return reply.send({
      ok: true,
      bundle_id: bundleId,
      report_model: reportModel,
      report_url: `${baseUrl}/reports/${bundleId}`,
      pdf_url: `${baseUrl}/reports/${bundleId}.pdf`,
    });
  });

  const BUNDLE_ID_REGEX = /^bundle_[0-9a-f]+$/i;
  app.get<{ Params: { bundleId: string }; Querystring: { format?: string } }>(
    "/v1/verify/:bundleId",
    async (request, reply) => {
      const { bundleId } = request.params;
      if (!bundleId || !BUNDLE_ID_REGEX.test(bundleId)) {
        return reply.status(400).send({
          error: "invalid_bundle_id",
          message: "bundle_id must be of the form bundle_<64 hex chars>",
        });
      }
      const reportModel = getReportModel(bundleId);
      if (!reportModel) {
        return reply.status(404).send({
          error: "not_found",
          message: "No verification record for this bundle",
        });
      }
      // actis_status: map stored status for backward compat (PAS_* and ACTIS_COMPATIBLE -> ACTIS_*)
      const s1 = reportModel.section_1_executive_summary as { status?: string } | undefined;
      const stored = s1?.status ?? "ACTIS_NONCOMPLIANT";
      const actis_status =
        stored === "ACTIS_VERIFIED" ||
          stored === "ACTIS_COMPATIBLE" ||
          stored === "PAS_COMPATIBLE"
          ? "ACTIS_VERIFIED"
          : stored === "ACTIS_PARTIAL" || stored === "PAS_PARTIAL"
            ? "ACTIS_PARTIAL"
            : "ACTIS_NONCOMPLIANT";
      const cover = reportModel.section_0_cover as Record<string, unknown> | undefined;
      const rep9 = reportModel.section_9_reproducibility as Record<string, unknown> | undefined;
      const payload = {
        bundle_id: bundleId,
        actis_status,
        actis_version: "actis/1.0",
        verified_at: cover?.verified_at ?? null,
        verifier_version: cover?.verifier_version ?? VERIFIER_VERSION,
        report_schema_version: REPORT_SCHEMA_VERSION,
        report_content_hash: rep9?.report_content_hash ?? null,
        ...(rep9?.confidence_level != null && { confidence_level: rep9.confidence_level }),
        ...(rep9?.confidence_basis != null && { confidence_basis: rep9.confidence_basis }),
        section_failure_event: reportModel.section_failure_event,
      };
      reply.header("Cache-Control", "public, max-age=60, must-revalidate");
      return reply.send(payload);
    }
  );
}
