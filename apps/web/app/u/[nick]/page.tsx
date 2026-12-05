import { notFound } from "next/navigation";
import { NxProfile } from "@/components/nx/nx-profile";
import { OFFLINE_LEADERS, OFFLINE_TASKS } from "@/lib/offline";

/** Профили лидеров из локального снимка — без БД. + локальный профиль `guest`. */
export function generateStaticParams() {
  return [...OFFLINE_LEADERS.map((row) => ({ nick: row.nick })), { nick: "guest" }];
}

export default async function ProfilePage({ params }: { params: Promise<{ nick: string }> }) {
  const { nick } = await params;
  const row = OFFLINE_LEADERS.find((item) => item.nick === nick);
  const isGuest = nick === "guest";
  if (!row && !isGuest) notFound();

  return (
    <NxProfile
      nick={row?.nick ?? "guest"}
      rating={row?.rating ?? 0}
      solved={row?.solved ?? 0}
      streak={0}
      solvedTotal={OFFLINE_TASKS.length}
      mapCells={OFFLINE_TASKS.map((task) => ({ id: task.id, title: task.title, solved: false }))}
      history={[]}
    />
  );
}
