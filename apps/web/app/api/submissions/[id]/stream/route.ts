import { prisma } from "@php-ex/db";
import { getActor } from "@/lib/guest";

export const dynamic = "force-dynamic";

/** SSE по PRD §9: события test_done и verdict. Пользователь видит только свои отправки. */
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const actor = await getActor();
  if (!actor.userId) return new Response("Unauthorized", { status: 401 });

  const id = Number((await params).id);
  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      for (let attempt = 0; attempt < 120; attempt++) {
        if (request.signal.aborted) break;
        const submission = await prisma.submission.findUnique({ where: { id } });
        if (!submission || submission.userId !== actor.userId) {
          controller.enqueue(encoder.encode(`event: error\ndata: {"message":"not found"}\n\n`));
          break;
        }
        const payload = JSON.stringify({
          status: submission.status,
          verdict: submission.verdict,
          ms: submission.ms,
          rating_delta: submission.ratingDelta,
          msg: submission.message,
          tests: submission.testResultsJson ?? [],
        });
        controller.enqueue(encoder.encode(`event: test_done\ndata: ${payload}\n\n`));
        if (submission.status === "done") {
          controller.enqueue(encoder.encode(`event: verdict\ndata: ${payload}\n\n`));
          break;
        }
        await new Promise((resolve) => setTimeout(resolve, 500));
      }
      controller.close();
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
