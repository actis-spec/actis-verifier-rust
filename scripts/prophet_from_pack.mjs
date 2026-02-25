#!/usr/bin/env node
/**
 * CLI: POST a pack ZIP to Prophet API and print snapshot_quality, hash match, recomputed hash, top context.
 * Exit: 0 hash_match true, 2 hash_match false, 1 request error, 3 quota_exceeded (429), 4 feature_not_enabled (403).
 *
 * Usage:
 *   node scripts/prophet_from_pack.mjs --zip <path> [--base-url URL] [--api-key KEY]
 *   PROPHET_API_KEY in env or --api-key "$PROPHET_API_KEY"
 */

import { readFileSync } from "node:fs";
import { basename } from "node:path";

const DEFAULT_BASE_URL = "http://localhost:4004";

function parseArgs() {
  const args = process.argv.slice(2);
  let baseUrl = DEFAULT_BASE_URL;
  let apiKey = null; // null = not provided; "" = provided but empty
  let zipPath = null;
  for (let i = 0; i < args.length; i++) {
    if (args[i] === "--base-url" && args[i + 1]) {
      baseUrl = args[++i].trim();
    } else if (args[i].startsWith("--api-key=")) {
      apiKey = args[i].slice("--api-key=".length).trim();
    } else if (args[i] === "--api-key") {
      const next = args[i + 1];
      if (next !== undefined && next !== null && !String(next).startsWith("-")) {
        i++;
        apiKey = next.trim();
      } else {
        apiKey = "";
      }
    } else if (args[i] === "--zip" && args[i + 1]) {
      zipPath = args[++i].trim();
    }
  }
  return { baseUrl, apiKey, zipPath };
}

function resolveApiKey(cliKey) {
  const fromCli = cliKey !== null && cliKey !== "" ? cliKey : null;
  const fromEnv = process.env.PROPHET_API_KEY?.trim() || null;
  return fromCli ?? fromEnv ?? "";
}

function maskKey(key) {
  if (!key) return "(none)";
  const head = key.slice(0, 6);
  return key.length > 6 ? head + "***" : head + "***";
}

async function main() {
  const { baseUrl, apiKey: cliApiKey, zipPath } = parseArgs();
  if (!zipPath) {
    console.error("Usage: node scripts/prophet_from_pack.mjs --zip <path> [--base-url URL] [--api-key KEY]");
    process.exit(1);
  }

  const apiKey = resolveApiKey(cliApiKey);
  if (!apiKey) {
    console.error("Error: API key required. Pass --api-key <value> or set PROPHET_API_KEY.");
    process.exit(1);
  }

  console.log("API key (first 6):", maskKey(apiKey));

  const url = baseUrl.replace(/\/+$/, "") + "/v1/prophet/from-auditor-pack";
  const filename = basename(zipPath);
  const form = new FormData();
  form.append("pack", new Blob([readFileSync(zipPath)]), filename);

  const headers = { "x-api-key": apiKey };

  let res;
  try {
    res = await fetch(url, { method: "POST", headers, body: form });
  } catch (err) {
    console.error("Request failed:", err.message);
    process.exit(1);
  }

  const text = await res.text();
  let body;
  try {
    body = JSON.parse(text);
  } catch {
    console.error("Invalid JSON response:", text.slice(0, 200));
    process.exit(1);
  }

  if (!res.ok) {
    const msg = body.message || body.error || text;
    console.error("Error", res.status, msg);
    if (res.status === 429 && body.error === "quota_exceeded") {
      if (body.upgrade_url) console.error("Upgrade:", body.upgrade_url);
      process.exit(3);
    }
    if (res.status === 403 && body.error === "feature_not_enabled") {
      if (body.upgrade_url) console.error("Upgrade:", body.upgrade_url);
      process.exit(4);
    }
    process.exit(1);
  }

  if (body.metering) {
    console.log("metering:", body.metering.used + "/" + body.metering.limit, "period_end:", body.metering.period_end ?? "—");
  }

  const summary = body.prophet_summary || {};
  console.log("snapshot_quality:", summary.snapshot_quality ?? "—");
  console.log("hash_match:", body.prophet_snapshot_hash_match);
  console.log("recomputed_hash:", body.prophet_snapshot_recomputed_hash ?? "—");
  const top = summary.top_contexts && summary.top_contexts[0];
  if (top) {
    console.log("top_context:", top.context_key_used ?? "—", "n:", top.sample_size_used ?? "—", "confidence:", top.confidence ?? "—");
  }

  if (body.prophet_snapshot_hash_match === true) {
    process.exit(0);
  }
  if (body.prophet_snapshot_hash_match === false) {
    process.exit(2);
  }
  process.exit(0);
}

main();
