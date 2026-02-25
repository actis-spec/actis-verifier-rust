import { getPool, insertUsageEvent, getUsageDailySumForMonth } from "./db.js";
import { incrementUsage, getPeriodUsage } from "./redis.js";
import { fetchEntitlement } from "./entitlements.js";
import type { FastifyInstance } from "fastify";

const MAX_COUNT_PER_CALL = 1000;
const MAX_ORG_ID_LENGTH = 128;
const MAX_ENDPOINT_LENGTH = 256;
const ORG_ID_PATTERN = "^[a-zA-Z0-9._-]+$";

const PROPHET_RUNS_ENDPOINTS = ["prophet.from_pack", "prophet.verify_extract"] as const;
const PROPHET_RUNS_REDIS_SUFFIX = "prophet_runs";

function getCurrentMonthPeriod(): { yearMonth: string; period_start: string; period_end: string } {
  const now = new Date();
  const year = now.getUTCFullYear();
  const month = now.getUTCMonth();
  const yearMonth = `${year}-${String(month + 1).padStart(2, "0")}`;
  const period_start = `${yearMonth}-01T00:00:00.000Z`;
  const lastDay = new Date(Date.UTC(year, month + 1, 0));
  const period_end = `${yearMonth}-${String(lastDay.getUTCDate()).padStart(2, "0")}T23:59:59.999Z`;
  return { yearMonth, period_start, period_end };
}

const orgIdSchema = { type: "string", minLength: 1, maxLength: MAX_ORG_ID_LENGTH, pattern: ORG_ID_PATTERN };
const endpointSchema = { type: "string", minLength: 1, maxLength: MAX_ENDPOINT_LENGTH };
const checkAndRecordBodySchema = {
  type: "object",
  required: ["org_id", "endpoint", "idempotency_key"],
  additionalProperties: false,
  properties: {
    org_id: orgIdSchema,
    endpoint: endpointSchema,
    idempotency_key: { type: "string", minLength: 1 },
    count: { type: "integer", minimum: 1, maximum: MAX_COUNT_PER_CALL, default: 1 },
    request_id: { type: "string", nullable: true },
  },
};

export async function registerRoutes(app: FastifyInstance): Promise<void> {
  app.post(
    "/v1/usage/check-and-record",
    { schema: { body: checkAndRecordBodySchema } },
    async (request, reply) => {
      const internalToken = process.env.INTERNAL_SERVICE_TOKEN;
      if (internalToken) {
        const provided = request.headers["x-internal-token"];
        if (provided !== internalToken) {
          return reply.status(401).send({ error: "Missing or invalid X-Internal-Token" });
        }
      }

      const body = request.body as { org_id: string; endpoint: string; idempotency_key: string; count?: number; request_id?: string };
      const count = body.count ?? 1;
      const ent = await fetchEntitlement(body.org_id, process.env.INTERNAL_SERVICE_TOKEN);
      const { yearMonth, period_start, period_end } = getCurrentMonthPeriod();

      if (body.endpoint === "prophet.export_pdf") {
        if (!ent) {
          return reply.send({
            allowed: false,
            reason: "feature",
            limit: 0,
            used: 0,
            period_start,
            period_end,
          });
        }
        if (!ent.export_pdf) {
          return reply.send({
            allowed: false,
            reason: "feature",
            limit: 0,
            used: 0,
            period_start,
            period_end,
          });
        }
        return reply.send({
          allowed: true,
          limit: 0,
          used: 0,
          period_start,
          period_end,
        });
      }

      if (PROPHET_RUNS_ENDPOINTS.includes(body.endpoint as (typeof PROPHET_RUNS_ENDPOINTS)[number])) {
        const limit = ent?.prophet_runs_per_period ?? ent?.limit ?? 10000;
        const redisKey = `usage:${body.org_id}:${yearMonth}:${PROPHET_RUNS_REDIS_SUFFIX}`;
        const current = await getPeriodUsage(redisKey);
        const usedAfter = current + count;
        if (usedAfter > limit) {
          return reply.status(429).send({
            allowed: false,
            reason: "quota",
            limit,
            used: current,
            period_start,
            period_end,
            error: "quota exceeded",
          });
        }
        await incrementUsage(redisKey, count);
        const pool = getPool();
        const client = await pool.connect();
        try {
          await insertUsageEvent(client, {
            org_id: body.org_id,
            api_key_id: null,
            endpoint: body.endpoint,
            count,
            idempotency_key: body.idempotency_key,
            request_id: body.request_id ?? null,
          });
          return reply.send({
            allowed: true,
            limit,
            used: usedAfter,
            period_start,
            period_end,
          });
        } finally {
          client.release();
        }
      }

      const limit = ent?.limit ?? 10000;
      const redisKey = `usage:${body.org_id}:${yearMonth}:${body.endpoint}`;
      const current = await getPeriodUsage(redisKey);
      if (current + count > limit) {
        return reply.status(429).send({
          allowed: false,
          reason: "quota",
          limit,
          used: current + count,
          period_start,
          period_end,
          error: "quota exceeded",
        });
      }
      await incrementUsage(redisKey, count);
      const pool = getPool();
      const client = await pool.connect();
      try {
        await insertUsageEvent(client, {
          org_id: body.org_id,
          api_key_id: null,
          endpoint: body.endpoint,
          count,
          idempotency_key: body.idempotency_key,
          request_id: body.request_id ?? null,
        });
        return reply.send({
          allowed: true,
          limit,
          used: current + count,
          period_start,
          period_end,
        });
      } finally {
        client.release();
      }
    }
  );

  app.get("/v1/usage/quota", {
    schema: {
      querystring: {
        type: "object",
        required: ["org_id"],
        properties: {
          org_id: orgIdSchema,
          endpoint_group: { type: "string", enum: ["prophet_runs"], nullable: true },
        },
      },
    },
  }, async (request, reply) => {
    const { org_id, endpoint_group } = request.query as { org_id: string; endpoint_group?: string };
    const ent = await fetchEntitlement(org_id, process.env.INTERNAL_SERVICE_TOKEN);
    const { yearMonth, period_start, period_end } = getCurrentMonthPeriod();
    if (endpoint_group === "prophet_runs") {
      const limit = ent?.prophet_runs_per_period ?? ent?.limit ?? 10000;
      const redisKey = `usage:${org_id}:${yearMonth}:${PROPHET_RUNS_REDIS_SUFFIX}`;
      const used = await getPeriodUsage(redisKey);
      return reply.send({ limit, used, period_start, period_end });
    }
    const limit = ent?.limit ?? 10000;
    const pool = getPool();
    const client = await pool.connect();
    try {
      const used = await getUsageDailySumForMonth(client, org_id, yearMonth);
      return reply.send({ limit, used, period_start, period_end });
    } finally {
      client.release();
    }
  });
}
