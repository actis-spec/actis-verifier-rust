import Fastify from "fastify";
import { runMigrations } from "./migrate.js";
import { registerRoutes } from "./routes.js";
import { getHealth } from "./health.js";
import { startFlushInterval } from "./flush.js";
import { closePool } from "./db.js";
import { closeRedis } from "./redis.js";

const isDev = process.env.NODE_ENV !== "production";
const port = Number(process.env.PORT ?? 4002);
const FLUSH_INTERVAL_MS = Number(process.env.METERING_FLUSH_INTERVAL_MS) || 60_000;

const fastify = Fastify({
  logger: {
    level: process.env.LOG_LEVEL ?? "info",
    transport: isDev ? { target: "pino-pretty", options: { colorize: true } } : undefined,
  },
});

fastify.get("/healthz", async (_request, reply) => {
  const health = await getHealth();
  const code = health.status === "ok" ? 200 : 503;
  return reply.status(code).send({ status: health.status, service: "metering", postgres: health.postgres, redis: health.redis });
});

const internalToken = process.env.INTERNAL_SERVICE_TOKEN;
fastify.addHook("onRequest", async (request, reply) => {
  if (request.url === "/healthz") return;
  if (!internalToken) return;
  const header = request.headers["x-internal-token"];
  if (header !== internalToken) {
    return reply.status(401).send({ error: "Missing or invalid X-Internal-Token" });
  }
});

await registerRoutes(fastify);

let flushTimer: ReturnType<typeof setInterval> | null = null;

async function main() {
  await runMigrations();
  flushTimer = startFlushInterval(fastify.log, FLUSH_INTERVAL_MS);
  await fastify.listen({ port, host: "0.0.0.0" });
  fastify.log.info({ port }, "metering service listening");
}

async function shutdown(signal: string) {
  fastify.log.info({ signal }, "shutting down");
  if (flushTimer) clearInterval(flushTimer);
  await closeRedis();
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
