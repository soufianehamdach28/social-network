-- Support temporary account deactivation (auto-reactivated on next login) vs permanent deletion
ALTER TABLE "users"
  ADD COLUMN IF NOT EXISTS "deactivated_at" TIMESTAMP(6);
