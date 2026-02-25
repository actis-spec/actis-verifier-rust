import type { FastifyInstance } from "fastify";

export async function registerWebhook(app: FastifyInstance): Promise<void> {
  app.post("/v1/webhooks/stripe", { config: { rawBody: true } }, async (request, reply) => {
    return reply.status(200).send({ received: true });
  });
}
