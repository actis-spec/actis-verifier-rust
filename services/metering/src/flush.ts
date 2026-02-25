import { getPool } from "./db.js";
import { getRedis } from "./redis.js";
import type { FastifyBaseLogger } from "fastify";

export function startFlushInterval(log: FastifyBaseLogger, intervalMs: number): ReturnType<typeof setInterval> {
  return setInterval(async () => {
    try {
      const r = getRedis();
      const keys = await r.keys("usage:*");
      if (keys.length === 0) return;
      const pool = getPool();
      const client = await pool.connect();
      try {
        for (const key of keys) {
          const parts = key.split(":");
          if (parts.length < 4) continue;
          const [_usage, orgId, date, endpoint] = parts;
          const val = await r.get(key);
          const delta = val ? parseInt(val, 10) : 0;
          if (delta > 0) {
            await client.query(
              `INSERT INTO usage_daily (org_id, date, endpoint, total_count, updated_at)
               VALUES ($1, $2, $3, $4, now())
               ON CONFLICT (org_id, date, endpoint)
               DO UPDATE SET total_count = usage_daily.total_count + EXCLUDED.total_count, updated_at = now()`,
              [orgId, date, endpoint, delta]
            );
            await r.del(key);
          }
        }
      } finally {
        client.release();
      }
    } catch (err) {
      log.error(err, "flush interval error");
    }
  }, intervalMs);
}
