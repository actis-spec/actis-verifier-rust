#!/usr/bin/env node
/**
 * ACTIS verification CLI
 *
 * Outputs only the neutral ACTIS verification report (integrity, signatures, hash chain,
 * schema, replay). No DBL, Prophet, Passport, or other Pact-specific fields.
 *
 * Usage:
 *   pact-verifier actis-verify --transcript <path>
 *   pact-verifier actis-verify --transcript <path> --out <file>
 */

import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { resolve, isAbsolute } from "node:path";
import { fileURLToPath } from "node:url";
import { dirname } from "node:path";
import type { TranscriptV4 } from "../util/transcript_types.js";
import { buildActisReport } from "../actis_report.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

interface ParsedArgs {
  transcript?: string;
  out?: string;
}

function parseArgs(): ParsedArgs {
  const args: ParsedArgs = {};
  let i = 2;
  while (i < process.argv.length) {
    const arg = process.argv[i];
    if (arg === "--transcript" && i + 1 < process.argv.length) {
      args.transcript = process.argv[++i];
    } else if (arg === "--out" && i + 1 < process.argv.length) {
      args.out = process.argv[++i];
    } else if (arg.startsWith("--")) {
      console.error(`Unknown option: ${arg}`);
      process.exit(1);
    }
    i++;
  }
  return args;
}

function printUsage(): void {
  console.error("Usage: actis-verify --transcript <path> [--out <file>]");
  console.error("  --transcript <path>  Path to transcript JSON file");
  console.error("  --out <file>         Write ACTIS report JSON to file (default: stdout)");
}

export async function main(): Promise<void> {
  const args = parseArgs();
  if (!args.transcript) {
    printUsage();
    process.exit(1);
  }
  const transcriptPath = isAbsolute(args.transcript)
    ? args.transcript
    : resolve(process.cwd(), args.transcript);
  if (!existsSync(transcriptPath)) {
    console.error(`Error: Transcript file not found: ${transcriptPath}`);
    process.exit(1);
  }
  let transcript: TranscriptV4;
  try {
    const raw = readFileSync(transcriptPath, "utf8");
    transcript = JSON.parse(raw) as TranscriptV4;
  } catch (e) {
    console.error(`Error: Failed to read or parse transcript: ${transcriptPath}`);
    console.error(e instanceof Error ? e.message : String(e));
    process.exit(1);
  }
  const report = await buildActisReport(transcript);
  const json = JSON.stringify(report, null, 2);
  if (args.out) {
    writeFileSync(args.out, json + "\n", "utf8");
  } else {
    console.log(json);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
