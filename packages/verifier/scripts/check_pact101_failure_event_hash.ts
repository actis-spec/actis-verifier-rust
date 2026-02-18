/**
 * Load PACT-101 fixture, recompute failure_event.transcript_hash via verifier,
 * print stored vs recomputed and whether they match. If mismatch, update fixture.
 * Run from repo root: pnpm --filter @pact/verifier exec tsx scripts/check_pact101_failure_event_hash.ts
 */

import { readFileSync, writeFileSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { computeFailureEventTranscriptHash } from "../src/util/replay.js";

const __dirname = dirname(fileURLToPath(import.meta.url));
const verifierRoot = resolve(__dirname, "..");
const fixturePath = resolve(verifierRoot, "../../fixtures/failures/PACT-101-policy-violation.json");

const raw = readFileSync(fixturePath, "utf8");
const transcript = JSON.parse(raw);

const stored = transcript.failure_event?.transcript_hash;
if (typeof stored !== "string") {
  console.error("No failure_event.transcript_hash in fixture");
  process.exit(1);
}

const recomputed = await computeFailureEventTranscriptHash(transcript);
const match = stored === recomputed;

console.log("stored hash:     ", stored);
console.log("recomputed hash: ", recomputed);
console.log("match:           ", match);

if (!match) {
  transcript.failure_event.transcript_hash = recomputed;
  const updated = JSON.stringify(transcript, null, 2) + "\n";
  writeFileSync(fixturePath, updated, "utf8");
  console.log("Updated fixture:", fixturePath);
}
