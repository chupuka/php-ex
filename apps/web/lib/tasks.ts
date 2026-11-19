import { prisma } from "@php-ex/db";
import type { TaskRow } from "@/components/task-table";

export async function getTaskRows(limit?: number): Promise<TaskRow[]> {
  const tasks = await prisma.task.findMany({
    orderBy: { id: "asc" },
    take: limit,
    select: {
      id: true,
      title: true,
      difficulty: true,
      solvedCount: true,
      startedCount: true,
      module: { select: { slug: true } },
    },
  });

  return tasks.map((task) => ({
    id: task.id,
    title: task.title,
    module: task.module.slug,
    difficulty: task.difficulty,
    solvedCount: task.solvedCount,
    startedCount: task.startedCount,
  }));
}
