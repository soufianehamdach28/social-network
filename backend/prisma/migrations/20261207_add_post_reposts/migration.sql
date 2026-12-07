-- Add self-referencing repost_of_id column to posts for reposts and quote-reposts
ALTER TABLE "posts"
  ADD COLUMN IF NOT EXISTS "repost_of_id" UUID;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'posts_repost_of_id_fkey'
  ) THEN
    ALTER TABLE "posts"
      ADD CONSTRAINT "posts_repost_of_id_fkey"
      FOREIGN KEY ("repost_of_id") REFERENCES "posts"("id")
      ON DELETE SET NULL ON UPDATE NO ACTION;
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS "idx_posts_repost_of" ON "posts"("repost_of_id");
