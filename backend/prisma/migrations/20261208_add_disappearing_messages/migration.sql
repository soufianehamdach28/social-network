-- AlterTable
ALTER TABLE "conversations"
    ADD COLUMN IF NOT EXISTS "disappearing_after_seconds" INTEGER;

-- AlterTable
ALTER TABLE "messages"
    ADD COLUMN IF NOT EXISTS "expires_at" TIMESTAMP(6);

-- CreateIndex
CREATE INDEX IF NOT EXISTS "idx_messages_expires_at" ON "messages"("expires_at");
