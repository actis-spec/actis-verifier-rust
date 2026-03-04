/**
 * POST auditor pack to /v1/adjudicate, then GET /v1/verify/:bundleId — assert actis_status.
 * Run design_partner_bundle/setup_demo.sh (or regen:golden-packs) so packs exist.
 * Requires ORG_TOKEN_test=test-token (or any ORG_TOKEN_*) for adjudicate auth; run via npm test.
 */
import { describe, it, expect } from "vitest";
import { readFileSync, existsSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import Fastify from "fastify";
import fastifyCors from "@fastify/cors";
import fastifyMultipart from "@fastify/multipart";
import FormData from "form-data";
import { registerRoutes } from "./routes.js";

const __dirname = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(__dirname, "../../..");
function getSuccessPackPath(): string | null {
  const candidates = [
    resolve(repoRoot, "design_partner_bundle/packs/auditor_pack_success.zip"),
    resolve(repoRoot, "design_partner_bundle/demo/h5-golden/success/auditor_pack_success.zip"),
  ];
  for (const p of candidates) {
    if (existsSync(p)) return p;
  }
  return null;
}
function getTamperPackPath(): string | null {
  const p = resolve(repoRoot, "design_partner_bundle/demo/h5-golden/tamper/auditor_pack_semantic_tampered.zip");
  return existsSync(p) ? p : null;
}

async function buildApp() {
  const app = Fastify({ logger: false });
  await app.register(fastifyCors, { origin: true, allowedHeaders: ["Content-Type", "Accept", "Authorization"] });
  await app.register(fastifyMultipart, { limits: { fileSize: 100 * 1024 * 1024 } });
  await registerRoutes(app);
  return app;
}

const AUTH_HEADERS = { Authorization: "Bearer test-token" };

describe("adjudicate and verify", () => {
  it(
    "POST auditor_pack_success.zip then GET /v1/verify/:bundleId returns actis_status ACTIS_VERIFIED",
    { timeout: 15_000 },
    async () => {
      const packPath = getSuccessPackPath();
      if (!packPath) {
        console.warn("Skip: run design_partner_bundle/setup_demo.sh or regen:golden-packs to create packs");
        return;
      }
      const zipBuffer = readFileSync(packPath);
      const app = await buildApp();
      const form = new FormData();
      form.append("bundle", zipBuffer, { filename: "auditor_pack_success.zip" });
      const postRes = await app.inject({
        method: "POST",
        url: "/v1/adjudicate",
        payload: form.getBuffer(),
        headers: { ...form.getHeaders(), ...AUTH_HEADERS },
      });
      expect(postRes.statusCode).toBe(200);
      const postBody = postRes.json() as { ok?: boolean; bundle_id?: string };
      expect(postBody.ok).toBe(true);
      expect(postBody.bundle_id).toBeDefined();
      const bundleId = postBody.bundle_id!;

      const getRes = await app.inject({
        method: "GET",
        url: `/v1/verify/${bundleId}`,
      });
      expect(getRes.statusCode).toBe(200);
      const getBody = getRes.json() as { actis_status?: string; actis_version?: string };
      expect(getBody.actis_status).toBe("ACTIS_VERIFIED");
      expect(getBody.actis_version).toBe("actis/1.0");
    }
  );

  it(
    "POST auditor_pack_semantic_tampered.zip then GET /v1/verify/:bundleId returns actis_status ACTIS_NONCOMPLIANT",
    { timeout: 15_000 },
    async () => {
      const packPath = getTamperPackPath();
      if (!packPath) {
        console.warn("Skip: run design_partner_bundle/demo/h5-golden/tamper/run.sh to create tamper pack");
        return;
      }
      const zipBuffer = readFileSync(packPath);
      const app = await buildApp();
      const form = new FormData();
      form.append("bundle", zipBuffer, { filename: "auditor_pack_semantic_tampered.zip" });
      const postRes = await app.inject({
        method: "POST",
        url: "/v1/adjudicate",
        payload: form.getBuffer(),
        headers: { ...form.getHeaders(), ...AUTH_HEADERS },
      });
      expect(postRes.statusCode).toBe(200);
      const postBody = postRes.json() as { ok?: boolean; bundle_id?: string };
      expect(postBody.bundle_id).toBeDefined();
      const bundleId = postBody.bundle_id!;

      const getRes = await app.inject({
        method: "GET",
        url: `/v1/verify/${bundleId}`,
      });
      expect(getRes.statusCode).toBe(200);
      const getBody = getRes.json() as {
        actis_status?: string;
        recompute_ok?: boolean;
        mismatches?: string[];
      };
      expect(getBody.actis_status).toBe("ACTIS_NONCOMPLIANT");
      if (getBody.recompute_ok !== undefined) {
        expect(getBody.recompute_ok).toBe(false);
      }
      if (Array.isArray(getBody.mismatches) && getBody.mismatches.length > 0) {
        const hasRecomputeMismatch = getBody.mismatches.some(
          (m) => m.includes("mismatch after canonicalization") || m.includes("mismatch")
        );
        expect(hasRecomputeMismatch).toBe(true);
      }
    }
  );
});
