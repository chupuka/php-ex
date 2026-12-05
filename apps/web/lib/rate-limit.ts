import IORedis from "ioredis";

const redis = new IORedis(process.env.REDIS_URL ?? "redis://localhost:6379", {
  maxRetriesPerRequest: null,
});

const ALLOW_TIMEOUT_MS = 400;

/** Простой скользящий счётчик: N операций за 60 секунд на пользователя.
 * Redis-сбой/таймаут → fail-open (не блокируем пользователя), обычно быстро. */
export async function allow(action: string, key: string, limit: number): Promise<boolean> {
  const redisKey = `rl:${action}:${key}`;
  try {
    const timeout = new Promise<null>((resolve) => {
      const timer = setTimeout(() => resolve(null), ALLOW_TIMEOUT_MS);
      timer.unref?.();
    });
    const result = await Promise.race([
      (async () => {
        const count = await redis.incr(redisKey);
        if (count === 1) await redis.expire(redisKey, 60);
        return count <= limit;
      })(),
      timeout,
    ]);
    return result ?? true;
  } catch {
    return true;
  }
}
