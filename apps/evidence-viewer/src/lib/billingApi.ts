/**
 * Billing service client: verify API key and fetch entitlements.
 * Used to show runs remaining and gate PDF export by plan.
 */

const DEFAULT_BILLING_URL = "http://localhost:4001";

export function getBillingBaseUrl(): string {
  try {
    const u = import.meta.env.VITE_BILLING_URL;
    return (typeof u === "string" && u.trim()) ? u.trim().replace(/\/+$/, "") : DEFAULT_BILLING_URL;
  } catch {
    return DEFAULT_BILLING_URL;
  }
}

export interface Entitlements {
  plan_id: string;
  plan_name: string;
  billing_period: string;
  currency: string;
  limit: number;
  prophet_runs_per_period: number;
  export_pdf: boolean;
  aggregation: boolean;
  upgrade_url: string;
}

const VERIFY_KEY_BODY_AND_HEADERS = (key: string) => ({
  method: "POST" as const,
  headers: {
    "content-type": "application/json",
    "x-api-key": key,
  },
  body: JSON.stringify({ api_key: key }),
});

/**
 * Verify API key and return org_id. Sends key in header and body to match backend.
 */
export async function verifyApiKey(apiKey: string): Promise<{ org_id: string } | null> {
  const base = getBillingBaseUrl();
  const key = apiKey.trim();
  const res = await fetch(`${base}/v1/verify-key`, VERIFY_KEY_BODY_AND_HEADERS(key));
  if (!res.ok) return null;
  const data = (await res.json()) as { org_id?: string };
  return data.org_id ? { org_id: data.org_id } : null;
}

export type VerifyKeyResult =
  | { valid: true; org_id: string; plan_id: string }
  | { valid: false; error: string };

const CORS_HINT = "Billing unreachable (CORS). Enable ENABLE_CORS=true on billing.";

/**
 * Call billing POST /v1/verify-key for modal. Sends key in both header and body.
 * Returns org_id + plan_id on 200; precise error for 400/401; CORS hint on network failure.
 */
export async function verifyKeyForModal(apiKey: string): Promise<VerifyKeyResult> {
  const base = getBillingBaseUrl();
  const key = apiKey.trim();
  let res: Response;
  try {
    res = await fetch(`${base}/v1/verify-key`, VERIFY_KEY_BODY_AND_HEADERS(key));
  } catch {
    return { valid: false, error: CORS_HINT };
  }
  let data: { org_id?: string; plan_id?: string; error?: string };
  try {
    data = (await res.json()) as typeof data;
  } catch {
    data = {};
  }
  if (res.ok && data.org_id) {
    return { valid: true, org_id: data.org_id, plan_id: (data.plan_id as string) ?? "free" };
  }
  if (res.status === 400 && data.error === "missing_api_key") {
    return { valid: false, error: "missing_api_key" };
  }
  if (res.status === 401 || data.error === "invalid_api_key") {
    return { valid: false, error: "invalid_api_key" };
  }
  return { valid: false, error: "invalid_api_key" };
}

/**
 * Fetch entitlements for an org. Call verifyApiKey first to get org_id.
 */
export async function fetchEntitlements(apiKey: string): Promise<Entitlements | null> {
  const org = await verifyApiKey(apiKey);
  if (!org) return null;
  const base = getBillingBaseUrl();
  const res = await fetch(`${base}/v1/entitlements/${org.org_id}`, {
    headers: { "x-api-key": apiKey.trim() },
  });
  if (!res.ok) return null;
  const data = (await res.json()) as Record<string, unknown>;
  return {
    plan_id: (data.plan_id as string) ?? "free",
    plan_name: (data.plan_name as string) ?? "Free",
    billing_period: (data.billing_period as string) ?? "month",
    currency: (data.currency as string) ?? "usd",
    limit: Number(data.limit) ?? 0,
    prophet_runs_per_period: Number(data.prophet_runs_per_period) ?? 0,
    export_pdf: Boolean(data.export_pdf),
    aggregation: Boolean(data.aggregation),
    upgrade_url: (data.upgrade_url as string) ?? "https://pactprotocol.com/pricing",
  };
}
