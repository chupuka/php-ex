import { prisma } from "@php-ex/db";
import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";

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
  const user = await getCurrentUser();

  const tasks = await prisma.task.findMany({
    include: { module: { select: { slug: true } } },
  });
  const progress = user
    ? await prisma.taskProgress.findMany({ where: { userId: user.id }, select: { taskId: true, status: true } })
    : [];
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
