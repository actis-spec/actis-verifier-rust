/**
 * ACTIS report tests: neutral output only, no Pact-specific keys.
 */

import { describe, it, expect } from "vitest";
import { buildActisReport, getAllJsonKeys, hasForbiddenActisKeys, type ActisVerificationReport } from "./actis_report.js";
import type { TranscriptV4 } from "./util/transcript_types.js";
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(__dirname, "..", "..", "..");
const fixturesSuccess = resolve(repoRoot, "fixtures", "success", "SUCCESS-001-simple.json");

describe("ACTIS report", () => {
  it("buildActisReport returns only neutral fields (no dbl, prophet, passport in keys)", async () => {
    const transcript = JSON.parse(readFileSync(fixturesSuccess, "utf8")) as TranscriptV4;
    const report = await buildActisReport(transcript);
    const keys = getAllJsonKeys(report);
    const forbidden = ["dbl", "prophet", "passport"];
    for (const f of forbidden) {
      const found = keys.some((k) => k.toLowerCase().includes(f));
      expect(found, `ACTIS report must not contain key with "${f}"`).toBe(false);
    }
  });

  it("hasForbiddenActisKeys returns false for ACTIS report", async () => {
    const transcript = JSON.parse(readFileSync(fixturesSuccess, "utf8")) as TranscriptV4;
    const report = await buildActisReport(transcript);
    expect(hasForbiddenActisKeys(report)).toBe(false);
  });

  it("hasForbiddenActisKeys returns true for object with dbl key", () => {
    expect(hasForbiddenActisKeys({ dbl_determination: "NO_FAULT" })).toBe(true);
    expect(hasForbiddenActisKeys({ responsibility: { dbl_version: "dbl/2.0" } })).toBe(true);
  });

  it("hasForbiddenActisKeys returns true for object with prophet key", () => {
    expect(hasForbiddenActisKeys({ prophet_snapshot: {} })).toBe(true);
  });

  it("hasForbiddenActisKeys returns true for object with passport key", () => {
    expect(hasForbiddenActisKeys({ passport_score: 0.5 })).toBe(true);
  });

  it("report has required ACTIS shape", async () => {
    const transcript = JSON.parse(readFileSync(fixturesSuccess, "utf8")) as TranscriptV4;
    const report = await buildActisReport(transcript);
    expect(report).toHaveProperty("actis_version", "1.0");
    expect(report).toHaveProperty("integrity_status");
    expect(["VALID", "TAMPERED", "INDETERMINATE"]).toContain(report.integrity_status);
    expect(report).toHaveProperty("signatures_ok");
    expect(typeof report.signatures_ok).toBe("boolean");
    expect(report).toHaveProperty("hash_chain_ok");
    expect(report).toHaveProperty("schema_ok");
    expect(report).toHaveProperty("replay_ok");
    expect(Array.isArray(report.warnings)).toBe(true);
  });

  it("success fixture yields VALID integrity_status", async () => {
    const transcript = JSON.parse(readFileSync(fixturesSuccess, "utf8")) as TranscriptV4;
    const report = await buildActisReport(transcript);
    expect(report.integrity_status).toBe("VALID");
    expect(report.signatures_ok).toBe(true);
    expect(report.hash_chain_ok).toBe(true);
    expect(report.replay_ok).toBe(true);
  });
});

describe("ACTIS report fixture: no Pact-specific keys", () => {
  it("ACTIS report JSON fixture must not contain dbl, prophet, or passport in any key", async () => {
    const transcript = JSON.parse(readFileSync(fixturesSuccess, "utf8")) as TranscriptV4;
    const report = await buildActisReport(transcript);
    const json = JSON.stringify(report);
    const parsed = JSON.parse(json) as ActisVerificationReport;
    expect(hasForbiddenActisKeys(parsed)).toBe(false);
  });

  it("committed ACTIS fixture actis_report_success.json must not contain dbl, prophet, or passport in keys", () => {
    const fixturePath = resolve(__dirname, "__tests__", "fixtures", "actis_report_success.json");
    const raw = readFileSync(fixturePath, "utf8");
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    expect(hasForbiddenActisKeys(parsed), "ACTIS fixture must not contain Pact-specific keys (dbl, prophet, passport)").toBe(false);
  });
});
