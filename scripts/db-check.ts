import { config } from "dotenv";
import { PrismaClient } from "@prisma/client";

config({ path: ".env" });

const url = process.env.DATABASE_URL;
console.log("DATABASE_URL present:", Boolean(url), "prefix:", url?.split("@")[0]);

const prisma = new PrismaClient();
prisma
  .$queryRaw`select 1 as ok`
  .then((rows) => console.log("DB OK:", rows))
  .catch((error) => {
    console.error("DB ERROR:", error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
