-- Теория: шаг считается пройденным только после AC в песочнице.
ALTER TABLE "theory_progress" ADD COLUMN "solved_at" TIMESTAMP(3);
ALTER TABLE "theory_progress" ADD COLUMN "code" TEXT;
