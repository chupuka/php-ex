import { prisma } from "@php-ex/db";
import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { withDbDeadline } from "@/lib/db-guard";
import { STATIC_TASKS } from "@/lib/static-catalog";

export const dynamic = "force-dynamic";

type SortKey = "number" | "difficulty" | "solved_percent";
type Status = "new" | "in_progress" | "solved";

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const module = params.get("module");
  const difficulty = Number(params.get("difficulty"));
  const status = params.get("status") as Status | null;
  const sort = (params.get("sort") ?? "number") as SortKey;
  const order = params.get("order") === "desc" ? "desc" : "asc";
  const user = await withDbDeadline(() => getCurrentUser(), () => null);

  const loaded = await withDbDeadline(
    () => Promise.all([
      prisma.task.findMany({ include: { module: { select: { slug: true } } } }),
      user ? prisma.taskProgress.findMany({ where: { userId: user.id }, select: { taskId: true, status: true } }) : Promise.resolve([]),
    ]),
    () => null,
  );
  if (!loaded) {
    // БД недоступна: отдаём статический справочник без задержки.
    const items = STATIC_TASKS
      .filter((task) => !module || task.module === module)
      .filter((task) => !Number.isInteger(difficulty) || difficulty < 1 || difficulty > 5 || task.difficulty === difficulty)
      .map((task) => ({
        ...task,
        solved_percent: task.startedCount > 0 ? Math.round((100 * task.solvedCount) / task.startedCount) : 0,
        status: "new" as Status,
      }));
    return NextResponse.json({ items, total: items.length });
  }
  const [tasks, progress] = loaded;
  const progressMap = new Map(progress.map((item) => [item.taskId, item.status as Status]));

  const items = tasks
    .filter((task) => !module || task.module.slug === module)
    .filter((task) => !Number.isInteger(difficulty) || difficulty < 1 || difficulty > 5 || task.difficulty === difficulty)
    .filter((task) => !status || (progressMap.get(task.id) ?? "new") === status)
    .map((task) => ({
      id: task.id,
      title: task.title,
      module: task.module.slug,
      difficulty: task.difficulty,
      solved_percent: task.startedCount > 0 ? Math.round((100 * task.solvedCount) / task.startedCount) : 0,
      status: progressMap.get(task.id) ?? "new",
    }));

  const factor = order === "desc" ? -1 : 1;
  items.sort((a, b) => {
    if (sort === "difficulty") return (a.difficulty - b.difficulty || a.id - b.id) * factor;
    if (sort === "solved_percent") return (a.solved_percent - b.solved_percent || a.id - b.id) * factor;
    return (a.id - b.id) * factor;
  });

  return NextResponse.json({ items, total: items.length });
}
