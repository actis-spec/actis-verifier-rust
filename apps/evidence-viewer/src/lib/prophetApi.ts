/**
 * Prophet API client: POST pack to /v1/prophet/from-auditor-pack.
 * Optional feature; Evidence Viewer remains offline-first.
 */

export const PROPHET_STORAGE_BASE_URL = "pact_prophet_base_url";
export const PROPHET_STORAGE_API_KEY = "pact_prophet_api_key";
export const PROPHET_STORAGE_ORG_ID = "pact_prophet_org_id";
export const PROPHET_STORAGE_PLAN_ID = "pact_plan_id";
const DEFAULT_BASE_URL = "http://localhost:4004";

export interface ProphetSettings {
  baseUrl: string;
  apiKey: string;
}

/** Read saved Prophet API base URL and API key from localStorage. */
export function getStoredProphetSettings(): ProphetSettings {
  try {
    const baseUrl = localStorage.getItem(PROPHET_STORAGE_BASE_URL)?.trim() || DEFAULT_BASE_URL;
    const apiKey = localStorage.getItem(PROPHET_STORAGE_API_KEY) ?? "";
    return { baseUrl, apiKey };
  } catch {
    return { baseUrl: DEFAULT_BASE_URL, apiKey: "" };
  }
}

/** True if user has saved a custom base URL (so we can run without opening modal). */
export function hasStoredProphetSettings(): boolean {
  try {
    const s = localStorage.getItem(PROPHET_STORAGE_BASE_URL);
    return Boolean(s?.trim());
  } catch {
    return false;
  }
}

export interface ProphetMetering {
  used: number;
  limit: number;
  period_end: string;
}

export interface ProphetFromPackResponse {
  schema: string;
  prophet_snapshot_recomputed_hash?: string;
  prophet_snapshot_hash_match?: boolean;
  metering?: ProphetMetering;
  verifier_summary?: {
    ok: boolean;
    checksums_ok: boolean;
    recompute_ok: boolean;
    constitution_ok: boolean;
    prophet_present: boolean;
    prophet_schema_ok?: boolean;
    prophet_hash_ok?: boolean;
    prophet_spotcheck_ok?: boolean;
  };
  pack?: { pack_hash?: string; filename?: string };
  prophet_snapshot?: unknown;
  prophet_summary?: {
    schema?: string;
    snapshot_quality?: string;
    context_quality?: string;
    quality_gate?: { passed?: string[]; failed?: string[] };
    top_contexts?: Array<{
      context_key_used?: string;
      sample_size_used?: number;
      confidence?: number;
      context_level_used?: number;
      stability_score?: number;
      data_sufficiency?: string;
      context_quality?: string;
    }>;
    warnings?: string[];
    explanation?: string;
  };
  error?: string;
  message?: string;
}

export interface ProphetApiError {
  status: number;
  message: string;
  body?: ProphetFromPackResponse;
}

/**
 * POST zip bytes to {baseUrl}/v1/prophet/from-auditor-pack (multipart/form-data, field "pack").
 * Sends x-api-key header; do not set Content-Type (browser sets multipart boundary).
 */
export async function sendPackToProphetApi(
  baseUrl: string,
  zipBytes: Uint8Array,
  fileName: string,
  apiKey?: string
): Promise<ProphetFromPackResponse> {
  const url = baseUrl.replace(/\/+$/, "") + "/v1/prophet/from-auditor-pack";
  const form = new FormData();
  form.append("pack", new Blob([zipBytes]), fileName || "pack.zip");

  const trimmedKey = apiKey?.trim() ?? "";
  if (typeof import.meta !== "undefined" && import.meta.env?.DEV) {
    console.log("Sending Prophet request with key length:", trimmedKey.length);
  }

  const res = await fetch(url, {
    method: "POST",
    headers: trimmedKey ? { "x-api-key": trimmedKey } : {},
    body: form,
  });

  const text = await res.text();
  let body: ProphetFromPackResponse;
  try {
    body = JSON.parse(text) as ProphetFromPackResponse;
  } catch {
    body = { schema: "", error: "Invalid JSON", message: text || res.statusText };
  }

  if (!res.ok) {
    const err: ProphetApiError = {
      status: res.status,
      message: body?.message || body?.error || res.statusText || String(res.status),
      body,
    };
    throw err;
  }

  return body;
}

/**
 * One-click run: POST pack to Prophet API using stored or provided settings.
 * Reused by Evidence tab "Run Prophet" and by SendToProphetModal.
 */
export async function runProphet(
  zipBytes: Uint8Array,
  fileName: string,
  baseUrl: string,
  apiKey?: string
): Promise<ProphetFromPackResponse> {
  const url = (baseUrl || DEFAULT_BASE_URL).trim().replace(/\/+$/, "");
  return sendPackToProphetApi(url, zipBytes, fileName || "auditor_pack.zip", apiKey);
}
