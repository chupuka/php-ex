import { prisma } from "@php-ex/db";
import { notFound } from "next/navigation";
import { TheoryWorkspace } from "@/components/theory/theory-workspace";
import { getCurrentUser } from "@/lib/auth";
import { renderMarkdown } from "@/lib/markdown";

export const dynamic = "force-dynamic";

export default async function LearnPage({ params }: { params: Promise<{ module: string }> }) {
  const { module: slug } = await params;
  const module = await prisma.module.findUnique({
    where: { slug },
    include: { theoryScreens: { orderBy: { idx: "asc" } } },
  });
  if (!module || module.theoryScreens.length === 0) notFound();

  const user = await getCurrentUser();
  const viewed = user
    ? await prisma.theoryProgress.findMany({
        where: { userId: user.id, screenId: { in: module.theoryScreens.map((item) => item.id) } },
        select: { screenId: true },
      })
    : [];

  return (
    <TheoryWorkspace
      slug={slug}
      title={module.title}
      screens={module.theoryScreens.map((screen) => ({
        id: screen.id,
        idx: screen.idx,
        title: screen.title,
        bodyHtml: renderMarkdown(screen.bodyMd),
        code: screen.exampleCode,
      }))}
      viewedIds={viewed.map((item) => item.screenId)}
      fallbackSvg={module.theoryScreens[0].sketchSvg ?? ""}
    />
  );
}
