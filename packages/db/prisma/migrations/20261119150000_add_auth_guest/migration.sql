-- Расширение аккаунтов и гостевого режима (T12)
ALTER TABLE "users" ADD COLUMN "is_guest" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "users" ADD COLUMN "guest_token" TEXT;
CREATE UNIQUE INDEX "users_guest_token_key" ON "users"("guest_token");

ALTER TABLE "rating_events" ADD COLUMN "migrated_from_guest" BOOLEAN NOT NULL DEFAULT false;

ALTER TABLE "verification_tokens" ADD COLUMN "type" TEXT NOT NULL DEFAULT 'password_reset';

CREATE TABLE "guest_migrations" (
    "guest_user_id" INTEGER NOT NULL,
    "target_user_id" INTEGER NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "guest_migrations_pkey" PRIMARY KEY ("guest_user_id")
);
