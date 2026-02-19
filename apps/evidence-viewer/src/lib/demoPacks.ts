/**
 * Demo pack metadata and loader for the Demos tab.
 * Packs are served from /demo-packs/*.zip (copied via pnpm evidence-viewer:demo-packs).
 */

import type { AuditorPackData } from "../types";
import { loadPackFromBytes } from "./loadPack";

const DEMO_PACKS_BASE = "/demo-packs";

export interface DemoPackMeta {
  id: string;
  title: string;
  description: string;
  expectedOutcome: string;
  /** URL path (e.g. /demo-packs/auditor_pack_success.zip) */
  urlPath: string;
  /** Filename for display and Recent Packs (e.g. demo_success.zip) */
  friendlyFileName: string;
  /** Actual asset name (e.g. auditor_pack_success.zip) */
  zipName: string;
}

export const DEMO_PACKS: DemoPackMeta[] = [
  {
    id: "success",
    title: "Success",
    description: "Completed deal, no fault.",
    expectedOutcome: "COMPLETED",
    urlPath: `${DEMO_PACKS_BASE}/auditor_pack_success.zip`,
    friendlyFileName: "demo_success.zip",
    zipName: "auditor_pack_success.zip",
  },
  {
    id: "101",
    title: "Policy Abort (PACT-101)",
    description: "Policy violation, buyer at fault.",
    expectedOutcome: "ABORTED",
    urlPath: `${DEMO_PACKS_BASE}/auditor_pack_101.zip`,
    friendlyFileName: "demo_policy_abort.zip",
    zipName: "auditor_pack_101.zip",
  },
  {
    id: "timeout",
    title: "Timeout (PACT-404)",
    description: "Settlement timeout, provider unreachable.",
    expectedOutcome: "TIMEOUT",
    urlPath: `${DEMO_PACKS_BASE}/auditor_pack_timeout.zip`,
    friendlyFileName: "demo_timeout.zip",
    zipName: "auditor_pack_timeout.zip",
  },
  {
    id: "tamper",
    title: "Tamper",
    description: "Tampered evidence bundle (verifier detects).",
    expectedOutcome: "TAMPERED",
    urlPath: `${DEMO_PACKS_BASE}/auditor_pack_semantic_tampered.zip`,
    friendlyFileName: "demo_tamper.zip",
    zipName: "auditor_pack_semantic_tampered.zip",
  },
];

export type LoadDemoPackResult =
  | { ok: true; data: AuditorPackData }
  | { ok: false; reason: "missing" }
  | { ok: false; reason: "error"; message: string };

/**
 * Fetch a demo pack by id and load it via the same code path as drag-drop.
 * Returns result with data, or missing/error.
 */
export async function loadDemoPack(
  demoId: string,
  baseUrl: string
): Promise<LoadDemoPackResult> {
  const meta = DEMO_PACKS.find((d) => d.id === demoId);
  if (!meta) {
    return { ok: false, reason: "error", message: `Unknown demo: ${demoId}` };
  }

  const url = (baseUrl + meta.urlPath).replace(/\/+/g, "/");

  let res: Response;
  try {
    res = await fetch(url);
  } catch (err) {
    return {
      ok: false,
      reason: "error",
      message: err instanceof Error ? err.message : "Fetch failed",
    };
  }

  if (!res.ok) {
    if (res.status === 404) return { ok: false, reason: "missing" };
    return {
      ok: false,
      reason: "error",
      message: `HTTP ${res.status}`,
    };
  }

  const contentType = res.headers.get("content-type")?.toLowerCase() ?? "";
  if (contentType.includes("text/html")) {
    return { ok: false, reason: "missing" };
  }

  let buffer: ArrayBuffer;
  try {
    buffer = await res.arrayBuffer();
  } catch (err) {
    return {
      ok: false,
      reason: "error",
      message: err instanceof Error ? err.message : "Failed to read response",
    };
  }

  try {
    const data = await loadPackFromBytes(buffer, meta.friendlyFileName, {
      verifyPath: `demo-packs/${meta.zipName}`,
      source: "demo_public",
    });
    return { ok: true, data };
  } catch (err) {
    return {
      ok: false,
      reason: "error",
      message: err instanceof Error ? err.message : "Failed to parse pack",
    };
  }
}

/** Resolve full URL for Copy URL (includes base path). */
export function getDemoPackUrl(meta: DemoPackMeta, baseUrl: string): string {
  return (baseUrl + meta.urlPath).replace(/\/+/g, "/");
}

/**
 * Lightweight HEAD check: returns true if the pack URL exists and is not an HTML fallback.
 */
export async function checkDemoPackAvailable(urlPath: string, baseUrl: string): Promise<boolean> {
  const url = (baseUrl + urlPath).replace(/\/+/g, "/");
  try {
    const res = await fetch(url, { method: "HEAD" });
    if (!res.ok) return false;
    const ct = res.headers.get("content-type")?.toLowerCase() ?? "";
    return !ct.includes("text/html");
  } catch {
    return false;
  }
}
