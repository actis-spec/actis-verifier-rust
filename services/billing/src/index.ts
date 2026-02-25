import Fastify from "fastify";
import fastifyCors from "@fastify/cors";
import fastifyRawBody from "fastify-raw-body";
import { runMigrations } from "./migrate.js";
import { registerRoutes } from "./routes.js";
import { registerWebhook } from "./webhooks.js";
import { closePool, getPool, upsertPlanStripePriceId } from "./db.js";

const isDev = process.env.NODE_ENV !== "production";
const port = Number(process.env.PORT ?? 4001);
const enableCors = process.env.ENABLE_CORS === "true";

const fastify = Fastify({
  logger: {
    level: process.env.LOG_LEVEL ?? "info",
    transport: isDev ? { target: "pino-pretty", options: { colorize: true } } : undefined,
  },
});

fastify.get("/healthz", async (_request, reply) => {
  return reply.send({ status: "ok", service: "billing" });
});

const internalToken = process.env.INTERNAL_SERVICE_TOKEN;
fastify.addHook("onRequest", async (request, reply) => {
  if (request.url === "/healthz" || request.url.startsWith("/v1/webhooks/")) return;
  if (enableCors && request.method === "OPTIONS") return;
  if (!internalToken) return;
  const header = request.headers["x-internal-token"];
  if (header !== internalToken) {
    return reply.status(401).send({ error: "Missing or invalid X-Internal-Token" });
  }
});

async function main() {
  if (enableCors) {
    await fastify.register(fastifyCors, {
      origin: [
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:3000",
        "http://127.0.0.1:3000",
      ],
      allowedHeaders: ["x-api-key", "content-type"],
      methods: ["GET", "POST", "OPTIONS"],
    });
    fastify.log.info("CORS enabled (ENABLE_CORS=true) for local viewer origins");
  }
  await runMigrations();
  const builderPriceId = process.env.STRIPE_PRICE_ID_BUILDER;
  const scalePriceId = process.env.STRIPE_PRICE_ID_SCALE;
  if (builderPriceId || scalePriceId) {
    const pool = getPool();
    const client = await pool.connect();
    try {
      if (builderPriceId) await upsertPlanStripePriceId(client, "builder", builderPriceId);
      if (scalePriceId) await upsertPlanStripePriceId(client, "scale", scalePriceId);
    } finally {
      client.release();
    }
  }
  if (process.env.STRIPE_WEBHOOK_SECRET && (!builderPriceId || !scalePriceId)) {
    fastify.log.warn("STRIPE_WEBHOOK_SECRET set but STRIPE_PRICE_ID_BUILDER or STRIPE_PRICE_ID_SCALE missing; checkout will fail for those plans.");
  }
  await fastify.register(fastifyRawBody, { global: false, encoding: false, runFirst: true });
  await registerRoutes(fastify);
  if (process.env.STRIPE_WEBHOOK_SECRET) {
    await registerWebhook(fastify);
  } else {
    fastify.log.warn("STRIPE_WEBHOOK_SECRET not set; webhook endpoint not registered");
  }
  await fastify.listen({ port, host: "0.0.0.0" });
  fastify.log.info({ port }, "billing service listening");
}

async function shutdown(signal: string) {
  fastify.log.info({ signal }, "shutting down");
  await closePool();
  await fastify.close();
  process.exit(0);
}

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));
main().catch((err) => {
  fastify.log.fatal(err);
  process.exit(1);
});
