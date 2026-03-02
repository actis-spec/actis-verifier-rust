import { NextRequest, NextResponse } from "next/server";
import { COOKIE_NAME } from "@/lib/auth";

const ENV_TOKEN = process.env.PACT_CONSOLE_ORG_TOKEN ?? "";
const COOKIE_MAX_AGE = 86400; // 1 day

export async function POST(request: NextRequest) {
  const formData = await request.formData().catch(() => null);
  const token = formData?.get("org_token")?.toString()?.trim() ?? "";

  if (!ENV_TOKEN || token !== ENV_TOKEN) {
    return NextResponse.json(
      { error: "UNAUTHORIZED", message: "Invalid org token" },
      { status: 401 }
    );
  }

  const redirectUrl = new URL("/bundles/upload", request.url);
  const res = NextResponse.redirect(redirectUrl, { status: 302 });
  const cookie = `${COOKIE_NAME}=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${COOKIE_MAX_AGE}`;
  res.headers.set("Set-Cookie", cookie);
  return res;
}
