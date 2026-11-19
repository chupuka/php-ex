import { config } from "dotenv";
import { PrismaClient } from "@php-ex/db";
import { runSandbox } from "../apps/judge/src/runner";

config({ path: ".env" });

const prisma = new PrismaClient();
const failures: string[] = [];

async function main() {
  const screens = await prisma.theoryScreen.findMany({ orderBy: [{ moduleId: "asc" }, { idx: "asc" }] });
  console.log(`Теория: ${screens.length} экранов`);
  for (const screen of screens) {
    const result = await runSandbox(screen.exampleCode);
    const ok = !result.error && result.stdout.trim().length > 0;
    console.log(`${ok ? "PASS" : "FAIL"}  ${screen.id}: ${screen.title} — stdout=${JSON.stringify(result.stdout.slice(0, 80))}${result.error ? ` error=${result.error}` : ""}`);
    if (!ok) failures.push(`${screen.id}:${screen.title}`);
  }
  await prisma.$disconnect();
  if (failures.length) {
    console.error(`\n${failures.length} example(s) failed: ${failures.join(", ")}`);
    process.exitCode = 1;
  } else {
    console.log("\nAll theory examples passed");
  }
}

main().catch(async (error) => {
  console.error(error);
  await prisma.$disconnect();
  process.exitCode = 1;
});
