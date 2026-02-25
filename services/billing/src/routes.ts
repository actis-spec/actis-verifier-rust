import { getPool, createOrg, getOrgById, getEntitlementsByOrgId, createApiKey, getPlanById, getOrgIdByKeyHash } from "./db.js";
import { hashApiKey } from "./api_key_hash.js";
import { generateApiKey } from "./api-keys.js";
import { randomUUID } from "crypto";
import { getStripe } from "./stripe-client.js";
import type { FastifyInstance } from "fastify";

const orgBodySchema = {
  type: "object",
  required: ["name"],
  additionalProperties: false,
  properties: {
    name: { type: "string", minLength: 1 },
    plan_id: { type: "string", enum: ["free", "builder", "scale"] },
  },
};

const apiKeyBodySchema = {
  type: "object",
  required: ["org_id"],
  additionalProperties: false,
  properties: {
    org_id: { type: "string", minLength: 1 },
    name: { type: "string" },
  },
};

const checkoutBodySchema = {
  type: "object",
  required: ["org_id", "plan_id", "success_url", "cancel_url"],
  additionalProperties: false,
  properties: {
    org_id: { type: "string", minLength: 1 },
    plan_id: { type: "string", enum: ["builder", "scale"] },
    success_url: { type: "string", format: "uri" },
    cancel_url: { type: "string", format: "uri" },
  },
};

export async function registerRoutes(app: FastifyInstance): Promise<void> {
  app.post("/v1/orgs", { schema: { body: orgBodySchema } }, async (request, reply) => {
    const id = randomUUID();
    const pool = getPool();
    const client = await pool.connect();
    try {
      const body = request.body as { name: string; plan_id?: string };
      const org = await createOrg(client, { id, name: body.name, plan_id: body.plan_id });
      return reply.status(201).send(org);
    } finally {
      client.release();
    }
  });

  app.post(
    "/v1/verify-key",
    {
      schema: {
        body: {
          type: "object",
          additionalProperties: true,
          properties: { api_key: { type: "string" } },
        },
      },
    },
    async (request, reply) => {
      const want = "x-api-key";
      let headerKey: string | undefined;
      for (const [k, v] of Object.entries(request.headers)) {
        if (k.toLowerCase() === want && typeof v === "string") {
          headerKey = v;
          break;
        }
      }
      const bodyKey = (request.body as { api_key?: unknown } | undefined)?.api_key;
      const raw =
        (typeof headerKey === "string" ? headerKey.trim() : "") ||
        (typeof bodyKey === "string" ? bodyKey.trim() : "");

      const isDev = process.env.NODE_ENV !== "production";
      if (isDev) {
        const headerKeys = Object.keys(request.headers);
        const hasXApiKey = headerKeys.some((k) => k.toLowerCase() === "x-api-key");
        const bodyKeys = request.body && typeof request.body === "object" ? Object.keys(request.body as object) : [];
        request.log?.info?.(
          { headerKeys, hasXApiKey, bodyKeys, keyPrefix: raw ? `${raw.slice(0, 6)}***` : "(none)" },
          "verify-key dev"
        );
      }

      if (!raw) {
        const payload: { error: string; seen_headers?: string[]; seen_body_keys?: string[] } = { error: "missing_api_key" };
        if (isDev) {
          payload.seen_headers = Object.keys(request.headers);
          payload.seen_body_keys =
            request.body && typeof request.body === "object" ? Object.keys(request.body as object) : [];
        }
        return reply.status(400).send(payload);
      }
      const keyHash = hashApiKey(raw);
      const pool = getPool();
      const client = await pool.connect();
      try {
        const payload = await getOrgIdByKeyHash(client, keyHash);
        if (!payload) return reply.status(401).send({ error: "invalid_api_key" });
        const org = await getOrgById(client, payload.org_id);
        const plan_id = org?.plan_id ?? "free";
        return reply.send({ ok: true, org_id: payload.org_id, plan_id, scopes: payload.scopes });
      } finally {
        client.release();
      }
    }
  );

  app.post("/v1/api-keys", { schema: { body: apiKeyBodySchema } }, async (request, reply) => {
    const body = request.body as { org_id: string; name?: string };
    const pool = getPool();
    const client = await pool.connect();
    try {
      const org = await getOrgById(client, body.org_id);
      if (!org) return reply.status(404).send({ error: "Org not found" });
      const { plaintext, hash, prefix } = generateApiKey();
      const keyId = randomUUID();
      await createApiKey(client, { id: keyId, org_id: body.org_id, key_hash: hash, key_prefix: prefix, name: body.name });
      return reply.status(201).send({
        id: keyId,
        org_id: body.org_id,
        api_key: plaintext,
        key_prefix: prefix,
        message: "Store the api_key securely; it will not be shown again.",
      });
    } finally {
      client.release();
    }
  });

  app.get("/v1/entitlements/:org_id", async (request, reply) => {
    const { org_id } = request.params as { org_id: string };
    const pool = getPool();
    const client = await pool.connect();
    try {
      const ent = await getEntitlementsByOrgId(client, org_id);
      if (!ent) return reply.status(404).send({ error: "Org or plan not found" });
      const { plan, limit, prophet_runs_per_period, export_pdf, aggregation, upgrade_url } = ent;
      return reply.send({
        plan_id: plan.id,
        plan_name: plan.name,
        billing_period: plan.billing_period ?? "month",
        currency: plan.currency ?? "usd",
        limit,
        prophet_runs_per_period,
        export_pdf,
        aggregation,
        upgrade_url,
      });
    } finally {
      client.release();
    }
  });

  app.post("/v1/checkout", { schema: { body: checkoutBodySchema } }, async (request, reply) => {
    const body = request.body as { org_id: string; plan_id: string; success_url: string; cancel_url: string };
    const pool = getPool();
    const client = await pool.connect();
    let plan;
    try {
      plan = await getPlanById(client, body.plan_id);
    } finally {
      client.release();
    }
    if (!plan?.stripe_price_id) return reply.status(400).send({ error: "Plan not available for checkout" });
    const stripe = getStripe();
    const session = await stripe.checkout.sessions.create({
      mode: "subscription",
      line_items: [{ price: plan.stripe_price_id, quantity: 1 }],
      success_url: body.success_url,
      cancel_url: body.cancel_url,
      customer_email: undefined,
    });
    return reply.send({ url: session.url });
  });
}
