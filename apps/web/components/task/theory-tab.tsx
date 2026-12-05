"use client";

import Link from "next/link";
import { ArrowRight, BookOpen } from "lucide-react";
import { offlineModule, offlineTheoryHtml } from "@/lib/static-store";

/* Вкладка «Теория» (вынесено из nx-task-layout). Полный снимок — только на /tasks/[id]. */
export function TheoryTab({ module }: { module: string }) {
  const screens = offlineModule(module)?.theory ?? [];
  const first = screens[0];
  const html = first ? offlineTheoryHtml(module, first.id) : null;

  if (!html) {
    return (
      <div className="nx-theory-inline nx-panel-section">
        <p className="nx-hint-note">Теория модуля {module} недоступна.</p>
      </div>
    );
  }
  return (
    <div className="nx-theory-inline nx-panel-section">
      <div className="nx-theory-inline-head">
        <BookOpen size={14} /> <strong>{first?.title}</strong>
        <Link href={`/learn/${module}`} className="nx-next">Вся теория {module} <ArrowRight size={13} /></Link>
      </div>
      <div className="nx-theory-body" dangerouslySetInnerHTML={{ __html: html }} />
    </div>
  );
}
