import "../../styles/tui-task.css";
import "../../styles/app-task-split.css";

import { notFound } from "next/navigation";
import { TaskWorkspace } from "@/components/task/task-workspace";
import { OFFLINE_MODULES, OFFLINE_TASKS } from "@/lib/static-store";
import { renderMarkdown } from "@/lib/markdown";

/** Страница задачи prerender'ится из снимка; редактор и проверка работают на клиенте. */
export function generateStaticParams() {
  return OFFLINE_TASKS.map((task) => ({ id: String(task.id) }));
}

export default async function TaskPage({ params }: { params: Promise<{ id: string }> }) {
  const id = Number((await params).id);
  const task = OFFLINE_TASKS.find((item) => item.id === id);
  if (!Number.isInteger(id) || !task) notFound();

  const module = OFFLINE_MODULES.find((item) => item.slug === task.module);
  const fallbackTemplate = `<?php\nfunction solution(/* параметры задачи ${task.id} */) {\n    // ${task.title}\n}\n`;
  const template = task.template ?? fallbackTemplate;
  const statementMd = task.statement ?? task.description;
  const hints = (task.hints ?? []).map((text, index) => ({
    level: index + 1,
    cost: 5,
    purchased: false,
    text,
  }));

  return (
    <div className="tui-task">
      <TaskWorkspace
        data={{
          id: task.id,
          title: task.title,
          module: task.module,
          difficulty: task.difficulty,
          solvedPercent: 0,
          statementHtml: renderMarkdown(statementMd),
          signature: task.signature ?? `solution()`,
          template,
          initialCode: template,
          tests: task.tests ?? [],
          limits: "2 с · 128 МБ · демо-режим",
          solved: false,
          authenticated: false,
          isGuest: false,
          guestUsed: 0,
          guestLimit: 3,
          guestBlocked: false,
          rating: 0,
          hints,
          solutions: task.solutions ?? [],
          modules: OFFLINE_MODULES.map((item, index) => ({
            slug: item.slug,
            title: item.title,
            idx: index,
            total: OFFLINE_TASKS.filter((t) => t.module === item.slug).length,
            solved: 0,
          })),
          totalSolved: 0,
          totalTasks: OFFLINE_TASKS.length,
          streak: 0,
          profileHref: "/tasks",
          profileNick: "",
        }}
      />
    </div>
  );
}

