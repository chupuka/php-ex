import IORedis from "ioredis";

const redis = new IORedis(process.env.REDIS_URL ?? "redis://localhost:6379", {
  maxRetriesPerRequest: null,
});

/** Простой скользящий счётчик: N операций за 60 секунд на пользователя. */
export async function allow(action: string, key: string, limit: number): Promise<boolean> {
  const redisKey = `rl:${action}:${key}`;
  const count = await redis.incr(redisKey);
  if (count === 1) await redis.expire(redisKey, 60);
  return count <= limit;
}
