import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

const PACT_BASE = process.env.PACT_API_BASE_URL ?? "http://localhost:4005";
const UPSTREAM_TIMEOUT_MS = 10_000;

function apiResult502(kind: string, message: string): NextResponse {
  return NextResponse.json({ ok: false, error: { kind, message } }, { status: 502 });
}

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ bundleId: string }> }
) {
  const { bundleId } = await context.params;
  if (!bundleId) {
    return NextResponse.json(
      { error: "invalid_request", message: "Missing bundle id." },
      { status: 400 }
    );
  }

  const url = `${PACT_BASE.replace(/\/$/, "")}/v1/bundles/${encodeURIComponent(bundleId)}`;
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), UPSTREAM_TIMEOUT_MS);

  try {
    const res = await fetch(url, {
      headers: { Accept: "application/json" },
      signal: controller.signal,
    });
    clearTimeout(timeoutId);
    const data = await res.json().catch(() => ({}));
    return NextResponse.json(data, { status: res.status });
  } catch (err) {
    clearTimeout(timeoutId);
    if (err instanceof Error && err.name === "AbortError") {
      return apiResult502("TIMEOUT", "Upstream request timed out");
    }
    return apiResult502("UNREACHABLE", "Upstream unreachable");
  }
}
