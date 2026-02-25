/**
 * POST /v1/prophet/from-auditor-pack tests.
 * Uses a pack zip from design_partner_bundle/packs or creates one via verifier CLI.
 */

import { describe, it, expect, beforeAll, afterEach, vi } from "vitest";
import { readFileSync, existsSync } from "node:fs";
import { join, resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import Fastify from "fastify";
import fastifyMultipart from "@fastify/multipart";
import FormData from "form-data";
import { registerRoutes } from "./routes.js";
import { buildProphetSummaryV1 } from "./prophet-summary.js";
import type { ProphetSnapshotV1 } from "@pact/prophet";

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

const originalFetch = globalThis.fetch;

function mockBillingAndMeteringOk() {
  globalThis.fetch = vi.fn(async (input: RequestInfo | URL) => {
    const url = typeof input === "string" ? input : (input as Request).url;
    if (String(url).includes("/v1/verify-key")) {
      return new Response(JSON.stringify({ org_id: "test-org" }), { status: 200, headers: { "Content-Type": "application/json" } });
    }
    if (String(url).includes("/v1/usage/check-and-record")) {
      return new Response(
        JSON.stringify({ allowed: true, limit: 10, used: 0, period_end: "2025-02-28T23:59:59.999Z" }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    }
    return originalFetch(input as RequestInfo);
  }) as typeof fetch;
}

describe("POST /v1/prophet/from-auditor-pack", () => {
  let app: Awaited<ReturnType<typeof buildApp>>;
  let packPath: string | null;

  beforeAll(async () => {
    app = await buildApp();
    packPath = getPackPath();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    globalThis.fetch = originalFetch;
  });

  it("returns 400 when no file is sent", async () => {
    mockBillingAndMeteringOk();
    const form = new FormData();
    form.append("other", "value");
    const res = await app.inject({
      method: "POST",
      url: "/v1/prophet/from-auditor-pack",
      headers: { ...form.getHeaders(), "x-api-key": "test-key" },
      payload: form.getBuffer(),
    });
    expect(res.statusCode).toBe(400);
  });

  it("returns 200 with prophet_snapshot and summary when pack is valid (deterministic)", async () => {
    if (!packPath) {
      // Skip when fixture not present (e.g. design_partner_bundle not generated)
      return;
    }
    mockBillingAndMeteringOk();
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
    const body = res.json();
    expect(body.schema).toBe("pact.prophet_response.v1");
    expect(body.prophet_snapshot).toBeDefined();
    expect(body.prophet_snapshot.schema_version).toBe("prophet_snapshot_v1");
    expect(body.prophet_summary).toBeDefined();
    expect(body.prophet_summary.schema).toBe("pact.prophet_summary.v1");
    expect(body.prophet_summary.snapshot_quality).toBeDefined();
    expect(body.prophet_summary.top_contexts).toBeDefined();
    expect(body.prophet_summary.quality_gate).toBeDefined();
    expect(Array.isArray(body.prophet_summary.quality_gate.passed)).toBe(true);
    expect(Array.isArray(body.prophet_summary.quality_gate.failed)).toBe(true);
    expect(body.prophet_summary.warnings).toBeDefined();
    expect(body.prophet_summary.explanation).toBeDefined();
    expect(body.pack).toBeDefined();
    expect(body.pack.pack_hash).toBeDefined();
    expect(body.pack.filename).toBe("auditor_pack_success.zip");
    expect(body.prophet_snapshot_recomputed_hash).toBeDefined();
    expect(typeof body.prophet_snapshot_recomputed_hash).toBe("string");
    expect(body.prophet_snapshot_recomputed_hash.length).toBeGreaterThan(0);
    expect(typeof body.prophet_snapshot_hash_match).toBe("boolean");
    expect(body.verifier_summary).toBeDefined();
    expect(typeof body.verifier_summary.ok).toBe("boolean");
    expect(typeof body.verifier_summary.checksums_ok).toBe("boolean");
    expect(typeof body.verifier_summary.recompute_ok).toBe("boolean");
    expect(typeof body.verifier_summary.constitution_ok).toBe("boolean");
    expect(typeof body.verifier_summary.prophet_present).toBe("boolean");
    expect(body.verifier_summary.prophet_schema_ok).toBeDefined();
    expect(body.verifier_summary.prophet_hash_ok).toBeDefined();
    expect(body.verifier_summary.prophet_spotcheck_ok).toBeDefined();
    expect(body.verifier_summary.ok).toBe(true);
    expect(body.verifier_summary.checksums_ok).toBe(true);
    expect(body.verifier_summary.recompute_ok).toBe(true);
    expect(body.verifier_summary.prophet_present).toBe(true);

    // Deterministic: same pack twice yields same prophet_snapshot_recomputed_hash
    mockBillingAndMeteringOk();
    const res2 = await app.inject({
      method: "POST",
      url: "/v1/prophet/from-auditor-pack",
      headers,
      payload,
    });
    expect(res2.statusCode).toBe(200);
    const body2 = res2.json();
    expect(body2.prophet_snapshot_recomputed_hash).toBe(body.prophet_snapshot_recomputed_hash);
    expect(body2.pack.pack_hash).toBe(body.pack.pack_hash);
  });
});

describe("prophet-summary quality rules", () => {
  it("context with n=1 and confidence=0 => context_quality LOW and snapshot_quality not HIGH", () => {
    const snapshot: ProphetSnapshotV1 = {
      schema_version: "prophet_snapshot_v1",
      prophet_spec_version: "prophet_v1",
      constitution_version: "constitution/1.0",
      subject_id: "test",
      generated_from: ["abc"],
      contexts: [
        {
          context_key_used: "L0|global",
          context_level_used: 0,
          sample_size_used: 1,
          confidence: 0,
          probability_vector: { SUCCESS: 1, POLICY_ABORT: 0, TIMEOUT: 0, DISPUTE: 0, COUNTERPARTY_FAULT: 0 },
          confidence_interval: {} as never,
          stability_score: 0,
          drift_flag: false,
          drift_magnitude: 0,
          data_sufficiency: "LOW",
          explanation: { data_sufficiency: "low" },
        },
      ],
    };
    const summary = buildProphetSummaryV1(snapshot, { integrityOk: true });
    expect(summary.top_contexts).toHaveLength(1);
    expect(summary.top_contexts[0].context_quality).toBe("LOW");
    expect(summary.top_contexts[0].sample_size_used).toBe(1);
    expect(summary.top_contexts[0].confidence).toBe(0);
    expect(summary.top_contexts[0].context_level_used).toBe(0);
    expect(summary.top_contexts[0].stability_score).toBe(0);
    expect(summary.top_contexts[0].data_sufficiency).toBe("LOW");
    expect(summary.snapshot_quality).not.toBe("HIGH");
    expect(summary.quality_gate.passed).toContain("no_drift");
    expect(summary.quality_gate.failed).toContain("no_low_context");
    expect(summary.quality_gate.failed).toContain("all_high_context");
  });

  it("n=40 all HIGH contexts => quality_gate passed no_low_context, all_high_context, no_drift", () => {
    const highContext = {
      context_key_used: "L4|test",
      context_level_used: 3,
      sample_size_used: 40,
      confidence: 0.8,
      probability_vector: { SUCCESS: 0.9, POLICY_ABORT: 0, TIMEOUT: 0.1, DISPUTE: 0, COUNTERPARTY_FAULT: 0 },
      confidence_interval: {} as never,
      stability_score: 0.8,
      drift_flag: false,
      drift_magnitude: 0,
      data_sufficiency: "HIGH",
      explanation: { data_sufficiency: "high" },
    };
    const snapshot: ProphetSnapshotV1 = {
      schema_version: "prophet_snapshot_v1",
      prophet_spec_version: "prophet_v1",
      constitution_version: "constitution/1.0",
      subject_id: "test",
      generated_from: ["abc"],
      contexts: Array.from({ length: 40 }, (_, i) => ({
        ...highContext,
        context_key_used: `L4|ctx_${i}`,
      })),
    };
    const summary = buildProphetSummaryV1(snapshot, { integrityOk: true });
    expect(summary.top_contexts.length).toBeGreaterThan(0);
    expect(summary.top_contexts.every((c) => c.context_quality === "HIGH")).toBe(true);
    expect(summary.snapshot_quality).toBe("HIGH");
    expect(summary.context_quality).toBe("HIGH");
    expect(summary.quality_gate.passed).toContain("no_low_context");
    expect(summary.quality_gate.passed).toContain("all_high_context");
    expect(summary.quality_gate.passed).toContain("no_drift");
    expect(summary.quality_gate.failed).not.toContain("no_low_context");
    expect(summary.quality_gate.failed).not.toContain("all_high_context");
    expect(summary.quality_gate.failed).not.toContain("no_drift");
  });
});
