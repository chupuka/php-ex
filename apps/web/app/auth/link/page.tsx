import { Suspense } from "react";
import { LinkContent } from "./link-content";

export default function LinkPage() {
  return (
    <Suspense fallback={<div className="auth-shell">Загрузка…</div>}>
      <LinkContent />
    </Suspense>
  );
}
