import "dotenv/config";
import Fastify from "fastify";
import fastifyCors from "@fastify/cors";
import fastifyMultipart from "@fastify/multipart";
import { registerRoutes } from "./routes.js";

const isDev = process.env.NODE_ENV !== "production";
const port = Number(process.env.PORT ?? 4005);

const fastify = Fastify({
  logger: {
    level: process.env.LOG_LEVEL ?? "info",
    transport: isDev ? { target: "pino-pretty", options: { colorize: true } } : undefined,
  },
});

await fastify.register(fastifyCors, {
  origin: true,
  allowedHeaders: ["Content-Type", "Accept"],
});
await fastify.register(fastifyMultipart, { limits: { fileSize: 100 * 1024 * 1024 } }); // 100 MB
await registerRoutes(fastify);

async function main() {
  await fastify.listen({ port, host: "0.0.0.0" });
  fastify.log.info({ port }, "pact-cloud listening");
}

process.on("SIGINT", () => {
  fastify.log.info("SIGINT, closing");
  fastify.close().then(() => process.exit(0));
});
process.on("SIGTERM", () => {
  fastify.log.info("SIGTERM, closing");
  fastify.close().then(() => process.exit(0));
});

main().catch((err) => {
  fastify.log.fatal(err);
  process.exit(1);
});
