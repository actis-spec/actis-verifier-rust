import pg from "pg";

let pool: pg.Pool | null = null;

export function getPool(): pg.Pool {
  if (!pool) {
    const databaseUrl = process.env.DATABASE_URL ?? "postgres://pact:pact@localhost:5433/pact";
    pool = new pg.Pool({ connectionString: databaseUrl, max: 10 });
  }
  return pool;
}

export async function insertUsageEvent(
  client: pg.PoolClient,
  params: {
    org_id: string;
    api_key_id: string | null;
    endpoint: string;
    count: number;
    idempotency_key: string;
    request_id: string | null;
  }
) {
  const insert = await client.query(
    `INSERT INTO usage_events (org_id, api_key_id, endpoint, count, idempotency_key, request_id)
     VALUES ($1, $2, $3, $4, $5, $6)
     ON CONFLICT (idempotency_key) DO NOTHING
     RETURNING id, org_id, api_key_id, endpoint, ts, count, idempotency_key, request_id`,
    [
      params.org_id,
      params.api_key_id ?? null,
      params.endpoint,
      params.count,
      params.idempotency_key,
      params.request_id ?? null,
    ]
  );
  if (insert.rows.length > 0) return { inserted: true, row: insert.rows[0] };
  const existing = await client.query(
    "SELECT id, org_id, api_key_id, endpoint, ts, count, idempotency_key, request_id FROM usage_events WHERE idempotency_key = $1",
    [params.idempotency_key]
  );
  return { inserted: false, row: existing.rows[0] };
}

export async function upsertUsageDaily(
  client: pg.PoolClient,
  params: { org_id: string; date: string; endpoint: string; delta: number }
) {
  await client.query(
    `INSERT INTO usage_daily (org_id, date, endpoint, total_count, updated_at)
     VALUES ($1, $2, $3, $4, now())
     ON CONFLICT (org_id, date, endpoint)
     DO UPDATE SET total_count = usage_daily.total_count + EXCLUDED.total_count, updated_at = now()`,
    [params.org_id, params.date, params.endpoint, params.delta]
  );
}

export async function getUsageDailySumForMonth(client: pg.PoolClient, org_id: string, yearMonth: string): Promise<number> {
  const result = await client.query(
    `SELECT COALESCE(SUM(total_count), 0)::bigint AS sum
     FROM usage_daily
     WHERE org_id = $1 AND to_char(date, 'YYYY-MM') = $2`,
    [org_id, yearMonth]
  );
  return Number(result.rows[0]?.sum ?? 0);
}

export async function closePool() {
  if (pool) {
    await pool.end();
    pool = null;
  }
}
