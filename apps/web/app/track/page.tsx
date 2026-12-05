import { redirect } from "next/navigation";

/**
 * v2.0: `/track` объединён с `/tasks` в единый раздел «Курс».
 * Оставляем редирект на `/tasks` для совместимости ссылок.
 */
export default function TrackPage() {
  redirect("/tasks");
}
