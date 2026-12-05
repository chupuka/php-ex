import { prisma } from "@php-ex/db";
import { NextResponse } from "next/server";
import { getActor } from "@/lib/guest";
import { withDbDeadline } from "@/lib/db-guard";
import { sanitizeTestResultsForClient } from "@/lib/serialize-task";

export const dynamic = "force-dynamic";

const POLL_INTERVAL_MS = 500;
const MAX_POLLS = 120;

/** SSE по PRD §9: события test_done, verdict и error. Пользователь видит только свои отправки. */
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const actor = await getActor();
  if (!actor.userId) return new Response("Unauthorized", { status: 401 });

  // Зеркало REST: невалидный id — 400, а не необработанное исключение Prisma (500).
  const id = Number((await params).id);
  if (!Number.isInteger(id)) {
    return NextResponse.json({ error: { code: "BAD_REQUEST", message: "Некорректный ID" } }, { status: 400 });
  }

  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      try {
        for (let attempt = 0; attempt < MAX_POLLS; attempt++) {
          if (request.signal.aborted) return;
          const submission = await withDbDeadline(
            () => prisma.submission.findUnique({ where: { id } }),
            () => null,
          );
          if (!submission || submission.userId !== actor.userId) {
            controller.enqueue(encoder.encode(`event: error\ndata: {"message":"Отправка не найдена"}\n\n`));
            return;
          }
          const payload = JSON.stringify({
            status: submission.status,
            verdict: submission.verdict,
            ms: submission.ms,
            rating_delta: submission.ratingDelta,
            msg: submission.message,
            // Скрытые тесты: без `input`/`expected`/`got` для клиента.
            tests: sanitizeTestResultsForClient(submission.testResultsJson ?? []),
          });
          controller.enqueue(encoder.encode(`event: test_done\ndata: ${payload}\n\n`));
          if (submission.status === "done") {
            controller.enqueue(encoder.encode(`event: verdict\ndata: ${payload}\n\n`));
            return;
          }
          await new Promise((resolve) => setTimeout(resolve, POLL_INTERVAL_MS));
        }
        // Дедлайн потока: не оставляем клиенту вечный спиннер — терминальное событие error.
        controller.enqueue(encoder.encode(`event: error\ndata: {"message":"Проверка не завершилась за отведённое время"}\n\n`));
      } catch {
        // Клиент отключился (abort/cancel): enqueue бросает — поток уже мёртв, глотаем.
      } finally {
        try {
          controller.close();
        } catch {
          // Поток уже закрыт или отменён клиентом.
        }
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
    },
  });
}
