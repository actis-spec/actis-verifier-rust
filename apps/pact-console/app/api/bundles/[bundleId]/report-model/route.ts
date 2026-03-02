import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

const PACT_BASE = process.env.PACT_API_BASE_URL ?? "http://localhost:4005";
const UPSTREAM_TIMEOUT_MS = 10_000;

export async function GET(
  request: NextRequest,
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
  const cookie = request.headers.get("cookie") ?? "";
  const headers: HeadersInit = { Accept: "application/json" };
  if (cookie) (headers as Record<string, string>)["Cookie"] = cookie;

  try {
    const res = await fetch(url, {
      headers,
      signal: controller.signal,
    });
    clearTimeout(timeoutId);
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      return NextResponse.json(data, { status: res.status });
    }
    const reportModel = (data as { report_model?: unknown }).report_model;
    if (reportModel == null) {
      return NextResponse.json(
        { error: "not_found", message: "report_model not in bundle response." },
        { status: 502 }
      );
    }
    const body = JSON.stringify(reportModel, null, 2);
    return new NextResponse(body, {
      status: 200,
      headers: {
        "Content-Type": "application/json",
        "Content-Disposition": 'attachment; filename="report_model.json"',
      },
    });
  } catch (err) {
    clearTimeout(timeoutId);
    if (err instanceof Error && err.name === "AbortError") {
      return NextResponse.json(
        { ok: false, error: { kind: "TIMEOUT", message: "Upstream request timed out" } },
        { status: 502 }
      );
    }
    return NextResponse.json(
      { ok: false, error: { kind: "UNREACHABLE", message: "Upstream unreachable" } },
      { status: 502 }
    );
  }
}
