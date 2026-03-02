/**
 * Auth v1: single org token via cookie. No user accounts, sessions, or OAuth.
 * Token stored in env PACT_CONSOLE_ORG_TOKEN; requests must send cookie "org_token".
 */

import type { NextRequest } from "next/server";
import type { ApiResult } from "./types";

const COOKIE_NAME = "org_token";

function getEnvToken(): string {
  if (typeof process === "undefined") return "";
  return process.env.PACT_CONSOLE_ORG_TOKEN ?? "";
}

/** True if request has cookie org_token equal to PACT_CONSOLE_ORG_TOKEN. */
export function isAuthorized(req: NextRequest): boolean {
  const cookieToken = req.cookies.get(COOKIE_NAME)?.value ?? "";
  const envToken = getEnvToken();
  if (!envToken) return false; // no token configured => no one authorized
  return cookieToken !== "" && cookieToken === envToken;
}

/** For API routes: returns ApiResult<null>; ok:true when authorized, ok:false with UPSTREAM_4XX-like error when not. */
export function requireAuthorized(req: NextRequest): ApiResult<null> {
  if (isAuthorized(req)) return { ok: true, data: null };
  return {
    ok: false,
    error: {
      kind: "UNAUTHORIZED",
      message: "Missing or invalid org_token cookie",
      status: 401,
    },
  };
}

export { COOKIE_NAME };
