/**
 * Integration test: create org, create api key, assert key_hash = sha256(api_key), verify-key via header and body.
 * Requires DB (e.g. DATABASE_URL or default postgres://pact:pact@localhost:5433/pact).
 * For clean state: delete from api_keys; delete from orgs; or recreate DB.
 */

import { describe, it, expect, beforeAll } from "vitest";
import Fastify from "fastify";
import { registerRoutes } from "./routes.js";
import { getPool, getApiKeyById } from "./db.js";
import { hashApiKey } from "./api_key_hash.js";
import { runMigrations } from "./migrate.js";

async function buildApp() {
  const app = Fastify({ logger: false });
  await registerRoutes(app);
  return app;
}

describe("API key hashing integration", () => {
  let app: Awaited<ReturnType<typeof buildApp>>;

  beforeAll(async () => {
    await runMigrations();
    app = await buildApp();
  });

  it("create org, create api key, key_hash = sha256(api_key), verify-key ok via header and body", async () => {
    const orgRes = await app.inject({
      method: "POST",
      url: "/v1/orgs",
      payload: { name: "Key Hash Test Org" },
    });
    expect(orgRes.statusCode).toBe(201);
    const org = orgRes.json() as { id: string };
    const org_id = org.id;

    const keyRes = await app.inject({
      method: "POST",
      url: "/v1/api-keys",
      payload: { org_id },
    });
    expect(keyRes.statusCode).toBe(201);
    const keyPayload = keyRes.json() as { id: string; api_key: string; org_id: string };
    const { id: key_id, api_key } = keyPayload;
    expect(api_key).toBeDefined();
    expect(key_id).toBeDefined();

    const expectedHash = hashApiKey(api_key);
    const pool = getPool();
    const client = await pool.connect();
    let row: { key_hash: string; key_prefix: string } | null;
    try {
      row = await getApiKeyById(client, key_id);
    } finally {
      client.release();
    }
    expect(row).not.toBeNull();
    expect((row as { key_hash: string }).key_hash).toBe(expectedHash);

    const verifyHeader = await app.inject({
      method: "POST",
      url: "/v1/verify-key",
      headers: { "content-type": "application/json", "x-api-key": api_key },
      payload: {},
    });
    expect(verifyHeader.statusCode).toBe(200);
    const headerBody = verifyHeader.json() as { ok: boolean; org_id: string };
    expect(headerBody.ok).toBe(true);
    expect(headerBody.org_id).toBe(org_id);

    const verifyBody = await app.inject({
      method: "POST",
      url: "/v1/verify-key",
      headers: { "content-type": "application/json" },
      payload: { api_key },
    });
    expect(verifyBody.statusCode).toBe(200);
    const bodyPayload = verifyBody.json() as { ok: boolean; org_id: string };
    expect(bodyPayload.ok).toBe(true);
    expect(bodyPayload.org_id).toBe(org_id);
  });
});
