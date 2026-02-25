const BILLING_URL = process.env.BILLING_URL ?? "http://localhost:4001";

export type Entitlement = {
  limit: number;
  prophet_runs_per_period: number;
  export_pdf: boolean;
  aggregation: boolean;
  upgrade_url: string;
};

export async function fetchEntitlement(orgId: string, internalToken?: string): Promise<Entitlement | null> {
  const res = await fetch(`${BILLING_URL}/v1/entitlements/${orgId}`, {
    headers: internalToken ? { "X-Internal-Token": internalToken } : {},
  });
  if (!res.ok) return null;
  const data = (await res.json()) as {
    limit?: number;
    prophet_runs_per_period?: number;
    export_pdf?: boolean;
    aggregation?: boolean;
    upgrade_url?: string;
  };
  const limit = data.limit ?? data.prophet_runs_per_period ?? 10000;
  return {
    limit,
    prophet_runs_per_period: data.prophet_runs_per_period ?? limit,
    export_pdf: data.export_pdf ?? false,
    aggregation: data.aggregation ?? false,
    upgrade_url: data.upgrade_url ?? "https://pactprotocol.com/pricing",
  };
}
