import { notFound } from "next/navigation";
import { NxProfile } from "@/components/nx/nx-profile";
import { INDEX_LEADERS, INDEX_TASKS } from "@/lib/catalog-index";

/** Профили лидеров из локального снимка — без БД. + локальный профиль `guest`. */
export function generateStaticParams() {
  return [...INDEX_LEADERS.map((row) => ({ nick: row.nick })), { nick: "guest" }];
}

export default async function ProfilePage({ params }: { params: Promise<{ nick: string }> }) {
  const { nick } = await params;
  const row = INDEX_LEADERS.find((item) => item.nick === nick);
  const isGuest = nick === "guest";
  if (!row && !isGuest) notFound();

  return (
    <NxProfile
      nick={row?.nick ?? "guest"}
      rating={row?.rating ?? 0}
      solved={row?.solved ?? 0}
      streak={0}
      solvedTotal={INDEX_TASKS.length}
      mapCells={INDEX_TASKS.map((task) => ({ id: task.id, title: task.title, solved: false }))}
      history={[]}
    />
  );
}
