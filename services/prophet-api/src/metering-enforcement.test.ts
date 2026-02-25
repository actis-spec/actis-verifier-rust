/**
 * Tests for metering enforcement: 429 on quota exceeded, 403 on feature_not_enabled.
 * Mocks billing verify-key and metering check-and-record.
 */

import { describe, it, expect, beforeAll, afterEach, vi } from "vitest";
import { readFileSync, existsSync } from "node:fs";
import { join, resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import Fastify from "fastify";
import fastifyMultipart from "@fastify/multipart";
import FormData from "form-data";
import { registerRoutes } from "./routes.js";

const __dirname = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(__dirname, "../../..");

function getPackPath(): string | null {
  const candidates = [
    join(repoRoot, "design_partner_bundle", "packs", "auditor_pack_success.zip"),
    join(repoRoot, "design_partner_bundle", "demo", "h5-golden", "success", "auditor_pack_success.zip"),
  ];
  for (const p of candidates) {
    if (existsSync(p)) return p;
  }
  return null;
}

async function buildApp() {
  const app = Fastify({ logger: false });
  await app.register(fastifyMultipart, { limits: { fileSize: 50 * 1024 * 1024 } });
  await registerRoutes(app);
  return app;
}

describe("metering enforcement", () => {
  let app: Awaited<ReturnType<typeof buildApp>>;
  let packPath: string | null;
  const originalFetch = globalThis.fetch;

  beforeAll(async () => {
    app = await buildApp();
    packPath = getPackPath();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    globalThis.fetch = originalFetch;
  });

  it("returns 401 missing_api_key when x-api-key is missing and does not call verifier or metering", async () => {
    const fetchSpy = vi.fn();
    globalThis.fetch = fetchSpy;

    const form = new FormData();
    form.append("pack", Buffer.from([]), { filename: "empty.zip" });
    const res = await app.inject({
      method: "POST",
      url: "/v1/prophet/from-auditor-pack",
      headers: form.getHeaders(),
      payload: form.getBuffer(),
    });

    expect(res.statusCode).toBe(401);
    const body = res.json();
    expect(body.error).toBe("missing_api_key");
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("returns 401 missing_api_key when x-api-key is empty string and does not call billing or metering", async () => {
    const fetchSpy = vi.fn();
    globalThis.fetch = fetchSpy;

    const form = new FormData();
    form.append("pack", Buffer.from([]), { filename: "empty.zip" });
    const res = await app.inject({
      method: "POST",
      url: "/v1/prophet/from-auditor-pack",
      headers: { ...form.getHeaders(), "x-api-key": "" },
      payload: form.getBuffer(),
    });

    expect(res.statusCode).toBe(401);
    expect(res.json().error).toBe("missing_api_key");
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("sends api_key in body and x-api-key header to billing verify-key and succeeds", async () => {
    if (!packPath) return;
    let verifyKeyInit: RequestInit | undefined;
    globalThis.fetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = typeof input === "string" ? input : (input as Request).url;
      if (url.includes("/v1/verify-key")) {
        verifyKeyInit = init;
        return new Response(JSON.stringify({ org_id: "test-org" }), { status: 200, headers: { "Content-Type": "application/json" } });
      }
      if (url.includes("/v1/usage/check-and-record")) {
        return new Response(
          JSON.stringify({ allowed: true, limit: 10, used: 1, period_end: "2025-02-28T23:59:59.999Z" }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      }
      return originalFetch(input as RequestInfo);
    }) as typeof fetch;

    const zipBuffer = readFileSync(packPath);
    const form = new FormData();
    form.append("pack", zipBuffer, { filename: "auditor_pack_success.zip" });
    const payload = form.getBuffer();
    const headers = { ...form.getHeaders(), "x-api-key": "test-key" };

    const res = await app.inject({
      method: "POST",
      url: "/v1/prophet/from-auditor-pack",
      headers,
      payload,
    });

    expect(res.statusCode).toBe(200);
    expect(verifyKeyInit).toBeDefined();
    const h = (verifyKeyInit as RequestInit).headers as Record<string, string> | Headers;
    const contentType =
      typeof (h as Headers)?.get === "function"
        ? (h as Headers).get("content-type") ?? (h as Headers).get("Content-Type")
        : (h as Record<string, string>)?.["Content-Type"] ?? (h as Record<string, string>)?.["content-type"];
    const apiKeyHeader =
      typeof (h as Headers)?.get === "function" ? (h as Headers).get("x-api-key") : (h as Record<string, string>)?.["x-api-key"];
    expect(String(contentType ?? "")).toMatch(/application\/json/i);
    expect(apiKeyHeader).toBe("test-key");
    const body = (verifyKeyInit as RequestInit).body as string;
    const parsed = JSON.parse(body) as { api_key?: string };
    expect(parsed.api_key).toBe("test-key");
  });

  it("returns 429 and upgrade_url when metering returns allowed:false reason quota", async () => {
    if (!packPath) return;
    globalThis.fetch = vi.fn(async (input: RequestInfo | URL) => {
      const url = typeof input === "string" ? input : (input as Request).url;
      if (url.includes("/v1/verify-key")) {
        return new Response(JSON.stringify({ org_id: "test-org" }), { status: 200, headers: { "Content-Type": "application/json" } });
      }
      if (url.includes("/v1/usage/check-and-record")) {
        return new Response(
          JSON.stringify({
            allowed: false,
            reason: "quota",
            limit: 10,
            used: 10,
            period_start: "2025-02-01T00:00:00.000Z",
            period_end: "2025-02-28T23:59:59.999Z",
          }),
          { status: 429, headers: { "Content-Type": "application/json" } }
        );
      }
      return originalFetch(input as RequestInfo);
    }) as typeof fetch;

    const zipBuffer = readFileSync(packPath);
    const form = new FormData();
    form.append("pack", zipBuffer, { filename: "auditor_pack_success.zip" });
    const payload = form.getBuffer();
    const headers = { ...form.getHeaders(), "x-api-key": "test-key" };

    const res = await app.inject({
      method: "POST",
      url: "/v1/prophet/from-auditor-pack",
      headers,
      payload,
    });

    expect(res.statusCode).toBe(429);
    const body = res.json();
    expect(body.error).toBe("quota_exceeded");
    expect(body.limit).toBe(10);
    expect(body.used).toBe(10);
    expect(body.upgrade_url).toBeDefined();
    expect(body.message).toMatch(/quota|Upgrade/i);
  });

  it("returns 403 and upgrade hint when metering returns allowed:false reason feature", async () => {
    if (!packPath) return;
    globalThis.fetch = vi.fn(async (input: RequestInfo | URL) => {
      const url = typeof input === "string" ? input : (input as Request).url;
      if (url.includes("/v1/verify-key")) {
        return new Response(JSON.stringify({ org_id: "test-org" }), { status: 200, headers: { "Content-Type": "application/json" } });
      }
      if (url.includes("/v1/usage/check-and-record")) {
        return new Response(
          JSON.stringify({
            allowed: false,
            reason: "feature",
            limit: 0,
            used: 0,
            period_start: "",
            period_end: "",
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      }
      return originalFetch(input as RequestInfo);
    }) as typeof fetch;

    const zipBuffer = readFileSync(packPath);
    const form = new FormData();
    form.append("pack", zipBuffer, { filename: "auditor_pack_success.zip" });
    const payload = form.getBuffer();
    const headers = { ...form.getHeaders(), "x-api-key": "test-key" };

    const res = await app.inject({
      method: "POST",
      url: "/v1/prophet/from-auditor-pack",
      headers,
      payload,
    });

    expect(res.statusCode).toBe(403);
    const body = res.json();
    expect(body.error).toBe("feature_not_enabled");
    expect(body.upgrade_url).toBeDefined();
    expect(body.message).toMatch(/Builder|feature|plan/i);
  });

  it("returns 503 metering_unavailable when metering request fails and METERING_FAIL_OPEN is unset (default false)", async () => {
    if (!packPath) return;
    const origEnv = process.env.METERING_FAIL_OPEN;
    delete process.env.METERING_FAIL_OPEN;

    globalThis.fetch = vi.fn(async (input: RequestInfo | URL) => {
      const url = typeof input === "string" ? input : (input as Request).url;
      if (url.includes("/v1/verify-key")) {
        return new Response(JSON.stringify({ org_id: "test-org" }), { status: 200, headers: { "Content-Type": "application/json" } });
      }
      if (url.includes("/v1/usage/check-and-record")) {
        throw new Error("network error");
      }
      return originalFetch(input as RequestInfo);
    }) as typeof fetch;

    const zipBuffer = readFileSync(packPath);
    const form = new FormData();
    form.append("pack", zipBuffer, { filename: "auditor_pack_success.zip" });
    const payload = form.getBuffer();
    const headers = { ...form.getHeaders(), "x-api-key": "test-key" };

    const res = await app.inject({
      method: "POST",
      url: "/v1/prophet/from-auditor-pack",
      headers,
      payload,
    });

    if (typeof origEnv !== "undefined") process.env.METERING_FAIL_OPEN = origEnv;

    expect(res.statusCode).toBe(503);
    const body = res.json();
    expect(body.error).toBe("metering_unavailable");
  });

  it("returns 200 when metering request fails and METERING_FAIL_OPEN=true", async () => {
    if (!packPath) return;
    const origEnv = process.env.METERING_FAIL_OPEN;
    process.env.METERING_FAIL_OPEN = "true";

    globalThis.fetch = vi.fn(async (input: RequestInfo | URL) => {
      const url = typeof input === "string" ? input : (input as Request).url;
      if (url.includes("/v1/verify-key")) {
        return new Response(JSON.stringify({ org_id: "test-org" }), { status: 200, headers: { "Content-Type": "application/json" } });
      }
      if (url.includes("/v1/usage/check-and-record")) {
        throw new Error("network error");
      }
      return originalFetch(input as RequestInfo);
    }) as typeof fetch;

    const zipBuffer = readFileSync(packPath);
    const form = new FormData();
    form.append("pack", zipBuffer, { filename: "auditor_pack_success.zip" });
    const payload = form.getBuffer();
    const headers = { ...form.getHeaders(), "x-api-key": "test-key" };

    const res = await app.inject({
      method: "POST",
      url: "/v1/prophet/from-auditor-pack",
      headers,
      payload,
    });

    if (typeof origEnv !== "undefined") process.env.METERING_FAIL_OPEN = origEnv;
    else delete process.env.METERING_FAIL_OPEN;

    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.schema).toBe("pact.prophet_response.v1");
  });

  it("calls metering twice with different idempotency_key when two requests send different x-request-id (per-run billing)", async () => {
    if (!packPath) return;
    const meteringBodies: { idempotency_key: string; request_id?: string }[] = [];
    globalThis.fetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = typeof input === "string" ? input : (input as Request).url;
      if (url.includes("/v1/verify-key")) {
        return new Response(JSON.stringify({ org_id: "test-org" }), { status: 200, headers: { "Content-Type": "application/json" } });
      }
      if (url.includes("/v1/usage/check-and-record")) {
        if (init?.body && typeof init.body === "string") {
          const parsed = JSON.parse(init.body) as { idempotency_key?: string; request_id?: string };
          meteringBodies.push({ idempotency_key: parsed.idempotency_key ?? "", request_id: parsed.request_id });
        }
        return new Response(
          JSON.stringify({
            allowed: true,
            limit: 10,
            used: meteringBodies.length,
            period_end: "2025-02-28T23:59:59.999Z",
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      }
      return originalFetch(input as RequestInfo);
    }) as typeof fetch;

    const zipBuffer = readFileSync(packPath);
    const form1 = new FormData();
    form1.append("pack", zipBuffer, { filename: "auditor_pack_success.zip" });
    const payload1 = form1.getBuffer();
    const headers1 = { ...form1.getHeaders(), "x-api-key": "test-key", "x-request-id": "req-id-1" };

    const res1 = await app.inject({
      method: "POST",
      url: "/v1/prophet/from-auditor-pack",
      headers: headers1,
      payload: payload1,
    });
    expect(res1.statusCode).toBe(200);

    const form2 = new FormData();
    form2.append("pack", zipBuffer, { filename: "auditor_pack_success.zip" });
    const payload2 = form2.getBuffer();
    const headers2 = { ...form2.getHeaders(), "x-api-key": "test-key", "x-request-id": "req-id-2" };

    const res2 = await app.inject({
      method: "POST",
      url: "/v1/prophet/from-auditor-pack",
      headers: headers2,
      payload: payload2,
    });
    expect(res2.statusCode).toBe(200);

    expect(meteringBodies).toHaveLength(2);
    expect(meteringBodies[0].idempotency_key).toBe("req-id-1");
    expect(meteringBodies[1].idempotency_key).toBe("req-id-2");
    expect(meteringBodies[0].request_id).toBe("req-id-1");
    expect(meteringBodies[1].request_id).toBe("req-id-2");
  });
});
