import Fastify from "fastify";
import { registerPactAuthz } from "@pact/authz";
import { createVerifier } from "./verifier.js";
import { registerRoutes } from "./routes.js";

const isDev = process.env.NODE_ENV !== "production";
const port = Number(process.env.PORT ?? 4003);

const fastify = Fastify({
  logger: {
    level: process.env.LOG_LEVEL ?? "info",
    transport: isDev ? { target: "pino-pretty", options: { colorize: true } } : undefined,
  },
});

fastify.get("/healthz", async (_request, reply) => {
  return reply.send({ status: "ok", service: "passport-api" });
});

const verifier = createVerifier();
await registerPactAuthz(fastify, { verifier, excludePaths: ["/healthz"] });
await registerRoutes(fastify);

async function main() {
  await fastify.listen({ port, host: "0.0.0.0" });
  fastify.log.info({ port }, "passport-api listening");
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
