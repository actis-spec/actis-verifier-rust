import pg from "pg";

let pool: pg.Pool | null = null;

export function getPool(): pg.Pool {
  if (!pool) {
    const databaseUrl = process.env.DATABASE_URL ?? "postgres://pact:pact@localhost:5433/pact";
    pool = new pg.Pool({ connectionString: databaseUrl, max: 10 });
  }
  return pool;
}

export async function getPlanById(client: pg.PoolClient, planId: string) {
  const r = await client.query(
    "SELECT id, name, stripe_price_id, included_queries_per_month, history_days, overage_per_1k, COALESCE(currency, 'usd') AS currency, COALESCE(billing_period, 'month') AS billing_period, features_json FROM plans WHERE id = $1",
    [planId]
  );
  return r.rows[0] ?? null;
}

export async function upsertPlanStripePriceId(client: pg.PoolClient, planId: string, stripePriceId: string) {
  await client.query("UPDATE plans SET stripe_price_id = $1 WHERE id = $2", [stripePriceId, planId]);
}

export async function createOrg(client: pg.PoolClient, params: { id: string; name: string; plan_id?: string }) {
  const planId = params.plan_id ?? "free";
  await client.query("INSERT INTO orgs (id, name, plan_id) VALUES ($1, $2, $3)", [params.id, params.name, planId]);
  const r = await client.query("SELECT id, name, stripe_customer_id, plan_id FROM orgs WHERE id = $1", [params.id]);
  return r.rows[0];
}

export async function getOrgById(client: pg.PoolClient, orgId: string) {
  const r = await client.query("SELECT id, name, stripe_customer_id, plan_id FROM orgs WHERE id = $1", [orgId]);
  return r.rows[0] ?? null;
}

export async function updateOrgStripeCustomer(client: pg.PoolClient, orgId: string, stripeCustomerId: string) {
  await client.query("UPDATE orgs SET stripe_customer_id = $1, updated_at = now() WHERE id = $2", [stripeCustomerId, orgId]);
}

export async function setOrgPlan(client: pg.PoolClient, orgId: string, planId: string) {
  await client.query("UPDATE orgs SET plan_id = $1, updated_at = now() WHERE id = $2", [planId, orgId]);
}

export async function createApiKey(
  client: pg.PoolClient,
  params: { id: string; org_id: string; key_hash: string; key_prefix: string; name?: string | null }
) {
  await client.query("INSERT INTO api_keys (id, org_id, key_hash, key_prefix, name) VALUES ($1, $2, $3, $4, $5)", [
    params.id,
    params.org_id,
    params.key_hash,
    params.key_prefix,
    params.name ?? null,
  ]);
  return { id: params.id };
}

export async function getOrgIdByKeyHash(client: pg.PoolClient, keyHash: string) {
  const r = await client.query("SELECT org_id FROM api_keys WHERE key_hash = $1 AND revoked_at IS NULL LIMIT 1", [keyHash]);
  if (r.rows.length === 0) return null;
  return { org_id: r.rows[0].org_id, scopes: ["read", "write"] };
}

export async function getApiKeyById(client: pg.PoolClient, id: string): Promise<{ key_hash: string; key_prefix: string } | null> {
  const r = await client.query("SELECT key_hash, key_prefix FROM api_keys WHERE id = $1", [id]);
  return r.rows[0] ?? null;
}

export type PlanFeatures = {
  prophet_runs_per_period?: number;
  export_pdf?: boolean;
  aggregation?: boolean;
};

export async function getEntitlementsByOrgId(client: pg.PoolClient, orgId: string) {
  const org = await getOrgById(client, orgId);
  if (!org) return null;
  const plan = await getPlanById(client, org.plan_id);
  if (!plan) return null;
  const features = (plan.features_json as PlanFeatures | null) ?? {};
  const prophet_runs_per_period = features.prophet_runs_per_period ?? plan.included_queries_per_month ?? 0;
  return {
    plan,
    limit: prophet_runs_per_period,
    prophet_runs_per_period,
    export_pdf: features.export_pdf ?? false,
    aggregation: features.aggregation ?? false,
    upgrade_url: "https://pactprotocol.com/pricing",
  };
}

export async function upsertSubscription(
  client: pg.PoolClient,
  params: {
    id: string;
    org_id: string;
    stripe_subscription_id: string;
    stripe_price_id: string;
    plan_id: string;
    status: string;
    current_period_start: string;
    current_period_end: string;
  }
) {
  await client.query(
    `INSERT INTO subscriptions (id, org_id, stripe_subscription_id, stripe_price_id, plan_id, status, current_period_start, current_period_end, updated_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, now())
     ON CONFLICT (id) DO UPDATE SET
       status = EXCLUDED.status,
       current_period_start = EXCLUDED.current_period_start,
       current_period_end = EXCLUDED.current_period_end,
       updated_at = now()`,
    [
      params.id,
      params.org_id,
      params.stripe_subscription_id,
      params.stripe_price_id,
      params.plan_id,
      params.status,
      params.current_period_start,
      params.current_period_end,
    ]
  );
}

export async function deleteSubscriptionByStripeId(client: pg.PoolClient, stripeSubscriptionId: string) {
  await client.query("DELETE FROM subscriptions WHERE stripe_subscription_id = $1", [stripeSubscriptionId]);
}

export async function getOrgIdByStripeCustomerId(client: pg.PoolClient, stripeCustomerId: string) {
  const r = await client.query("SELECT id FROM orgs WHERE stripe_customer_id = $1", [stripeCustomerId]);
  return r.rows[0]?.id ?? null;
}

export async function getOrgIdByStripeSubscriptionId(client: pg.PoolClient, stripeSubscriptionId: string) {
  const r = await client.query("SELECT org_id FROM subscriptions WHERE stripe_subscription_id = $1", [stripeSubscriptionId]);
  return r.rows[0]?.org_id ?? null;
}

export async function upsertInvoice(
  client: pg.PoolClient,
  params: {
    id: string;
    org_id: string;
    stripe_invoice_id: string;
    subscription_id: string;
    status: string;
    amount_due: number;
    amount_paid: number;
  }
) {
  await client.query(
    `INSERT INTO invoices (id, org_id, stripe_invoice_id, subscription_id, status, amount_due, amount_paid, updated_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, now())
     ON CONFLICT (id) DO UPDATE SET status = EXCLUDED.status, amount_paid = EXCLUDED.amount_paid, updated_at = now()`,
    [
      params.id,
      params.org_id,
      params.stripe_invoice_id,
      params.subscription_id,
      params.status,
      params.amount_due,
      params.amount_paid,
    ]
  );
}

export async function closePool() {
  if (pool) {
    await pool.end();
    pool = null;
  }
}
