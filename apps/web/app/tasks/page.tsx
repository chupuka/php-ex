import { Suspense } from "react";
import { TaskCatalog } from "@/components/catalog/task-catalog";

export const dynamic = "force-dynamic";

export default function TasksPage() {
  return (
    <Suspense fallback={<div className="container" style={{ paddingBlockStart: 100 }}>Загрузка каталога…</div>}>
      <TaskCatalog />
    </Suspense>
  );
}
