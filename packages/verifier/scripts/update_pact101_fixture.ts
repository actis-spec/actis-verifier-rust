/**
 * One-off: Update PACT-101 fixture so failure_event.transcript_hash and final_hash
 * match verifier canonical (getTranscriptHashCanonical). Run from repo root:
 *   pnpm --filter @pact/verifier exec tsx scripts/update_pact101_fixture.ts
 *
 * This updates the same file used by demo/h5-golden/policy_abort/run.sh
 * (FIXTURE="$REPO_ROOT/fixtures/failures/PACT-101-policy-violation.json").
 */

import { readFileSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { getTranscriptHashCanonical } from "../src/util/transcript_hash.js";

const __dirname = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(__dirname, "../../..");
const fixturePath = resolve(repoRoot, "fixtures/failures/PACT-101-policy-violation.json");

function sha256(s: string): string {
  return createHash("sha256").update(s, "utf8").digest("hex");
}

const transcript = JSON.parse(readFileSync(fixturePath, "utf8"));

const feCanonical = getTranscriptHashCanonical(transcript, "failure_event");
transcript.failure_event.transcript_hash = sha256(feCanonical);

const fullCanonical = getTranscriptHashCanonical(transcript, "full");
transcript.final_hash = sha256(fullCanonical);

writeFileSync(fixturePath, JSON.stringify(transcript, null, 2) + "\n", "utf8");
console.log("Updated", fixturePath);
console.log("  failure_event.transcript_hash:", transcript.failure_event.transcript_hash);
console.log("  final_hash:", transcript.final_hash);
