/**
 * Unit tests for POST /v1/verify-key: api_key from header or body, 400/401 responses.
 */

import { describe, it, expect, beforeEach, vi } from "vitest";
import Fastify from "fastify";
import { registerRoutes } from "./routes.js";

const mockClient = { release: () => {} };

vi.mock("./db.js", () => ({
  getPool: () => ({ connect: () => Promise.resolve(mockClient) }),
  getOrgIdByKeyHash: vi.fn(),
  getOrgById: vi.fn(),
  createOrg: vi.fn(),
  getEntitlementsByOrgId: vi.fn(),
  createApiKey: vi.fn(),
  getPlanById: vi.fn(),
}));

import { getOrgIdByKeyHash, getOrgById, createOrg, createApiKey } from "./db.js";

async function buildApp() {
  const app = Fastify({ logger: false });
  await registerRoutes(app);
  return app;
}

describe("POST /v1/verify-key", () => {
  let app: Awaited<ReturnType<typeof buildApp>>;

  beforeEach(async () => {
    vi.mocked(getOrgIdByKeyHash).mockReset();
    vi.mocked(getOrgById).mockReset();
    app = await buildApp();
  });

  it("Case A: accepts api_key via x-api-key header and returns org_id and plan_id", async () => {
    vi.mocked(getOrgIdByKeyHash).mockResolvedValue({ org_id: "org-uuid-1", scopes: ["read", "write"] });
    vi.mocked(getOrgById).mockResolvedValue({ id: "org-uuid-1", name: "Test", stripe_customer_id: null, plan_id: "builder" } as never);

    const res = await app.inject({
      method: "POST",
      url: "/v1/verify-key",
      headers: { "content-type": "application/json", "x-api-key": "my-secret-key" },
      payload: {},
    });

    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.ok).toBe(true);
    expect(body.org_id).toBe("org-uuid-1");
    expect(body.plan_id).toBe("builder");
  });

  it("Case B: accepts api_key via JSON body and returns org_id", async () => {
    vi.mocked(getOrgIdByKeyHash).mockResolvedValue({ org_id: "org-uuid-2", scopes: ["read", "write"] });
    vi.mocked(getOrgById).mockResolvedValue({ id: "org-uuid-2", name: "Org2", stripe_customer_id: null, plan_id: "free" } as never);

    const res = await app.inject({
      method: "POST",
      url: "/v1/verify-key",
      headers: { "content-type": "application/json" },
      payload: { api_key: "body-api-key" },
    });

    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.ok).toBe(true);
    expect(body.org_id).toBe("org-uuid-2");
    expect(body.plan_id).toBe("free");
  });

  it("Case C: missing api_key returns 400 missing_api_key", async () => {
    const res = await app.inject({
      method: "POST",
      url: "/v1/verify-key",
      headers: { "content-type": "application/json" },
      payload: {},
    });

    expect(res.statusCode).toBe(400);
    const body = res.json();
    expect(body.error).toBe("missing_api_key");
  });

  it("Case D: invalid or revoked key returns 401 invalid_api_key", async () => {
    vi.mocked(getOrgIdByKeyHash).mockResolvedValue(null);

    const res = await app.inject({
      method: "POST",
      url: "/v1/verify-key",
      headers: { "content-type": "application/json", "x-api-key": "invalid-key" },
      payload: {},
    });

    expect(res.statusCode).toBe(401);
    const body = res.json();
    expect(body.error).toBe("invalid_api_key");
  });

  it("create org, create api key, verify-key with header and body both return same org_id", async () => {
    let storedKeyHash: string | null = null;
    vi.mocked(createOrg).mockResolvedValue({
      id: "test-org-1",
      name: "Test Org",
      stripe_customer_id: null,
      plan_id: "free",
    } as never);
    vi.mocked(getOrgById).mockResolvedValue({
      id: "test-org-1",
      name: "Test Org",
      stripe_customer_id: null,
      plan_id: "free",
    } as never);
    vi.mocked(createApiKey).mockImplementation((_, params) => {
      storedKeyHash = params.key_hash;
      return Promise.resolve({ id: params.id });
    });
    vi.mocked(getOrgIdByKeyHash).mockImplementation((_, keyHash) =>
      Promise.resolve(storedKeyHash && keyHash === storedKeyHash ? { org_id: "test-org-1", scopes: ["read", "write"] } : null)
    );

    const orgRes = await app.inject({
      method: "POST",
      url: "/v1/orgs",
      payload: { name: "Test Org" },
    });
    expect(orgRes.statusCode).toBe(201);
    const { id: org_id } = orgRes.json() as { id: string };

    const keyRes = await app.inject({
      method: "POST",
      url: "/v1/api-keys",
      payload: { org_id },
    });
    expect(keyRes.statusCode).toBe(201);
    const { api_key } = keyRes.json() as { api_key: string };
    expect(api_key).toBeDefined();

    const verifyHeader = await app.inject({
      method: "POST",
      url: "/v1/verify-key",
      headers: { "content-type": "application/json", "x-api-key": api_key },
      payload: {},
    });
    expect(verifyHeader.statusCode).toBe(200);
    const headerBody = verifyHeader.json() as { ok: boolean; org_id: string };
    expect(headerBody.ok).toBe(true);
    expect(headerBody.org_id).toBe("test-org-1");

    const verifyBody = await app.inject({
      method: "POST",
      url: "/v1/verify-key",
      headers: { "content-type": "application/json" },
      payload: { api_key },
    });
    expect(verifyBody.statusCode).toBe(200);
    const bodyPayload = verifyBody.json() as { ok: boolean; org_id: string };
    expect(bodyPayload.ok).toBe(true);
    expect(bodyPayload.org_id).toBe("test-org-1");
  });
});
