import { notFound } from "next/navigation";
import { NxProfile } from "@/components/nx/nx-profile";
import { OFFLINE_LEADERS, OFFLINE_TASKS } from "@/lib/offline";

/** Профили лидеров из локального снимка — без БД. */
export function generateStaticParams() {
  return OFFLINE_LEADERS.map((row) => ({ nick: row.nick }));
}

export default async function ProfilePage({ params }: { params: Promise<{ nick: string }> }) {
  const { nick } = await params;
  const row = OFFLINE_LEADERS.find((item) => item.nick === nick);
  if (!row) notFound();

  return (
    <NxProfile
      nick={row.nick}
      rating={row.rating}
      solved={row.solved}
      streak={0}
      solvedTotal={OFFLINE_TASKS.length}
      mapCells={OFFLINE_TASKS.map((task) => ({ id: task.id, title: task.title, solved: false }))}
      history={[]}
    />
  );
}
