import { getPool } from "./db.js";
import { getRedis } from "./redis.js";

export async function getHealth(): Promise<{ status: string; postgres?: string; redis?: string }> {
  let postgres = "down";
  let redis = "down";
  try {
    const pool = getPool();
    await pool.query("SELECT 1");
    postgres = "up";
  } catch {
    // leave down
  }
  try {
    const r = getRedis();
    await r.ping();
    redis = "up";
  } catch {
    // leave down
  }
  const status = postgres === "up" && redis === "up" ? "ok" : "degraded";
  return { status, postgres, redis };
}
