#!/usr/bin/env -S npx tsx
/**
 * Build a Prophet showcase pack: merged prophet_snapshot_v1 from multiple auditor packs.
 * Demo only; pack references source packs via generated_from (transcript hashes).
 *
 * Usage (from repo root):
 *   npx tsx packages/verifier/scripts/build_prophet_showcase.ts pack1.zip pack2.zip ... --out .demo-output/showcase/prophet_showcase_pack.zip
 *
 * Prints to stdout (one per line): CONTEXTS_COUNT, MAX_LEVEL, BACKOFF_COUNT, ZIP_PATH
 */

import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { createHash } from "node:crypto";
import { resolve, dirname } from "node:path";
import JSZip from "jszip";
import {
  extractNormalizedOutcomesFromTranscriptBundle,
  mergeNormalizedOutcomeRecordsForSubject,
  buildProphetSnapshotV1,
  canonicalSnapshotString,
  prophetSnapshotV1ToJson,
} from "@pact/prophet";
import { getTranscriptSigners } from "../src/util/passport_v1_signers.js";
import type { TranscriptV4 } from "../src/util/transcript_types.js";

function sha256Hex(content: string): string {
  return createHash("sha256").update(content, "utf8").digest("hex");
}

const SHOWCASE_README = `Prophet Showcase (aggregation pack)
=====================================

This pack is for DEMO only. It aggregates Prophet outcome records from multiple
auditor packs (success, policy_abort, timeout, etc.) into a single prophet_snapshot_v1
for one subject, to show richer context counts and backoff in the Evidence Viewer.

The merged snapshot's generated_from list contains the transcript hashes of the
source packs. The pack structure (manifest, checksums, constitution, derived/)
matches a normal auditor pack so the Viewer can load it.

Source packs are referenced by transcript hash; this pack does not change Pact semantics.
`;

async function loadPackRecords(zipPath: string): Promise<{
  manifest: Record<string, unknown>;
  records: import("@pact/prophet").NormalizedOutcomeRecord[];
  transcript: Record<string, unknown>;
}> {
  const buf = readFileSync(zipPath);
  const zip = await JSZip.loadAsync(buf);
  const manifestContent = await zip.file("manifest.json")?.async("string");
  const transcriptContent = await zip.file("input/transcript.json")?.async("string");
  const judgmentContent = await zip.file("derived/judgment.json")?.async("string");
  if (!manifestContent || !transcriptContent || !judgmentContent) {
    throw new Error(`Pack missing required entries: ${zipPath}`);
  }
  const manifest = JSON.parse(manifestContent) as Record<string, unknown>;
  const transcript = JSON.parse(transcriptContent) as Record<string, unknown>;
  const judgment = JSON.parse(judgmentContent) as Record<string, unknown>;
  let outcomeEvents: string | null = null;
  const oe = zip.file("derived/outcome_events.json");
  if (oe) outcomeEvents = await oe.async("string");
  const bundle = {
    transcript,
    judgment,
    outcomeEvents,
    manifest: { constitution_version: manifest.constitution_version },
  };
  const records = extractNormalizedOutcomesFromTranscriptBundle(bundle);
  return { manifest, records, transcript };
}

function main(): void {
  const args = process.argv.slice(2);
  const outIdx = args.indexOf("--out");
  const outPath =
    outIdx >= 0 && args[outIdx + 1]
      ? resolve(process.cwd(), args[outIdx + 1])
      : null;
  const packPaths = args
    .filter((a) => a.endsWith(".zip"))
    .filter((p) => resolve(process.cwd(), p) !== outPath);
  if (packPaths.length === 0 || !outPath) {
    process.stderr.write(
      "Usage: build_prophet_showcase.ts pack1.zip pack2.zip ... --out <path>\n"
    );
    process.exit(1);
  }

  (async () => {
    const allRecords: import("@pact/prophet").NormalizedOutcomeRecord[][] = [];
    const transcriptHashes: string[] = [];
    let firstManifest: Record<string, unknown> | null = null;
    let subjectId: string | null = null;
    let firstTranscript: Record<string, unknown> | null = null;

    for (const p of packPaths) {
      const abs = resolve(process.cwd(), p);
      const { manifest, records, transcript } = await loadPackRecords(abs);
      allRecords.push(records);
      const hash = manifest.transcript_hash as string | undefined;
      if (hash) transcriptHashes.push(hash);
      if (!firstManifest) {
        firstManifest = manifest;
        firstTranscript = transcript;
        const signers = getTranscriptSigners(transcript as TranscriptV4);
        subjectId = signers[0] ?? null;
      }
    }

    if (!firstManifest || !subjectId || !firstTranscript) {
      process.stderr.write("Could not determine subject_id from first pack.\n");
      process.exit(1);
    }

    const merged = mergeNormalizedOutcomeRecordsForSubject(allRecords, subjectId);
    const constitutionVersion = (firstManifest.constitution_version as string) ?? "constitution/1.0";
    const snapshot = buildProphetSnapshotV1({
      subject_id: subjectId,
      records: merged,
      generated_from: transcriptHashes.sort(),
      constitution_version: constitutionVersion,
    });

    const snapshotCanonical = canonicalSnapshotString(snapshot);
    const prophetSnapshotHash = sha256Hex(snapshotCanonical);

    const firstPackPath = resolve(process.cwd(), packPaths[0]);
    const firstZipBuf = readFileSync(firstPackPath);
    const firstZip = await JSZip.loadAsync(firstZipBuf);

    const fileMap = new Map<string, string>();
    const names = Object.keys(firstZip.files ?? {}).filter((n) => !firstZip.files![n].dir);
    for (const name of names) {
      const entry = firstZip.files![name];
      const content = await entry.async("string");
      fileMap.set(name, content);
    }

    fileMap.set("derived/prophet_snapshot_v1.json", prophetSnapshotV1ToJson(snapshot));
    fileMap.set("README.txt", SHOWCASE_README);

    const newManifest: Record<string, unknown> = {
      ...JSON.parse(fileMap.get("manifest.json") ?? "{}"),
      prophet_snapshot_hash: prophetSnapshotHash,
      source_transcript_hashes: transcriptHashes,
    };
    fileMap.set("manifest.json", JSON.stringify(newManifest, null, 2));

    // Checksums for every file except checksums.sha256 (same as auditor_pack)
    const checksumEntries: { path: string; hash: string }[] = [];
    for (const [path, content] of fileMap) {
      if (path === "checksums.sha256") continue;
      checksumEntries.push({ path, hash: sha256Hex(content) });
    }
    checksumEntries.sort((a, b) => a.path.localeCompare(b.path));
    const checksumsContent =
      checksumEntries.map((e) => `${e.hash}  ${e.path}`).join("\n") + "\n";
    fileMap.set("checksums.sha256", checksumsContent);

    const outZip = new JSZip();
    for (const [path, content] of fileMap) {
      outZip.file(path, content);
    }
    const outBuffer = await outZip.generateAsync({ type: "nodebuffer" });
    mkdirSync(dirname(outPath), { recursive: true });
    writeFileSync(outPath, outBuffer);

    const contextsCount = snapshot.contexts.length;
    const maxLevel = Math.max(0, ...snapshot.contexts.map((c) => c.context_level_used));
    const backoffCount = snapshot.contexts.filter((c) => c.context_level_used < 4).length;

    process.stdout.write(`CONTEXTS_COUNT=${contextsCount}\n`);
    process.stdout.write(`MAX_LEVEL=L${maxLevel}\n`);
    process.stdout.write(`BACKOFF_COUNT=${backoffCount}\n`);
    process.stdout.write(`ZIP_PATH=${outPath}\n`);
  })().catch((err) => {
    process.stderr.write(String(err) + "\n");
    process.exit(1);
  });
}

main();
