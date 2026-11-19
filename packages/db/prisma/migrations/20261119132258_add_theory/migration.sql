-- CreateTable
CREATE TABLE "theory_screens" (
    "id" SERIAL NOT NULL,
    "module_id" INTEGER NOT NULL,
    "idx" INTEGER NOT NULL,
    "title" TEXT NOT NULL,
    "body_md" TEXT NOT NULL,
    "example_code" TEXT NOT NULL,
    "sketch_svg" TEXT,

    CONSTRAINT "theory_screens_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "theory_progress" (
    "id" SERIAL NOT NULL,
    "user_id" INTEGER NOT NULL,
    "screen_id" INTEGER NOT NULL,
    "viewed_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "theory_progress_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "theory_screens_module_id_idx_key" ON "theory_screens"("module_id", "idx");

-- CreateIndex
CREATE UNIQUE INDEX "theory_progress_user_id_screen_id_key" ON "theory_progress"("user_id", "screen_id");

-- AddForeignKey
ALTER TABLE "theory_screens" ADD CONSTRAINT "theory_screens_module_id_fkey" FOREIGN KEY ("module_id") REFERENCES "modules"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "theory_progress" ADD CONSTRAINT "theory_progress_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "theory_progress" ADD CONSTRAINT "theory_progress_screen_id_fkey" FOREIGN KEY ("screen_id") REFERENCES "theory_screens"("id") ON DELETE CASCADE ON UPDATE CASCADE;
