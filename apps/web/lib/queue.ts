import { Queue } from "bullmq";
import IORedis from "ioredis";

export const connection = new IORedis(process.env.REDIS_URL ?? "redis://localhost:6379", {
  maxRetriesPerRequest: null,
});

export const submissionsQueue = new Queue("submissions", { connection });

/** Redis/bullmq готов принимать задачи? Быстрый синхронный check (без ожидания). */
export function submissionsQueueReady(): boolean {
  return connection.status === "ready";
}
