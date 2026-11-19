import { prisma } from "@php-ex/db";
import { notFound } from "next/navigation";
import { TaskWorkspace } from "@/components/task/task-workspace";
import { getCurrentUser } from "@/lib/auth";
import { getActor, GUEST_FREE_LIMIT, guestAttemptedCount } from "@/lib/guest";
import { renderMarkdown } from "@/lib/markdown";

export const dynamic = "force-dynamic";

export default async function TaskPage({ params }: { params: Promise<{ id: string }> }) {
  const id = Number((await params).id);
  if (!Number.isInteger(id)) notFound();

  const task = await prisma.task.findUnique({
    where: { id },
    include: {
      module: true,
      tests: { orderBy: { n: "asc" } },
      hints: { orderBy: { level: "asc" } },
      drafts: true,
    },
  });
  if (!task) notFound();

  const user = await getCurrentUser();
  const actor = user ? null : await getActor();
  const draft = user ? task.drafts.find((item) => item.userId === user.id) : null;
  const progress = await prisma.taskProgress.findUnique({
    where: { userId_taskId: { userId: user?.id ?? actor?.userId ?? 0, taskId: id } },
  });
  const guestUsed = !user && actor?.userId ? await guestAttemptedCount(actor.userId) : 0;
  const guestBlocked = !user && guestUsed >= GUEST_FREE_LIMIT && !(
    await prisma.submission.count({ where: { userId: actor?.userId ?? 0, taskId: id } })
  );
  const solvedPercent = task.startedCount > 0 ? Math.round((100 * task.solvedCount) / task.startedCount) : 0;
  const purchases = user
    ? await prisma.hintPurchase.findMany({
        where: { userId: user.id, hintId: { in: task.hints.map((item) => item.id) } },
      })
    : [];
  const purchasedIds = new Set(purchases.map((item) => item.hintId));

  return (
    <TaskWorkspace
      data={{
        id: task.id,
        title: task.title,
        module: task.module.slug,
        difficulty: task.difficulty,
        solvedPercent,
        statementHtml: renderMarkdown(task.statementMd),
        signature: task.signature,
        template: task.template,
        initialCode: draft?.code ?? task.template,
        tests: task.tests.map((test) => ({
          n: test.n,
          is_open: test.isOpen,
          input: test.inputJson as unknown[],
          expected: test.expectedJson,
        })),
        limits: `${task.timeLimitMs / 1000} с · ${task.memoryLimitMb} МБ · ${task.tests.length} тестов (${task.tests.filter((item) => !item.isOpen).length} скрытых)`,
        solved: Boolean(progress?.firstAcAt),
        authenticated: Boolean(user),
        isGuest: !user,
        guestUsed,
        guestLimit: GUEST_FREE_LIMIT,
        guestBlocked,
        rating: user?.rating ?? 0,
        hints: task.hints.map((hint) => ({
          level: hint.level,
          cost: hint.cost,
          purchased: purchasedIds.has(hint.id),
          text: purchasedIds.has(hint.id) ? hint.text : null,
        })),
      }}
    />
  );
}
