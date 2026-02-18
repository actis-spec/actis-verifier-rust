/**
 * Minimal repro: Browser (Viewer) vs Node failure_event transcript_hash parity.
 *
 * 1) Load transcript from pack (PACT-101 policy_abort) or fixture that has failure_event.
 * 2) Node: recompute failure_event transcript_hash using canonical verifier function; assert equals stored.
 * 3) Viewer-style: same canonical string, hashed with crypto.subtle (same as Evidence Viewer); assert equals Node hash.
 *
 * Current results:
 * - "Viewer-style hash equals Node hash" passes: same canonical input => same hash (Node crypto vs crypto.subtle).
 * - "Node recompute matches stored" and "full parity" fail: fixture/pack stored hash was produced by different
 *   canonical (fixture generator uses SDK canonical + failure_event:undefined; verifier omits keys). That mismatch
 *   is why the Viewer shows "failure_event transcript_hash did not match computed transcript hash".
 * Goal: regression test so if Viewer and Node hashing ever diverge, the second test fails.
 */

import { describe, it, expect } from "vitest";
import { readFileSync, existsSync } from "fs";
import { resolve, dirname } from "path";
import { fileURLToPath } from "url";
import { createHash } from "node:crypto";
import JSZip from "jszip";
import * as transcriptHash from "../transcript_hash.js";
import { computeFailureEventTranscriptHash } from "../replay.js";
import type { TranscriptV4 } from "../transcript_types.js";

const getTranscriptHashCanonical = transcriptHash.getTranscriptHashCanonical;

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
// Fixture next to test (verifier canonical hashes; synced from repo fixtures/failures via scripts/update_pact101_fixture.ts)
const PACT101_FIXTURE_PATH = resolve(__dirname, "fixtures/PACT-101-policy-violation.json");

function loadTranscriptFromFixture(): TranscriptV4 {
  const content = readFileSync(PACT101_FIXTURE_PATH, "utf8");
  return JSON.parse(content) as TranscriptV4;
}

const verifierRoot = resolve(__dirname, "../../../..");
const PACT101_PACK_PATH = resolve(verifierRoot, "../../.demo-output/prophet_demo/packs/PACT-101-policy-violation.zip");

async function loadTranscriptFromZip(): Promise<TranscriptV4 | null> {
  const zipPath = PACT101_PACK_PATH;
  if (!existsSync(zipPath)) return null;
  const buf = readFileSync(zipPath);
  const zip = await JSZip.loadAsync(buf);
  const entry = zip.file("input/transcript.json") ?? zip.file("transcript.json");
  if (!entry) return null;
  const text = await entry.async("string");
  return JSON.parse(text) as TranscriptV4;
}

/** Same canonical input as Node; hash with Web Crypto (Viewer path). */
async function sha256ViewerStyle(canonicalUtf8: string): Promise<string> {
  const bytes = new TextEncoder().encode(canonicalUtf8);
  const hashBuffer = await crypto.subtle.digest("SHA-256", bytes);
  const arr = new Uint8Array(hashBuffer);
  return Array.from(arr)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

describe("failure_event transcript_hash parity (Node vs Viewer)", () => {
  async function getTranscript(): Promise<TranscriptV4> {
    const fromZip = await loadTranscriptFromZip();
    return fromZip ?? loadTranscriptFromFixture();
  }

  it("failure_event hash payload excludes failure_event (non-self-referential; regression)", () => {
    const transcript = loadTranscriptFromFixture();
    const canonical = getTranscriptHashCanonical(transcript, "failure_event");
    const parsed = JSON.parse(canonical) as Record<string, unknown>;
    expect(parsed).not.toHaveProperty("failure_event");
    expect(parsed).not.toHaveProperty("final_hash");
    // Ensures Node and Viewer both hash the same payload: transcript minus failure_event and final_hash
  });

  it("Node recompute matches stored failure_event.transcript_hash", async () => {
    const transcript = await getTranscript();
    if (!transcript.failure_event?.transcript_hash) {
      throw new Error("Transcript has no failure_event.transcript_hash");
    }
    const computed = await computeFailureEventTranscriptHash(transcript);
    expect(computed).toBe(transcript.failure_event.transcript_hash);
  });

  it("Viewer-style hash (crypto.subtle) equals Node hash (same canonical input)", async () => {
    const transcript = await getTranscript();
    const canonical = getTranscriptHashCanonical(transcript, "failure_event");

    const nodeHash = createHash("sha256").update(canonical, "utf8").digest("hex");
    const viewerHash = await sha256ViewerStyle(canonical);

    expect(viewerHash).toBe(nodeHash);
  });

  it("Node and Viewer hashes both match stored failure_event.transcript_hash (full parity)", async () => {
    const transcript = await getTranscript();
    if (!transcript.failure_event?.transcript_hash) {
      throw new Error("Transcript has no failure_event.transcript_hash");
    }
    const stored = transcript.failure_event.transcript_hash;

    const nodeHash = await computeFailureEventTranscriptHash(transcript);
    const canonical = getTranscriptHashCanonical(transcript, "failure_event");
    const viewerHash = await sha256ViewerStyle(canonical);

    expect(nodeHash).toBe(viewerHash);
    expect(nodeHash).toBe(stored);
    expect(viewerHash).toBe(stored);
  });

  it("same pack verified with Node and Viewer-style hasher both report recompute_ok true (regression)", async () => {
    if (!existsSync(PACT101_PACK_PATH)) {
      // Pack not present (e.g. .demo-output not built); skip so CI without demo pack still runs other tests
      return;
    }
    const packBytes = readFileSync(PACT101_PACK_PATH);

    const nodeReport = await import("../../verify_auditor_pack_core.js").then((m) =>
      m.verifyAuditorPackFromBytes(new Uint8Array(packBytes), {})
    );
    expect(nodeReport.recompute_ok).toBe(true);
    expect(nodeReport.ok).toBe(true);

    const viewerStyleSha256 = async (data: string) => {
      const bytes = new TextEncoder().encode(data);
      const hashBuffer = await crypto.subtle.digest("SHA-256", bytes);
      return Array.from(new Uint8Array(hashBuffer))
        .map((b) => b.toString(16).padStart(2, "0"))
        .join("");
    };
    const viewerReport = await import("../../verify_auditor_pack_core.js").then((m) =>
      m.verifyAuditorPackFromBytes(new Uint8Array(packBytes), { sha256Async: viewerStyleSha256 })
    );
    expect(viewerReport.recompute_ok).toBe(true);
    expect(viewerReport.ok).toBe(true);
  });
});
