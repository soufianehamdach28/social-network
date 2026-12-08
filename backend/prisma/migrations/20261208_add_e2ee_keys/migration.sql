-- CreateTable
CREATE TABLE IF NOT EXISTS "user_encryption_keys" (
    "user_id" UUID NOT NULL,
    "public_key_jwk" TEXT NOT NULL,
    "key_fingerprint" VARCHAR(64) NOT NULL,
    "encrypted_private_key" TEXT,
    "backup_salt" VARCHAR(64),
    "backup_iv" VARCHAR(64),
    "backup_iterations" INTEGER,
    "backup_updated_at" TIMESTAMP(6),
    "updated_at" TIMESTAMP(6) DEFAULT CURRENT_TIMESTAMP,
    "created_at" TIMESTAMP(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "user_encryption_keys_pkey" PRIMARY KEY ("user_id")
);

-- AddForeignKey
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'user_encryption_keys_user_id_fkey'
    ) THEN
        ALTER TABLE "user_encryption_keys"
            ADD CONSTRAINT "user_encryption_keys_user_id_fkey"
            FOREIGN KEY ("user_id") REFERENCES "users"("id")
            ON DELETE CASCADE ON UPDATE NO ACTION;
    END IF;
END $$;
