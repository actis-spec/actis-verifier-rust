import Fastify from "fastify";
import fastifyCors from "@fastify/cors";
import fastifyMultipart from "@fastify/multipart";
import { registerPactAuthz } from "@pact/authz";
import { createVerifier } from "./verifier.js";
import { registerRoutes } from "./routes.js";

const isDev = process.env.NODE_ENV !== "production";
const port = Number(process.env.PORT ?? 4004);
const allowCorsAll = process.env.ALLOW_CORS_ALL === "true";

const fastify = Fastify({
  logger: {
    level: process.env.LOG_LEVEL ?? "info",
    transport: isDev ? { target: "pino-pretty", options: { colorize: true } } : undefined,
  },
});

fastify.get("/healthz", async (_request, reply) => {
  return reply.send({ status: "ok", service: "prophet-api" });
});

await fastify.register(fastifyCors, {
  origin: allowCorsAll
    ? true
    : ["http://localhost:5173", "http://localhost:3000", "http://127.0.0.1:5173"],
  allowedHeaders: ["x-api-key"],
});
await fastify.register(fastifyMultipart, { limits: { fileSize: 50 * 1024 * 1024 } }); // 50 MB
await registerPactAuthz(fastify, { verifier: createVerifier(), excludePaths: ["/healthz", "/v1/prophet/health"] });
await registerRoutes(fastify);

async function main() {
  await fastify.listen({ port, host: "0.0.0.0" });
  fastify.log.info({ port }, "prophet-api listening");
}

async function shutdown(signal: string) {
  fastify.log.info({ signal }, "shutting down");
  await fastify.close();
  process.exit(0);
}

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));
main().catch((err) => {
  fastify.log.fatal(err);
  process.exit(1);
});
