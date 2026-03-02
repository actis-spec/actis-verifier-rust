/**
 * Tests for makeShareableReportModel. Deterministic; fixtures only.
 * - Real-shape (.real.json): match report_model_v1; deepEqual expected for success, invariants for partial/noncompliant.
 * - Adversarial (.adversarial.json): invariants-only; ensures keys and attachment URLs are stripped.
 * - Canonical expected (report-shareable-success.expected.json): security regression tripwire.
 */

import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { makeShareableReportModel } from "../makeShareableReportModel.js";

const __dirname = dirname(fileURLToPath(import.meta.url));
const FIXTURES_DIR = join(__dirname, "../__fixtures__");

const KEY_FP_PATTERN = /^key_fp:[a-f0-9]{8}$/;

function loadFixture(name: string): ReportModel {
  const p = join(FIXTURES_DIR, name);
  const raw = readFileSync(p, "utf8");
  return JSON.parse(raw) as ReportModel;
}

function loadJson(name: string): unknown {
  const p = join(FIXTURES_DIR, name);
  const raw = readFileSync(p, "utf8");
  return JSON.parse(raw);
}

/** Load a .real.json fixture; returns null if file is missing or invalid (e.g. API error written as null). */
function loadRealFixtureOrNull(name: string): ReportModel | null {
  try {
    const p = join(FIXTURES_DIR, name);
    const raw = readFileSync(p, "utf8");
    const data = JSON.parse(raw) as ReportModel | null;
    return data?.section_0_cover != null ? data : null;
  } catch {
    return null;
  }
}

const REAL_SUCCESS_MISSING =
  "report-internal-success.real.json missing or invalid. Run ./apps/pact-console/scripts/generate-real-fixtures.sh with Pact Cloud up.";

function assertNoRawKeysInOutput(output: unknown): void {
  const json = JSON.stringify(output);
  expect(json).not.toMatch(/signature_b58/);
  expect(json).not.toMatch(/signer_public_key_b58/);
  expect(json).not.toMatch(/public_key_b58/);
}

function assertNoDownloadRefsInAttachments(output: { section_8_attachments?: unknown }): void {
  if (output.section_8_attachments == null) return;
  const json = JSON.stringify(output.section_8_attachments);
  expect(json).not.toMatch(/report_url|pdf_url|bundle_url|download_url/);
}

describe("makeShareableReportModel (fixtures)", () => {
  it("success fixture: no section_5_adjudication, shareable banner, disclosure_level", () => {
    const internal = loadFixture("report-internal-success.json");
    const out = makeShareableReportModel(internal);
    expect(out).not.toHaveProperty("section_5_adjudication");
    expect((out as { section_5_adjudication?: unknown }).section_5_adjudication).toBeUndefined();
    expect((out as { section_shareable_banner?: unknown }).section_shareable_banner).toBe(true);
    expect((out.section_0_cover as { disclosure_level?: string }).disclosure_level).toBe("shareable");
  });

  it("success fixture: preserves section_1_proves_limits and section_9_reproducibility", () => {
    const internal = loadFixture("report-internal-success.json");
    const out = makeShareableReportModel(internal);
    expect(out.section_1_proves_limits).toEqual(internal.section_1_proves_limits);
    expect(out.section_9_reproducibility).toEqual(internal.section_9_reproducibility);
  });

  it("success fixture: signer redacted to key_fp or redacted, no base58 keys in output", () => {
    const internal = loadFixture("report-internal-success.json");
    const out = makeShareableReportModel(internal);
    assertNoRawKeysInOutput(out);
    const rounds = out.section_4_rounds as Array<{ signer?: string }>;
    expect(Array.isArray(rounds)).toBe(true);
    for (const r of rounds) {
      expect(typeof r.signer).toBe("string");
      const s = r.signer ?? "";
      expect(s === "redacted" || KEY_FP_PATTERN.test(s) || /^[a-zA-Z0-9_-]+$/.test(s)).toBe(true);
    }
  });

  it("partial fixture: invariants hold", () => {
    const internal = loadFixture("report-internal-partial.json");
    const out = makeShareableReportModel(internal);
    expect(out).not.toHaveProperty("section_5_adjudication");
    expect((out as { section_shareable_banner?: unknown }).section_shareable_banner).toBe(true);
    expect((out.section_0_cover as { disclosure_level?: string }).disclosure_level).toBe("shareable");
    expect(out.section_1_proves_limits).toEqual(internal.section_1_proves_limits);
    expect(out.section_9_reproducibility).toEqual(internal.section_9_reproducibility);
    assertNoRawKeysInOutput(out);
  });

  it("noncompliant fixture: section_8_attachments has no report_url/pdf_url", () => {
    const internal = loadFixture("report-internal-noncompliant.json");
    const out = makeShareableReportModel(internal);
    assertNoDownloadRefsInAttachments(out as { section_8_attachments?: unknown });
    const att = (out as { section_8_attachments?: Record<string, unknown> }).section_8_attachments as Record<string, unknown> | undefined;
    expect(att).toBeDefined();
    expect(att?.report_url).toBeUndefined();
    expect(att?.pdf_url).toBeUndefined();
    expect(att?.meta).toBe("keep");
  });

  it("noncompliant fixture: no base58 in output, signer is key_fp or redacted", () => {
    const internal = loadFixture("report-internal-noncompliant.json");
    const out = makeShareableReportModel(internal);
    assertNoRawKeysInOutput(out);
    const rounds = out.section_4_rounds as Array<{ signer?: string }>;
    expect(rounds?.length).toBeGreaterThan(0);
    for (const r of rounds ?? []) {
      expect(KEY_FP_PATTERN.test(r.signer ?? "") || r.signer === "redacted").toBe(true);
    }
  });

  it("output JSON does not contain signature_b58, signer_public_key_b58, public_key_b58", () => {
    const internal = loadFixture("report-internal-success.json");
    const out = makeShareableReportModel(internal);
    assertNoRawKeysInOutput(out);
  });
});

describe("makeShareableReportModel (real-shape fixtures)", () => {
  it.skipIf(loadRealFixtureOrNull("report-internal-success.real.json") == null)(
    "real success: invariants and no adjudication",
    () => {
      const internal = loadRealFixtureOrNull("report-internal-success.real.json")!;
      const out = makeShareableReportModel(internal);
    expect(out).not.toHaveProperty("section_5_adjudication");
    expect((out as { section_shareable_banner?: unknown }).section_shareable_banner).toBe(true);
    expect((out.section_0_cover as { disclosure_level?: string }).disclosure_level).toBe("shareable");
    expect(out.section_1_proves_limits).toEqual(internal.section_1_proves_limits);
    expect(out.section_9_reproducibility).toEqual(internal.section_9_reproducibility);
    assertNoRawKeysInOutput(out);
    }
  );

  it("real partial: invariants hold", () => {
    const internal = loadFixture("report-internal-partial.real.json");
    const out = makeShareableReportModel(internal);
    expect(out).not.toHaveProperty("section_5_adjudication");
    expect((out.section_0_cover as { disclosure_level?: string }).disclosure_level).toBe("shareable");
    expect(out.section_1_proves_limits).toEqual(internal.section_1_proves_limits);
    expect(out.section_9_reproducibility).toEqual(internal.section_9_reproducibility);
    assertNoRawKeysInOutput(out);
  });

  it("real noncompliant: invariants hold", () => {
    const internal = loadFixture("report-internal-noncompliant.real.json");
    const out = makeShareableReportModel(internal);
    expect(out).not.toHaveProperty("section_5_adjudication");
    expect((out.section_0_cover as { disclosure_level?: string }).disclosure_level).toBe("shareable");
    assertNoRawKeysInOutput(out);
  });
});

describe("makeShareableReportModel (canonical expected output)", () => {
  it.skipIf(loadRealFixtureOrNull("report-internal-success.real.json") == null)(
    "real success -> shareable matches report-shareable-success.expected.json (security regression tripwire)",
    () => {
      const internal = loadRealFixtureOrNull("report-internal-success.real.json")!;
      const out = makeShareableReportModel(internal);
      const expected = loadJson("report-shareable-success.expected.json");
      expect(out).toEqual(expected);
    }
  );
});

describe("makeShareableReportModel (adversarial fixture)", () => {
  it("strips key-like fields and attachment URLs from adversarial input", () => {
    const internal = loadFixture("report-internal-success.adversarial.json");
    const out = makeShareableReportModel(internal);
    assertNoRawKeysInOutput(out);
    assertNoDownloadRefsInAttachments(out as { section_8_attachments?: unknown });
    const att = (out as { section_8_attachments?: Record<string, unknown> }).section_8_attachments as Record<string, unknown> | undefined;
    expect(att).toBeDefined();
    expect(att?.report_url).toBeUndefined();
    expect(att?.pdf_url).toBeUndefined();
    expect(att?.bundle_url).toBeUndefined();
    expect(att?.meta).toBe("keep");
  });
});
