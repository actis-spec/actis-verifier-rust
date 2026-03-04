import type { FastifyRequest, FastifyReply } from "fastify";

/**
 * Basic Bearer Token authentication for partner demo isolation.
 * Maps tokens to org_ids based on environment variables.
 */

const TOKEN_MAP = new Map<string, string>();

// Initialize token map from environment
Object.entries(process.env).forEach(([key, value]) => {
    if (key.startsWith("ORG_TOKEN_") && value) {
        const orgId = key.replace("ORG_TOKEN_", "").toLowerCase();
        TOKEN_MAP.set(value, orgId);
    }
});

export interface AuthenticatedRequest extends FastifyRequest {
    orgId?: string;
}

export async function authPreHandler(request: AuthenticatedRequest, reply: FastifyReply) {
    const authHeader = request.headers.authorization;
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
        return reply.status(401).send({
            ok: false,
            error: "unauthorized",
            message: "Missing or malformed Authorization header (Expected Bearer <token>)",
        });
    }

    const token = authHeader.substring(7);
    const orgId = TOKEN_MAP.get(token);

    if (!orgId) {
        return reply.status(401).send({
            ok: false,
            error: "unauthorized",
            message: "Invalid or unknown organization token",
        });
    }

    request.orgId = orgId;
}

export function getOrgIdFromRequest(request: FastifyRequest): string | undefined {
    return (request as AuthenticatedRequest).orgId;
}
