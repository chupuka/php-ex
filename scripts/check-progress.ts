import { config } from "dotenv";
import { PrismaClient } from "@php-ex/db";

config({ path: ".env" });

async function main() {
  const prisma = new PrismaClient();
  const rows = await prisma.theoryProgress.findMany({ include: { user: true } });
  console.log(rows.map((row) => ({ nick: row.user.nick, screen: row.screenId, viewedAt: row.viewedAt })));
  await prisma.$disconnect();
}

void main();
