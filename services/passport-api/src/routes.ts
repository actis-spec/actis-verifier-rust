import type { FastifyInstance } from "fastify";

export async function registerRoutes(app: FastifyInstance): Promise<void> {
  app.get("/v1/passport/health", async (_request, reply) => {
    return reply.send({ status: "ok" });
  });
}
