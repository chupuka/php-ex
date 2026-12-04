import { Suspense } from "react";
import { NxTasks } from "@/components/nx/nx-tasks";

export default function TasksPage() {
  return (
    <div className="tui-tasks">
      <Suspense fallback={<div className="nx-root"><div className="nx-page">Загрузка каталога…</div></div>}>
        <NxTasks />
      </Suspense>
    </div>
  );
}