import { NextResponse } from "next/server";
import { getRanking, type RatingPeriod } from "@/lib/ranking";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const raw = new URL(request.url).searchParams.get("period");
  const period: RatingPeriod = raw === "week" ? "week" : "all";
  const { period: resultPeriod, rows, me, total, totalTasks } = await getRanking(period);
  return NextResponse.json({ period: resultPeriod, rows: rows.slice(0, 50), me, total, totalTasks });
}
