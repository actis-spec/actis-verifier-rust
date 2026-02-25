/**
 * Resolve org_id from API key via billing service; check and record usage via metering service.
 * Used before prophet.from_pack and prophet.verify_extract. When no API key is present, skip metering (local dev).
 */

const BILLING_URL = process.env.BILLING_URL ?? "http://localhost:4001";
const METERING_URL = (process.env.METERING_URL ?? "http://127.0.0.1:4002").replace(/\/+$/, "");
const METERING_CHECK_PATH = "/v1/usage/check-and-record";
const INTERNAL_SERVICE_TOKEN = process.env.INTERNAL_SERVICE_TOKEN;

export type MeteringResult =
  | { allowed: true; used: number; limit: number; period_end: string; upgrade_url?: string }
  | {
      allowed: false;
      reason: "quota" | "feature" | "unknown";
      used: number;
      limit: number;
      period_start: string;
      period_end: string;
      upgrade_url: string;
    };

export type MeteringLogger = { warn: (obj: unknown, msg?: string) => void };

export type ResolveOrgResult =
  | { org_id: string }
  | { error: "missing_api_key" }
  | { error: "invalid_api_key" };

export async function resolveOrgId(apiKey: string): Promise<ResolveOrgResult> {
  const res = await fetch(`${BILLING_URL}/v1/verify-key`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-api-key": apiKey,
      ...(INTERNAL_SERVICE_TOKEN ? { "X-Internal-Token": INTERNAL_SERVICE_TOKEN } : {}),
    },
    body: JSON.stringify({ api_key: apiKey }),
  });
  if (res.status === 400 || res.status === 401) {
    let data: { error?: string } = {};
    try {
      data = (await res.json()) as { error?: string };
    } catch {
      /* ignore */
    }
    if (res.status === 400 && data.error === "missing_api_key") return { error: "missing_api_key" };
    return { error: "invalid_api_key" };
  }
  if (!res.ok) return { error: "invalid_api_key" };
  const data = (await res.json()) as { org_id?: string };
  return data.org_id ? { org_id: data.org_id } : { error: "invalid_api_key" };
}

function buildMeteringHeaders(): Record<string, string> {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };
  if (INTERNAL_SERVICE_TOKEN) {
    headers["X-Internal-Token"] = INTERNAL_SERVICE_TOKEN;
  }
  return headers;
}

export async function checkAndRecordProphetRun(
  orgId: string,
  endpoint: "prophet.from_pack" | "prophet.verify_extract",
  idempotencyKey: string,
  log?: MeteringLogger
): Promise<MeteringResult> {
  const failOpen = process.env.METERING_FAIL_OPEN === "true";
  const url = `${METERING_URL}${METERING_CHECK_PATH}`;
  const upgradeUrlDefault = "https://pactprotocol.com/pricing";

  const returnUnknown = (): MeteringResult => ({
    allowed: false,
    reason: "unknown",
    used: 0,
    limit: 0,
    period_start: "",
    period_end: "",
    upgrade_url: upgradeUrlDefault,
  });

  const returnFailOpen = (): MeteringResult => ({
    allowed: true,
    used: 0,
    limit: 0,
    period_end: "",
  });

  let res: Response;
  try {
    res = await fetch(url, {
      method: "POST",
      headers: buildMeteringHeaders(),
      body: JSON.stringify({
        org_id: orgId,
        endpoint,
        idempotency_key: idempotencyKey,
        count: 1,
        request_id: idempotencyKey,
      }),
    });
  } catch (err) {
    log?.warn(
      { err: err instanceof Error ? err.message : String(err), url: METERING_URL + METERING_CHECK_PATH },
      "metering check-and-record request failed"
    );
    if (failOpen) return returnFailOpen();
    return returnUnknown();
  }

  const bodyText = await res.text();
  let data: {
    allowed?: boolean;
    reason?: string;
    limit?: number;
    used?: number;
    period_start?: string;
    period_end?: string;
    upgrade_url?: string;
  };
  try {
    data = JSON.parse(bodyText) as typeof data;
  } catch {
    data = {};
  }

  if (!res.ok) {
    log?.warn(
      { status: res.status, statusText: res.statusText, bodyText: bodyText.slice(0, 500) },
      "metering check-and-record non-2xx response"
    );
    if (data.allowed === false && (data.reason === "quota" || data.reason === "feature")) {
      const reason = data.reason === "feature" ? "feature" : "quota";
      const upgrade_url = data.upgrade_url ?? upgradeUrlDefault;
      return {
        allowed: false,
        reason,
        used: data.used ?? 0,
        limit: data.limit ?? 0,
        period_start: data.period_start ?? "",
        period_end: data.period_end ?? "",
        upgrade_url,
      };
    }
    if (failOpen) return returnFailOpen();
    return returnUnknown();
  }

  if (data.allowed === true && data.used != null && data.limit != null && data.period_end) {
    return {
      allowed: true,
      used: data.used,
      limit: data.limit,
      period_end: data.period_end,
      upgrade_url: data.upgrade_url,
    };
  }
  const reason = data.reason === "feature" ? "feature" : data.reason === "quota" ? "quota" : "unknown";
  const upgrade_url = data.upgrade_url ?? upgradeUrlDefault;
  return {
    allowed: false,
    reason,
    used: data.used ?? 0,
    limit: data.limit ?? 0,
    period_start: data.period_start ?? "",
    period_end: data.period_end ?? "",
    upgrade_url,
  };
}
