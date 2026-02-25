import type { FastifyInstance, FastifyRequest, FastifyReply } from "fastify";
import { randomUUID } from "crypto";
import { verifyPackAndGetProphet, packHash } from "./pack-handler.js";
import { buildProphetSummaryV1 } from "./prophet-summary.js";
import { resolveOrgId, checkAndRecordProphetRun } from "./metering.js";

const UPGRADE_URL = "https://pactprotocol.com/pricing";

/** Pre-handler: reject missing/empty x-api-key with 401 before any body parsing or handler runs. Never fail-open for auth. */
async function requireApiKey(request: FastifyRequest, reply: FastifyReply): Promise<void> {
  const raw = request.headers["x-api-key"];
  const apiKey = typeof raw === "string" ? raw.trim() : "";
  if (!apiKey) {
    await reply.status(401).send({ error: "missing_api_key" });
  }
}

/** Per-request id for metering idempotency and tracing. Prefer x-request-id header; else new UUID. Never use pack hash. */
function getRequestId(headers: { [k: string]: string | undefined }): string {
  const fromHeader = headers["x-request-id"]?.trim();
  return fromHeader && fromHeader.length > 0 ? fromHeader : randomUUID();
}

async function enforceMetering(
  request: { headers: { [k: string]: string | undefined }; log: { warn: (o: unknown, msg?: string) => void } },
  reply: { status: (code: number) => { send: (body: unknown) => Promise<unknown> } },
  endpoint: "prophet.from_pack" | "prophet.verify_extract"
): Promise<{ orgId: string; metering: { used: number; limit: number; period_end: string } } | undefined> {
  const raw = request.headers["x-api-key"];
  const apiKey = typeof raw === "string" ? raw.trim() : "";
  if (!apiKey) {
    await reply.status(401).send({ error: "missing_api_key" });
    return undefined;
  }
  const orgResult = await resolveOrgId(apiKey);
  if ("error" in orgResult) {
    await reply.status(401).send({ error: orgResult.error });
    return undefined;
  }
  const requestId = getRequestId(request.headers);
  const result = await checkAndRecordProphetRun(orgResult.org_id, endpoint, requestId, request.log);
  if (!result.allowed) {
    if (result.reason === "unknown") {
      await reply.status(503).send({
        error: "metering_unavailable",
        message: "Usage check is temporarily unavailable. Please try again later.",
      });
      return undefined as never;
    }
    const body = {
      error: result.reason === "quota" ? "quota_exceeded" : "feature_not_enabled",
      limit: result.limit,
      used: result.used,
      period_start: result.period_start,
      period_end: result.period_end,
      upgrade_url: result.upgrade_url || UPGRADE_URL,
      message:
        result.reason === "quota"
          ? "Prophet run quota exceeded for this period. Upgrade for more runs."
          : "This feature is not included in your plan. Upgrade to Builder.",
    };
    if (result.reason === "quota") await reply.status(429).send(body);
    else await reply.status(403).send(body);
    return undefined as never;
  }
  return {
    orgId: orgResult.org_id,
    metering: { used: result.used, limit: result.limit, period_end: result.period_end },
  };
}

export async function registerRoutes(app: FastifyInstance): Promise<void> {
  app.get("/v1/prophet/health", async (_request, reply) => {
    return reply.send({ status: "ok" });
  });

  /**
   * POST /v1/prophet/from-auditor-pack
   * Multipart form field "pack" (zip). Verifies pack, recomputes Prophet snapshot, returns snapshot + summary.
   * Requires x-api-key (preHandler); metered as prophet.from_pack.
   */
  app.post("/v1/prophet/from-auditor-pack", { preHandler: requireApiKey }, async (request, reply) => {
    const meteringResult = await enforceMetering(request, reply, "prophet.from_pack");
    if (meteringResult === undefined) return;

    let zipBytes: Uint8Array;
    let filename: string | undefined;
    try {
      const data = await request.file();
      if (!data) {
        return reply.status(400).send({
          error: "Missing file",
          message: "Expected multipart/form-data with a single file field 'pack' (ZIP).",
        });
      }
      if (data.fieldname !== "pack") {
        return reply.status(400).send({
          error: "Invalid field",
          message: "Expected file field name 'pack'.",
        });
      }
      const buffer = await data.toBuffer();
      zipBytes = new Uint8Array(buffer);
      filename = data.filename;
    } catch (err) {
      request.log.warn({ err }, "from-auditor-pack: multipart parse failed");
      return reply.status(400).send({
        error: "Bad request",
        message: err instanceof Error ? err.message : "Failed to parse multipart body.",
      });
    }

    const result = await verifyPackAndGetProphet(zipBytes);
    const { report, prophetSnapshot, prophetSnapshotHash } = result;

    if (!report.ok) {
      return reply.status(422).send({
        schema: "pact.prophet_response.v1",
        error: "Pack verification failed",
        pack: { filename, pack_hash: packHash(zipBytes) },
        verifier_report: {
          ok: report.ok,
          checksums_ok: report.checksums_ok,
          recompute_ok: report.recompute_ok,
          mismatches: report.mismatches,
        },
      });
    }

    if (!prophetSnapshot || !prophetSnapshotHash) {
      return reply.status(500).send({
        schema: "pact.prophet_response.v1",
        error: "Verification passed but Prophet snapshot not available",
        pack: { filename, pack_hash: packHash(zipBytes) },
      });
    }

    const prophet_summary = buildProphetSummaryV1(prophetSnapshot, { integrityOk: report.ok });

    const verifier_summary = {
      ok: report.ok,
      checksums_ok: report.checksums_ok,
      recompute_ok: report.recompute_ok,
      constitution_ok: report.ok && report.checksums_ok && report.recompute_ok,
      prophet_present: report.prophet_present,
      prophet_schema_ok: report.prophet_schema_ok,
      prophet_hash_ok: report.prophet_hash_ok,
      prophet_spotcheck_ok: report.prophet_spotcheck_ok,
    };

    // When pack has no stored prophet_snapshot_hash, prophet_hash_ok is undefined; we expose match as false.
    const prophet_snapshot_hash_match = report.prophet_hash_ok === true;

    const payload: Record<string, unknown> = {
      schema: "pact.prophet_response.v1",
      prophet_snapshot_recomputed_hash: prophetSnapshotHash,
      prophet_snapshot_hash_match,
      verifier_summary,
      pack: {
        manifest_hash: undefined,
        pack_hash: packHash(zipBytes),
        filename,
      },
      prophet_snapshot: prophetSnapshot,
      prophet_summary,
    };
    if (meteringResult) payload.metering = meteringResult.metering;
    return reply.send(payload);
  });

  /**
   * POST /v1/prophet/verify-and-extract
   * Same upload as from-auditor-pack. Returns verifier result summary + prophet_snapshot + recomputed hash comparison.
   * Requires x-api-key (preHandler); metered as prophet.verify_extract.
   */
  app.post("/v1/prophet/verify-and-extract", { preHandler: requireApiKey }, async (request, reply) => {
    const meteringResult = await enforceMetering(request, reply, "prophet.verify_extract");
    if (meteringResult === undefined) return;

    let zipBytes: Uint8Array;
    let filename: string | undefined;
    try {
      const data = await request.file();
      if (!data) {
        return reply.status(400).send({
          error: "Missing file",
          message: "Expected multipart/form-data with a single file field 'pack' (ZIP).",
        });
      }
      if (data.fieldname !== "pack") {
        return reply.status(400).send({
          error: "Invalid field",
          message: "Expected file field name 'pack'.",
        });
      }
      const buffer = await data.toBuffer();
      zipBytes = new Uint8Array(buffer);
      filename = data.filename;
    } catch (err) {
      request.log.warn({ err }, "verify-and-extract: multipart parse failed");
      return reply.status(400).send({
        error: "Bad request",
        message: err instanceof Error ? err.message : "Failed to parse multipart body.",
      });
    }

    const result = await verifyPackAndGetProphet(zipBytes);
    const { report, prophetSnapshot, prophetSnapshotHash } = result;

    const verifier_summary = {
      ok: report.ok,
      checksums_ok: report.checksums_ok,
      recompute_ok: report.recompute_ok,
      constitution_ok: report.ok && report.checksums_ok && report.recompute_ok,
      prophet_present: report.prophet_present,
      prophet_schema_ok: report.prophet_schema_ok,
      prophet_hash_ok: report.prophet_hash_ok,
      prophet_spotcheck_ok: report.prophet_spotcheck_ok,
      mismatches: report.mismatches,
    };

    const body: Record<string, unknown> = {
      schema: "pact.prophet_verify_extract.v1",
      pack: { filename, pack_hash: packHash(zipBytes) },
      verifier_summary: verifier_summary,
    };

    if (prophetSnapshot && prophetSnapshotHash) {
      body.prophet_snapshot = prophetSnapshot;
      body.prophet_snapshot_recomputed_hash = prophetSnapshotHash;
      body.prophet_snapshot_hash_match =
        report.prophet_hash_ok !== undefined ? report.prophet_hash_ok : null;
    }
    if (meteringResult) body.metering = meteringResult.metering;
    return reply.send(body);
  });
}
