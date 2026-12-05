import { notFound } from "next/navigation";
import { NxLearn } from "@/components/nx/nx-learn";
import { renderMarkdown } from "@/lib/markdown";
import { OFFLINE_MODULES, offlineTheoryCode } from "@/lib/static-store";

/** Все экраны теории prerender'ятся из локального снимка — без БД и cookies. */
export function generateStaticParams() {
  return OFFLINE_MODULES.map((module) => ({ module: module.slug }));
}

export default async function LearnPage({ params }: { params: Promise<{ module: string }> }) {
  const { module: slug } = await params;
  const module = OFFLINE_MODULES.find((item) => item.slug === slug);
  if (!module || module.theory.length === 0) notFound();

  return (
    <NxLearn
      slug={slug}
      title={module.title}
      screens={module.theory.map((screen) => ({
        id: screen.id,
        idx: screen.idx,
        title: screen.title,
        bodyHtml: renderMarkdown(screen.bodyMd),
        code: screen.exampleCode,
      }))}
      solvedCodes={new Map<number, string>()}
    />
  );
}
