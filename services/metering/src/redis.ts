import Redis from "ioredis";

let redis: Redis | null = null;

export function getRedis(): Redis {
  if (!redis) {
    const url = process.env.REDIS_URL ?? "redis://localhost:6379";
    redis = new Redis(url);
  }
  return redis;
}

export async function incrementUsage(key: string, delta: number): Promise<number> {
  const r = getRedis();
  return r.incrby(key, delta);
}

export async function getPeriodUsage(key: string): Promise<number> {
  const r = getRedis();
  const val = await r.get(key);
  return val ? parseInt(val, 10) : 0;
}

export async function closeRedis(): Promise<void> {
  if (redis) {
    await redis.quit();
    redis = null;
  }
}
