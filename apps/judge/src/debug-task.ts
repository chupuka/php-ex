import { config } from "dotenv";
import path from "node:path";
import { PrismaClient } from "@php-ex/db";
import { judge } from "./runner";

config({ path: path.resolve(process.cwd(), "../../.env") });
const prisma = new PrismaClient();
const id = Number(process.argv[2] ?? 30);
const task = await prisma.task.findUniqueOrThrow({
  where: { id },
  include: { tests: { orderBy: { n: "asc" } }, solutions: true },
});
for (const solution of task.solutions) {
  console.log(`\n${solution.title}`);
  const outcome = await judge({
    code: solution.code,
    entrypoint: task.entrypoint,
    tests: task.tests.map((test) => ({
      n: test.n,
      input: test.inputJson as unknown[],
      expected: test.expectedJson,
      is_open: true,
    })),
  });
  console.log(outcome.verdict, outcome.message ?? "");
  for (const result of outcome.tests) {
    console.log(` #${result.n} ${result.status} input=${JSON.stringify(result.input)} expected=${JSON.stringify(result.expected)} got=${JSON.stringify(result.got)}`);
  }
}
await prisma.$disconnect();
