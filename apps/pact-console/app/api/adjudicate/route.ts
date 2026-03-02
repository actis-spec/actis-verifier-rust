import { NextRequest, NextResponse } from "next/server";

const PACT_BASE = process.env.PACT_API_BASE_URL ?? "http://localhost:4005";
const UPSTREAM = `${PACT_BASE.replace(/\/$/, "")}/v1/adjudicate`;
const UPSTREAM_TIMEOUT_MS = 60_000;

function apiResult502(kind: string, message: string): NextResponse {
  return NextResponse.json({ ok: false, error: { kind, message } }, { status: 502 });
}

export async function POST(request: NextRequest) {
  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json(
      { ok: false, error: { kind: "INVALID_REQUEST", message: "Invalid multipart body" } },
      { status: 400 }
    );
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), UPSTREAM_TIMEOUT_MS);

  try {
    const res = await fetch(UPSTREAM, {
      method: "POST",
      body: formData,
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
    return apiResult502(
      "UNREACHABLE",
      err instanceof Error ? err.message : "Upstream unreachable"
    );
  }
}
