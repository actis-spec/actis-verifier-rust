/**
 * Server-safe API client. Calls Console proxy routes (/api/*), which forward to Pact Cloud.
 * Never throws; returns ApiResult<T>. No window/document/localStorage.
 * This module must never use PACT_API_BASE_URL — all fetches go to /api/* so the proxy is always used.
 */

import type { ApiResult, AdjudicateResponse, BundleResponse, ShareResponse, VerifySummaryResponse } from "./types";

/** Base URL for the Next.js app (Server Components need absolute URLs for fetch). Not used in browser. */
const CONSOLE_APP_BASE =
  (typeof process !== "undefined" && (process.env.APP_URL ?? process.env.NEXT_PUBLIC_APP_URL)) ||
  "http://localhost:3000";
const TIMEOUT_MS = 10_000;

function apiBase(): string {
  return CONSOLE_APP_BASE.replace(/\/$/, "");
}

/** Base URL for building links (e.g. share URL). */
export function getBaseUrl(): string {
  return apiBase();
}

/** Normalized relative path (e.g. /api/bundles/xyz). All callers pass paths like /api/... only. */
function toRelativePath(path: string): string {
  return path.startsWith("/") ? path : `/${path}`;
}

async function pactFetch<T>(path: string, init?: RequestInit): Promise<ApiResult<T>> {
  const relative = toRelativePath(path);
  const url =
    typeof window !== "undefined"
      ? relative
      : `${apiBase()}${relative}`;
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), TIMEOUT_MS);

  try {
    const res = await fetch(url, {
      ...init,
      signal: controller.signal,
      headers: {
        ...(init?.headers as Record<string, string>),
        ...(init?.body instanceof FormData ? {} : { Accept: "application/json" }),
      },
    });
    clearTimeout(timeoutId);

    if (!res.ok) {
      const status = res.status;
      const kind = status >= 500 ? "UPSTREAM_5XX" : "UPSTREAM_4XX";
      let message: string;
      try {
        const body = await res.json().catch(() => ({}));
        message = (body as { message?: string }).message ?? (body as { error?: string }).error ?? res.statusText;
      } catch {
        message = res.statusText || String(status);
      }
      return { ok: false, error: { kind, message, status } };
    }

    const text = await res.text();
    let data: T;
    try {
      data = JSON.parse(text) as T;
    } catch {
      return { ok: false, error: { kind: "INVALID_JSON", message: "Response was not valid JSON" } };
    }
    return { ok: true, data };
  } catch (err) {
    clearTimeout(timeoutId);
    if (err instanceof Error) {
      if (err.name === "AbortError") {
        return { ok: false, error: { kind: "TIMEOUT", message: "Request timed out" } };
      }
      return { ok: false, error: { kind: "UNREACHABLE", message: err.message } };
    }
    return { ok: false, error: { kind: "UNREACHABLE", message: "Network error" } };
  }
}

/** POST /api/adjudicate (proxy to Pact Cloud). */
export async function adjudicateBundle(formData: FormData): Promise<ApiResult<AdjudicateResponse>> {
  return pactFetch<AdjudicateResponse>("/api/adjudicate", {
    method: "POST",
    body: formData,
  });
}

/** GET /api/bundles/:bundleId (proxy to Pact Cloud). Pass init.headers with Cookie when called from a Server Component so auth succeeds. */
export async function getBundle(bundleId: string, init?: RequestInit): Promise<ApiResult<BundleResponse>> {
  return pactFetch<BundleResponse>(`/api/bundles/${encodeURIComponent(bundleId)}`, init);
}

/** GET /api/share/:bundleId — returns { disclosure_level: "shareable", bundle }. */
export async function getShareable(bundleId: string, init?: RequestInit): Promise<ApiResult<ShareResponse>> {
  return pactFetch<ShareResponse>(`/api/share/${encodeURIComponent(bundleId)}`, init);
}

/** GET /api/public/verify/:bundleId — public verify summary (actis_status, etc.). No auth. */
export async function getVerifySummary(bundleId: string, init?: RequestInit): Promise<ApiResult<VerifySummaryResponse>> {
  return pactFetch<VerifySummaryResponse>(`/api/public/verify/${encodeURIComponent(bundleId)}`, init);
}
